import { ApiHttpError, type Env } from "../types.ts";

export interface GeneratedQuestion {
  question_text: string;
  question_type: "opening" | "technical" | "behavioral";
  expected_focus: string[];
  ai_metadata: Record<string, unknown>;
}

export interface EvaluationCriteria {
  correctness: number;
  relevance: number;
  completeness: number;
  clarity: number;
  practical_understanding: number;
}

export interface AnswerEvaluationResult {
  score: number;
  criteria: EvaluationCriteria;
  strengths: string[];
  weaknesses: string[];
  missing_concepts: string[];
  suggested_improvements: string[];
  better_explanation: string;
  follow_up_recommended: boolean;
  follow_up_question: string | null;
}

export interface FollowUpResult {
  follow_up_question: string;
  expected_focus: string[];
}

function clampCriterion(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(5, Math.round(num * 100) / 100));
}

export function computeQuestionScore(criteria: EvaluationCriteria): number {
  const vals = [
    clampCriterion(criteria.correctness),
    clampCriterion(criteria.relevance),
    clampCriterion(criteria.completeness),
    clampCriterion(criteria.clarity),
    clampCriterion(criteria.practical_understanding),
  ];
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return Math.round((avg / 5) * 100 * 100) / 100;
}

export function computeInterviewScore(scores: number[]): number {
  const valid = scores.filter((n) => Number.isFinite(n) && n >= 0);
  if (valid.length === 0) return 0;
  const sum = valid.reduce((a, b) => a + b, 0);
  return Math.round((sum / valid.length) * 100) / 100;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return trimmed;
}

async function callNvidiaJson<T>(
  env: Env,
  messages: Array<{ role: "system" | "user"; content: string }>,
  temperature: number,
): Promise<T> {
  const apiKey = env.NVIDIA_API_KEY?.trim();
  const baseUrl = (env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1").replace(/\/+$/, "");
  const model = env.NVIDIA_MODEL || "nvidia/nemotron-3.5-super-vl-120b-a12b";
  const maxTokens = Number(env.NVIDIA_MAX_TOKENS || "4096");
  const reasoningEffort = env.NVIDIA_REASONING_EFFORT || "low";
  const maxRetries = Math.max(1, Number(env.AI_MAX_RETRIES || "3"));

  if (!apiKey) {
    throw new ApiHttpError(503, "AI_SERVICE_ERROR", "NVIDIA_API_KEY is not configured.");
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages,
          temperature,
          max_tokens: maxTokens,
          reasoning_effort: reasoningEffort,
          response_format: { type: "json_object" },
        }),
      });

      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`NVIDIA returned HTTP ${res.status}`);
        if (attempt < maxRetries - 1) {
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
          continue;
        }
        throw new ApiHttpError(503, "AI_SERVICE_ERROR", `AI provider error (${res.status}).`);
      }
      if (!res.ok) {
        throw new ApiHttpError(503, "AI_SERVICE_ERROR", `AI provider returned HTTP ${res.status}.`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error("Empty NVIDIA completion content");
      }
      return JSON.parse(stripJsonFences(content)) as T;
    } catch (err) {
      lastErr = err;
      if (err instanceof ApiHttpError && attempt >= maxRetries - 1) throw err;
    }
  }
  throw new ApiHttpError(
    503,
    "AI_SERVICE_ERROR",
    lastErr instanceof Error ? lastErr.message : "AI evaluation service is temporarily unavailable.",
  );
}

function isMockProvider(env: Env): boolean {
  return (env.AI_PROVIDER || "nvidia").toLowerCase() === "mock";
}

export async function generateQuestions(
  env: Env,
  params: {
    jobRole: string;
    experienceLevel: string;
    difficulty: string;
    count: number;
    skills: string[];
  },
): Promise<{ questions: GeneratedQuestion[] }> {
  if (isMockProvider(env)) {
    const questions: GeneratedQuestion[] = [];
    for (let i = 0; i < params.count; i++) {
      questions.push({
        question_text:
          i === 0
            ? `Can you walk me through your experience relevant to ${params.jobRole} and a technical project you are proud of?`
            : `In ${params.jobRole} (${params.difficulty} / ${params.experienceLevel}), how would you design and scale a core component${params.skills[0] ? ` using ${params.skills[0]}` : ""}?`,
        question_type: i === 0 ? "opening" : i % 2 === 1 ? "technical" : "behavioral",
        expected_focus: params.skills.length > 0 ? params.skills.slice(0, 3) : ["architecture", "clarity"],
        ai_metadata: { provider: "mock" },
      });
    }
    return { questions };
  }

  const prompt = `You are an expert interview coach generating opening questions for a mock interview.

Task: Generate ${params.count} interview questions for:
- Job role: ${params.jobRole}
- Experience level: ${params.experienceLevel}
- Difficulty: ${params.difficulty}
- Candidate skills: ${params.skills.join(", ") || "general"}

Rules:
1. Return valid JSON only: {"questions": [...]}
2. Each question: {question_text, question_type ("opening"|"technical"|"behavioral"), expected_focus: [strings], ai_metadata: {...}}
3. Questions must be realistic, non-repetitive, and tailored to the role and level.
4. The first question should be an opening/icebreaker question.
5. Avoid questions that can be answered with a simple yes/no.
6. If skills are provided, weave at least some questions around them.`;

  const res = await callNvidiaJson<{ questions?: GeneratedQuestion[] }>(
    env,
    [{ role: "user", content: prompt }],
    0.5,
  );
  const list = Array.isArray(res.questions) ? res.questions : [];
  if (list.length === 0) {
    throw new ApiHttpError(503, "AI_SERVICE_ERROR", "AI service returned no interview questions.");
  }
  return {
    questions: list.slice(0, params.count).map((q, idx) => ({
      question_text: String(q.question_text || "").trim(),
      question_type:
        idx === 0
          ? "opening"
          : q.question_type === "behavioral" || q.question_type === "technical"
            ? q.question_type
            : "technical",
      expected_focus: Array.isArray(q.expected_focus) ? q.expected_focus.map(String) : [],
      ai_metadata: q.ai_metadata && typeof q.ai_metadata === "object" ? q.ai_metadata : {},
    })),
  };
}

export async function evaluateAnswer(
  env: Env,
  params: {
    questionText: string;
    answerText: string;
    expectedFocus: string;
    jobRole: string;
    experienceLevel: string;
  },
): Promise<AnswerEvaluationResult> {
  if (isMockProvider(env)) {
    const criteria: EvaluationCriteria = {
      correctness: 4.2,
      relevance: 4.5,
      completeness: 4.0,
      clarity: 4.3,
      practical_understanding: 4.0,
    };
    return {
      score: computeQuestionScore(criteria),
      criteria,
      strengths: ["Clear explanation of core concepts"],
      weaknesses: ["Could add concrete metrics or edge-case tradeoffs"],
      missing_concepts: ["Failure recovery tradeoffs"],
      suggested_improvements: ["Include latency/scale numbers from a real project"],
      better_explanation: "A strong answer states the architecture, failure modes, and measurable impact.",
      follow_up_recommended: params.answerText.trim().length < 120,
      follow_up_question:
        params.answerText.trim().length < 120
          ? "Can you walk through a specific failure scenario and how you handled it?"
          : null,
    };
  }

  const prompt = `You are an expert interview evaluator. Score the candidate's answer using this rubric (each criterion 0-5):

1. Technical correctness - Is the answer factually accurate for the role?
2. Relevance - Does it directly address the question asked?
3. Completeness - Does it cover the key points expected?
4. Clarity - Is it well-structured and easy to understand?
5. Practical understanding - Does it show real-world applied knowledge?

Task inputs:
- Question: ${params.questionText}
- Candidate answer: ${params.answerText}
- Expected focus areas: ${params.expectedFocus || "[]"}
- Job role: ${params.jobRole}
- Experience level: ${params.experienceLevel}

Return valid JSON only:
{
  "score": <0-100 overall>,
  "criteria": {correctness, relevance, completeness, clarity, practical_understanding},
  "strengths": [...],
  "weaknesses": [...],
  "missing_concepts": [...],
  "suggested_improvements": [...],
  "better_explanation": "...",
  "follow_up_recommended": <bool>,
  "follow_up_question": "..." or null
}

Guidance: Recommend a follow-up when the answer is shallow, vague, or missing key detail. Be fair and constructive.`;

  const res = await callNvidiaJson<Partial<AnswerEvaluationResult>>(
    env,
    [{ role: "user", content: prompt }],
    0.3,
  );
  const criteria: EvaluationCriteria = {
    correctness: clampCriterion(res.criteria?.correctness ?? 3),
    relevance: clampCriterion(res.criteria?.relevance ?? 3),
    completeness: clampCriterion(res.criteria?.completeness ?? 3),
    clarity: clampCriterion(res.criteria?.clarity ?? 3),
    practical_understanding: clampCriterion(res.criteria?.practical_understanding ?? 3),
  };
  const score =
    typeof res.score === "number" && Number.isFinite(res.score)
      ? Math.max(0, Math.min(100, Math.round(res.score * 100) / 100))
      : computeQuestionScore(criteria);

  return {
    score,
    criteria,
    strengths: Array.isArray(res.strengths) ? res.strengths.map(String) : [],
    weaknesses: Array.isArray(res.weaknesses) ? res.weaknesses.map(String) : [],
    missing_concepts: Array.isArray(res.missing_concepts) ? res.missing_concepts.map(String) : [],
    suggested_improvements: Array.isArray(res.suggested_improvements)
      ? res.suggested_improvements.map(String)
      : [],
    better_explanation: String(res.better_explanation || ""),
    follow_up_recommended: Boolean(res.follow_up_recommended),
    follow_up_question: res.follow_up_question ? String(res.follow_up_question) : null,
  };
}

export async function generateFollowUp(
  env: Env,
  params: {
    questionText: string;
    answerText: string;
    evaluationFeedback: string;
    jobRole: string;
    experienceLevel: string;
  },
): Promise<FollowUpResult> {
  if (isMockProvider(env)) {
    return {
      follow_up_question: "Can you walk through how you would test and monitor that approach in production?",
      expected_focus: ["observability", "testing"],
    };
  }

  const prompt = `You generate a single follow-up interview question.

Context:
- Previous question: ${params.questionText}
- Candidate's answer: ${params.answerText}
- Evaluation feedback: ${params.evaluationFeedback}
- Job role: ${params.jobRole}
- Experience level: ${params.experienceLevel}

Return valid JSON only:
{
  "follow_up_question": "...",
  "expected_focus": [...]
}

The follow-up must probe deeper into the candidate's previous answer, be specific, and avoid repeating the previous question.`;

  const res = await callNvidiaJson<Partial<FollowUpResult>>(
    env,
    [{ role: "user", content: prompt }],
    0.4,
  );
  return {
    follow_up_question: String(
      res.follow_up_question || "Could you elaborate on the technical tradeoffs and edge cases of your approach?",
    ),
    expected_focus: Array.isArray(res.expected_focus) ? res.expected_focus.map(String) : [],
  };
}

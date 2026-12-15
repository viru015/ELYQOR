import { Hono } from "hono";
import { evaluateAnswer, generateFollowUp, generateQuestions } from "../lib/ai.ts";
import { timingSafeEqualText } from "../lib/crypto.ts";
import { ApiHttpError, type Env } from "../types.ts";

export const aiRoutes = new Hono<{ Bindings: Env }>();

aiRoutes.use("/*", async (c, next) => {
  const expected = c.env.AI_INTERNAL_KEY?.trim();
  const provided = c.req.header("x-internal-key")?.trim();
  if (!expected || !provided || !(await timingSafeEqualText(provided, expected))) {
    throw new ApiHttpError(401, "UNAUTHORIZED", "Invalid or missing internal service key");
  }
  await next();
});

aiRoutes.get("/health", (c) => {
  const provider = (c.env.AI_PROVIDER || "nvidia").toLowerCase();
  return c.json({
    status: "ok",
    provider,
    model: provider === "nvidia" ? c.env.NVIDIA_MODEL || "nvidia/nemotron-3.5-super-vl-120b-a12b" : "mock-model",
    mock: provider === "mock",
  });
});

aiRoutes.post("/questions/generate", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as {
    job_role?: string;
    experience_level?: string;
    difficulty?: string;
    count?: number;
    skills?: string[];
  };
  const result = await generateQuestions(c.env, {
    jobRole: String(body.job_role || ""),
    experienceLevel: String(body.experience_level || ""),
    difficulty: String(body.difficulty || ""),
    count: Number(body.count || 8),
    skills: Array.isArray(body.skills) ? body.skills.map(String) : [],
  });
  return c.json(result);
});

aiRoutes.post("/answers/evaluate", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as {
    question_text?: string;
    answer_text?: string;
    expected_focus?: string;
    job_role?: string;
    experience_level?: string;
  };
  const result = await evaluateAnswer(c.env, {
    questionText: String(body.question_text || ""),
    answerText: String(body.answer_text || ""),
    expectedFocus: String(body.expected_focus || "[]"),
    jobRole: String(body.job_role || ""),
    experienceLevel: String(body.experience_level || ""),
  });
  return c.json(result);
});

aiRoutes.post("/followup/generate", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as {
    question_text?: string;
    answer_text?: string;
    evaluation_feedback?: string;
    job_role?: string;
    experience_level?: string;
  };
  const result = await generateFollowUp(c.env, {
    questionText: String(body.question_text || ""),
    answerText: String(body.answer_text || ""),
    evaluationFeedback: String(body.evaluation_feedback || ""),
    jobRole: String(body.job_role || ""),
    experienceLevel: String(body.experience_level || ""),
  });
  return c.json(result);
});

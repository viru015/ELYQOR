import { dbQuery } from "./db.ts";
import { ApiHttpError, type AnswerRow, type Env, type InterviewRow, type QuestionRow } from "../types.ts";

export function safeJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function safeJsonObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function mapInterview(row: InterviewRow) {
  return {
    id: row.id,
    jobRole: row.job_role,
    experienceLevel: row.experience_level,
    difficulty: row.difficulty,
    durationMinutes: row.duration_minutes,
    maxQuestions: row.max_questions,
    status: row.status,
    interviewMode: row.interview_mode,
    overallScore: row.overall_score !== null && row.overall_score !== undefined ? Number(row.overall_score) : null,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

export function mapQuestion(row: QuestionRow) {
  const isFollowUp = row.question_type === "follow_up" || row.parent_question_id !== null;
  return {
    id: row.id,
    questionText: row.question_text,
    questionType: row.question_type,
    orderIndex: row.order_index,
    followUp: isFollowUp,
    isFollowUp,
  };
}

export function mapAnswer(row: AnswerRow) {
  const criteria = safeJsonObject(row.criteria_json);
  return {
    id: row.id,
    questionId: row.question_id,
    answerText: row.answer_text,
    aiScore: row.ai_score !== null && row.ai_score !== undefined ? Number(row.ai_score) : null,
    aiFeedback: row.ai_feedback,
    strengths: safeJsonArray(row.strengths),
    weaknesses: safeJsonArray(row.weaknesses),
    missingConcepts: safeJsonArray(row.missing_concepts),
    improvements: safeJsonArray(row.improvements),
    betterExample: row.better_example,
    followUpRecommended: Boolean(row.follow_up_recommended),
    evaluationStatus: row.evaluation_status,
    criteria: Object.keys(criteria).length > 0 ? criteria : null,
    createdAt: row.created_at,
  };
}

export async function buildInterviewReport(env: Env, interviewId: string, userId: string) {
  const ivRes = await dbQuery<InterviewRow>(
    env,
    "SELECT * FROM interviews WHERE id = $1",
    [interviewId],
  );
  const iv = ivRes.rows[0];
  if (!iv) throw new ApiHttpError(404, "RESOURCE_NOT_FOUND", "Interview not found.");
  if (iv.user_id !== userId) throw new ApiHttpError(403, "ACCESS_DENIED", "Access denied.");

  const qRes = await dbQuery<QuestionRow>(
    env,
    "SELECT * FROM questions WHERE interview_id = $1 ORDER BY order_index ASC",
    [interviewId],
  );
  const aRes = await dbQuery<AnswerRow>(
    env,
    "SELECT * FROM answers WHERE interview_id = $1",
    [interviewId],
  );
  const answerByQ = new Map<string, AnswerRow>();
  for (const a of aRes.rows) answerByQ.set(a.question_id, a);

  const weakAreaSet = new Set<string>();
  const recSet = new Set<string>();
  const studyTopicSet = new Set<string>();
  let answeredQuestions = 0;

  const questions = qRes.rows.map((q) => {
    const a = answerByQ.get(q.id);
    if (a) answeredQuestions++;
    const weaknesses = a ? safeJsonArray(a.weaknesses) : [];
    const missing = a ? safeJsonArray(a.missing_concepts) : [];
    const improvements = a ? safeJsonArray(a.improvements) : [];
    for (const w of weaknesses) weakAreaSet.add(w);
    for (const m of missing) studyTopicSet.add(m);
    for (const imp of improvements) recSet.add(imp);
    const criteria = a ? safeJsonObject(a.criteria_json) : {};
    const score = a && a.ai_score !== null && a.ai_score !== undefined ? Number(a.ai_score) : null;
    return {
      questionId: q.id,
      questionText: q.question_text,
      questionType: q.question_type,
      orderIndex: q.order_index,
      answerText: a ? a.answer_text : null,
      score,
      feedback: a ? a.ai_feedback : null,
      strengths: a ? safeJsonArray(a.strengths) : [],
      weaknesses,
      missingConcepts: missing,
      improvements,
      betterExample: a ? a.better_example : null,
      followUp: q.question_type === "follow_up" || q.parent_question_id !== null,
      evaluationStatus: a ? a.evaluation_status : "PENDING",
      criteria: Object.keys(criteria).length > 0 ? criteria : null,
      createdAt: a ? a.created_at : q.created_at,
    };
  });

  const weakAreas = [...weakAreaSet].slice(0, 8);
  const recommendations = [...recSet].slice(0, 8);
  const studyTopics = [...studyTopicSet].slice(0, 8);

  return {
    interviewId: iv.id,
    jobRole: iv.job_role,
    experienceLevel: iv.experience_level,
    difficulty: iv.difficulty,
    interviewMode: iv.interview_mode,
    overallScore: iv.overall_score !== null && iv.overall_score !== undefined ? Number(iv.overall_score) : null,
    totalQuestions: questions.length,
    answeredQuestions,
    startedAt: iv.started_at,
    completedAt: iv.completed_at,
    createdAt: iv.created_at,
    questions,
    weakAreas,
    recommendations,
    studyTopics,
    improvementPlan: recommendations,
  };
}

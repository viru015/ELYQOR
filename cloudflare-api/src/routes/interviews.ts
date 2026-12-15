import { Hono } from "hono";
import { computeInterviewScore, evaluateAnswer, generateFollowUp, generateQuestions } from "../lib/ai.ts";
import { dbQuery, withDb } from "../lib/db.ts";
import { mapAnswer, mapInterview, mapQuestion, safeJsonArray } from "../lib/mappers.ts";
import {
  ApiHttpError,
  type AnswerRow,
  type Env,
  type InterviewRow,
  type ProfileRow,
  type QuestionRow,
  type UserRow,
} from "../types.ts";

export const interviewRoutes = new Hono<{ Bindings: Env; Variables: { user: UserRow } }>();

async function loadOwnedInterview(env: Env, id: string, userId: string): Promise<InterviewRow> {
  const res = await dbQuery<InterviewRow>(env, "SELECT * FROM interviews WHERE id = $1", [id]);
  const iv = res.rows[0];
  if (!iv) throw new ApiHttpError(404, "RESOURCE_NOT_FOUND", "Interview not found.");
  if (iv.user_id !== userId) throw new ApiHttpError(403, "ACCESS_DENIED", "Access denied.");
  return iv;
}

interviewRoutes.post("/", async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => null)) as {
    jobRole?: string;
    experienceLevel?: string;
    difficulty?: string;
    durationMinutes?: number;
    maxQuestions?: number;
    interviewMode?: string;
  } | null;

  const jobRole = body?.jobRole?.trim() || "";
  const experienceLevel = body?.experienceLevel?.trim() || "";
  const difficulty = body?.difficulty?.trim() || "";
  const durationMinutes = Number(body?.durationMinutes || 30);
  const maxQuestions = Number(body?.maxQuestions || 8);
  const mode = (body?.interviewMode || "TEXT").toUpperCase() === "VOICE" ? "VOICE" : "TEXT";

  if (!jobRole || !experienceLevel || !difficulty) {
    throw new ApiHttpError(400, "VALIDATION_ERROR", "jobRole, experienceLevel, and difficulty are required.");
  }
  if (durationMinutes < 1 || durationMinutes > 480 || maxQuestions < 1 || maxQuestions > 20) {
    throw new ApiHttpError(400, "VALIDATION_ERROR", "Invalid durationMinutes or maxQuestions.");
  }

  const res = await dbQuery<InterviewRow>(
    c.env,
    `INSERT INTO interviews (user_id, job_role, experience_level, difficulty, duration_minutes, max_questions, status, interview_mode)
     VALUES ($1, $2, $3, $4, $5, $6, 'CREATED', $7) RETURNING *`,
    [user.id, jobRole, experienceLevel, difficulty, durationMinutes, maxQuestions, mode],
  );
  return c.json(mapInterview(res.rows[0]!));
});

interviewRoutes.get("/", async (c) => {
  const user = c.get("user");
  const res = await dbQuery<InterviewRow & { question_count: string; answer_count: string }>(
    c.env,
    `SELECT i.*,
       (SELECT COUNT(*) FROM questions q WHERE q.interview_id = i.id) AS question_count,
       (SELECT COUNT(*) FROM answers a WHERE a.interview_id = i.id) AS answer_count
     FROM interviews i
     WHERE i.user_id = $1
     ORDER BY i.created_at DESC`,
    [user.id],
  );
  return c.json(
    res.rows.map((r) => ({
      id: r.id,
      jobRole: r.job_role,
      experienceLevel: r.experience_level,
      difficulty: r.difficulty,
      status: r.status,
      interviewMode: r.interview_mode,
      overallScore: r.overall_score !== null && r.overall_score !== undefined ? Number(r.overall_score) : null,
      completedAt: r.completed_at,
      questionCount: Number(r.question_count || 0),
      answerCount: Number(r.answer_count || 0),
    })),
  );
});

interviewRoutes.get("/:id", async (c) => {
  const user = c.get("user");
  const iv = await loadOwnedInterview(c.env, c.req.param("id"), user.id);
  return c.json(mapInterview(iv));
});

interviewRoutes.post("/:id/start", async (c) => {
  const user = c.get("user");
  const iv = await loadOwnedInterview(c.env, c.req.param("id"), user.id);

  const existingQ = await dbQuery<QuestionRow>(
    c.env,
    "SELECT * FROM questions WHERE interview_id = $1 ORDER BY order_index ASC",
    [iv.id],
  );
  if (existingQ.rows.length > 0) {
    let activeIv = iv;
    if (iv.status === "CREATED") {
      const upd = await dbQuery<InterviewRow>(
        c.env,
        "UPDATE interviews SET status = 'ACTIVE', started_at = COALESCE(started_at, NOW()), updated_at = NOW() WHERE id = $1 RETURNING *",
        [iv.id],
      );
      activeIv = upd.rows[0]!;
    }
    return c.json({
      interview: mapInterview(activeIv),
      firstQuestion: mapQuestion(existingQ.rows[0]!),
    });
  }

  const profRes = await dbQuery<ProfileRow>(
    c.env,
    "SELECT * FROM profiles WHERE user_id = $1 LIMIT 1",
    [user.id],
  );
  const skills = profRes.rows[0] ? safeJsonArray(profRes.rows[0].skills) : [];

  const generated = await generateQuestions(c.env, {
    jobRole: iv.job_role,
    experienceLevel: iv.experience_level,
    difficulty: iv.difficulty,
    count: iv.max_questions,
    skills,
  });

  const { updatedInterview, firstQuestion } = await withDb(c.env, async (client) => {
    const inserted: QuestionRow[] = [];
    let idx = 1;
    for (const q of generated.questions) {
      const ins = await client.query<QuestionRow>(
        `INSERT INTO questions (interview_id, question_text, question_type, order_index, expected_focus, ai_metadata)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [
          iv.id,
          q.question_text,
          q.question_type,
          idx++,
          JSON.stringify(q.expected_focus || []),
          JSON.stringify(q.ai_metadata || {}),
        ],
      );
      inserted.push(ins.rows[0]!);
    }
    const upd = await client.query<InterviewRow>(
      "UPDATE interviews SET status = 'ACTIVE', started_at = COALESCE(started_at, NOW()), updated_at = NOW() WHERE id = $1 RETURNING *",
      [iv.id],
    );
    return { updatedInterview: upd.rows[0]!, firstQuestion: inserted[0]! };
  });

  return c.json({
    interview: mapInterview(updatedInterview),
    firstQuestion: mapQuestion(firstQuestion),
  });
});

interviewRoutes.post("/:id/questions/:questionId/answers", async (c) => {
  const user = c.get("user");
  const interviewId = c.req.param("id");
  const questionId = c.req.param("questionId");
  const iv = await loadOwnedInterview(c.env, interviewId, user.id);

  if (iv.status === "COMPLETED") {
    throw new ApiHttpError(400, "INTERVIEW_COMPLETED", "Interview is already completed.");
  }

  const body = (await c.req.json().catch(() => null)) as { answerText?: string } | null;
  const answerText = body?.answerText?.trim() || "";
  if (!answerText) {
    throw new ApiHttpError(400, "VALIDATION_ERROR", "answerText is required.");
  }

  const qRes = await dbQuery<QuestionRow>(
    c.env,
    "SELECT * FROM questions WHERE id = $1 AND interview_id = $2",
    [questionId, interviewId],
  );
  const currentQ = qRes.rows[0];
  if (!currentQ) {
    throw new ApiHttpError(404, "RESOURCE_NOT_FOUND", "Question not found.");
  }

  const dupRes = await dbQuery<AnswerRow>(
    c.env,
    "SELECT * FROM answers WHERE question_id = $1 LIMIT 1",
    [questionId],
  );
  if (dupRes.rows[0]) {
    throw new ApiHttpError(409, "ANSWER_EXISTS", "Question has already been answered.");
  }

  let evalResult: Awaited<ReturnType<typeof evaluateAnswer>> | null = null;
  let evalError: string | null = null;
  try {
    evalResult = await evaluateAnswer(c.env, {
      questionText: currentQ.question_text,
      answerText,
      expectedFocus: currentQ.expected_focus,
      jobRole: iv.job_role,
      experienceLevel: iv.experience_level,
    });
  } catch (err) {
    evalError = err instanceof Error ? err.message : "Evaluation failed";
  }

  const savedAnswer = await dbQuery<AnswerRow>(
    c.env,
    `INSERT INTO answers (
      question_id, interview_id, answer_text, ai_score, ai_feedback,
      strengths, weaknesses, missing_concepts, improvements, better_example,
      follow_up_recommended, evaluation_status, evaluation_error, criteria_json
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`,
    [
      questionId,
      interviewId,
      answerText,
      evalResult ? evalResult.score : null,
      evalResult ? evalResult.better_explanation || evalResult.strengths[0] || "Evaluated" : null,
      JSON.stringify(evalResult?.strengths || []),
      JSON.stringify(evalResult?.weaknesses || []),
      JSON.stringify(evalResult?.missing_concepts || []),
      JSON.stringify(evalResult?.suggested_improvements || []),
      evalResult?.better_explanation || null,
      Boolean(evalResult?.follow_up_recommended),
      evalResult ? "COMPLETED" : "FAILED",
      evalError,
      JSON.stringify(evalResult?.criteria || {}),
    ],
  );

  const allQRes = await dbQuery<QuestionRow>(
    c.env,
    "SELECT * FROM questions WHERE interview_id = $1 ORDER BY order_index ASC",
    [interviewId],
  );
  const allARes = await dbQuery<AnswerRow>(
    c.env,
    "SELECT * FROM answers WHERE interview_id = $1",
    [interviewId],
  );
  const answeredIds = new Set(allARes.rows.map((a) => a.question_id));
  const totalQuestions = allQRes.rows.length;

  let nextQuestion: QuestionRow | null = null;
  if (
    evalResult?.follow_up_recommended &&
    currentQ.question_type !== "follow_up" &&
    totalQuestions < iv.max_questions
  ) {
    try {
      const followUpText =
        evalResult.follow_up_question ||
        (
          await generateFollowUp(c.env, {
            questionText: currentQ.question_text,
            answerText,
            evaluationFeedback: evalResult.better_explanation,
            jobRole: iv.job_role,
            experienceLevel: iv.experience_level,
          })
        ).follow_up_question;

      const shiftRes = await withDb(c.env, async (client) => {
        await client.query(
          "UPDATE questions SET order_index = order_index + 1 WHERE interview_id = $1 AND order_index > $2",
          [interviewId, currentQ.order_index],
        );
        const ins = await client.query<QuestionRow>(
          `INSERT INTO questions (interview_id, parent_question_id, question_text, question_type, order_index, expected_focus, ai_metadata)
           VALUES ($1, $2, $3, 'follow_up', $4, '[]', '{}') RETURNING *`,
          [interviewId, currentQ.id, followUpText, currentQ.order_index + 1],
        );
        return ins.rows[0]!;
      });
      nextQuestion = shiftRes;
    } catch {
      // Fall back to next pre-generated question if follow-up insertion fails
    }
  }

  if (!nextQuestion) {
    nextQuestion =
      allQRes.rows.find((q) => !answeredIds.has(q.id) && q.order_index > currentQ.order_index) ||
      allQRes.rows.find((q) => !answeredIds.has(q.id)) ||
      null;
  }

  let interviewCompleted = false;
  if (!nextQuestion) {
    const scores = allARes.rows
      .map((a) => (a.ai_score !== null && a.ai_score !== undefined ? Number(a.ai_score) : null))
      .filter((n): n is number => n !== null);
    const overall = computeInterviewScore(scores);
    await dbQuery(
      c.env,
      "UPDATE interviews SET status = 'COMPLETED', overall_score = $1, completed_at = NOW(), updated_at = NOW() WHERE id = $2",
      [overall, interviewId],
    );
    interviewCompleted = true;
  }

  return c.json({
    answer: mapAnswer(savedAnswer.rows[0]!),
    nextQuestion: nextQuestion ? mapQuestion(nextQuestion) : null,
    interviewCompleted,
  });
});

interviewRoutes.post("/:id/end", async (c) => {
  const user = c.get("user");
  const iv = await loadOwnedInterview(c.env, c.req.param("id"), user.id);
  if (iv.status === "COMPLETED") {
    return c.json(mapInterview(iv));
  }

  const aRes = await dbQuery<AnswerRow>(
    c.env,
    "SELECT ai_score FROM answers WHERE interview_id = $1 AND evaluation_status = 'COMPLETED'",
    [iv.id],
  );
  const scores = aRes.rows
    .map((a) => (a.ai_score !== null && a.ai_score !== undefined ? Number(a.ai_score) : null))
    .filter((n): n is number => n !== null);
  const overall = computeInterviewScore(scores);

  const upd = await dbQuery<InterviewRow>(
    c.env,
    "UPDATE interviews SET status = 'COMPLETED', overall_score = $1, completed_at = COALESCE(completed_at, NOW()), updated_at = NOW() WHERE id = $2 RETURNING *",
    [overall, iv.id],
  );
  return c.json(mapInterview(upd.rows[0]!));
});

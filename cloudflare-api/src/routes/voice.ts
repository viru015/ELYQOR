import { Hono } from "hono";
import { computeInterviewScore, evaluateAnswer } from "../lib/ai.ts";
import { dbQuery, withDb } from "../lib/db.ts";
import { buildInterviewReport, mapInterview } from "../lib/mappers.ts";
import {
  ApiHttpError,
  type AnswerRow,
  type Env,
  type InterviewRow,
  type QuestionRow,
  type UserRow,
  type VoiceSessionRow,
  type VoiceTranscriptRow,
} from "../types.ts";

export const voiceRoutes = new Hono<{ Bindings: Env; Variables: { user: UserRow } }>();

const SUPPORTED_VOICES = ["Aoede", "Puck", "Charon", "Kore", "Fenrir", "Leda", "Orus", "Zephyr"];

function getVoiceSettings(env: Env) {
  const apiKey = env.GEMINI_API_KEY?.trim() || "";
  const model = env.GEMINI_LIVE_MODEL || "gemini-2.5-flash-native-audio-preview-12-2025";
  const voice = env.GEMINI_LIVE_VOICE || "Aoede";
  const provider = (env.VOICE_PROVIDER || "gemini-live").toLowerCase();
  const configured = Boolean(apiKey) && provider !== "disabled";
  return { apiKey, model, voice, provider, configured };
}

voiceRoutes.get("/config", (c) => {
  const cfg = getVoiceSettings(c.env);
  const status = {
    providerId: "gemini-live",
    displayName: "Gemini Live API (Free Tier)",
    freeTier: true,
    configured: cfg.configured,
    available: cfg.configured,
    model: cfg.model,
    defaultVoice: cfg.voice,
    supportedVoices: SUPPORTED_VOICES,
    statusReason: cfg.configured
      ? `Gemini Live API ready (${cfg.model}).`
      : "GEMINI_API_KEY is not configured on the server.",
    quotaExceeded: false,
  };
  return c.json({
    available: cfg.configured,
    activeProvider: "gemini-live",
    providerDisplayName: "Gemini Live API (Free Tier)",
    freeTier: true,
    allowLocalFallback: false,
    model: cfg.model,
    defaultVoice: cfg.voice,
    supportedVoices: SUPPORTED_VOICES,
    textModeAvailable: true,
    message: status.statusReason,
    providers: { "gemini-live": status },
  });
});

voiceRoutes.post("/interviews/:interviewId/sessions", async (c) => {
  const user = c.get("user");
  const interviewId = c.req.param("interviewId");
  const body = (await c.req.json().catch(() => ({}))) as { provider?: string; voice?: string };
  const cfg = getVoiceSettings(c.env);
  if (!cfg.configured) {
    throw new ApiHttpError(503, "VOICE_UNAVAILABLE", "Real-time voice service is not configured.");
  }

  const ivRes = await dbQuery<InterviewRow>(c.env, "SELECT * FROM interviews WHERE id = $1", [interviewId]);
  const iv = ivRes.rows[0];
  if (!iv) throw new ApiHttpError(404, "RESOURCE_NOT_FOUND", "Interview not found.");
  if (iv.user_id !== user.id) throw new ApiHttpError(403, "ACCESS_DENIED", "Access denied.");
  if (iv.status === "COMPLETED") {
    throw new ApiHttpError(400, "INTERVIEW_COMPLETED", "Interview is already completed.");
  }

  const chosenVoice = body.voice && SUPPORTED_VOICES.includes(body.voice) ? body.voice : cfg.voice;
  const durationLimit = Math.max(60, iv.duration_minutes * 60);

  const session = await withDb(c.env, async (client) => {
    const existing = await client.query<VoiceSessionRow>(
      "SELECT * FROM voice_sessions WHERE interview_id = $1 AND status IN ('CREATED', 'ACTIVE') LIMIT 1",
      [interviewId],
    );
    if (existing.rows[0]) {
      return existing.rows[0];
    }
    try {
      const ins = await client.query<VoiceSessionRow>(
        `INSERT INTO voice_sessions (interview_id, user_id, provider, model, voice, status, duration_limit_seconds, started_at)
         VALUES ($1, $2, 'gemini-live', $3, $4, 'ACTIVE', $5, NOW()) RETURNING *`,
        [interviewId, user.id, cfg.model, chosenVoice, durationLimit],
      );
      await client.query(
        `UPDATE interviews
         SET status = 'ACTIVE', interview_mode = 'VOICE', voice_provider = 'gemini-live', voice_model = $1,
             started_at = COALESCE(started_at, NOW()), updated_at = NOW()
         WHERE id = $2`,
        [cfg.model, interviewId],
      );
      return ins.rows[0]!;
    } catch (err: unknown) {
      const pgCode = (err as { code?: string })?.code;
      if (pgCode === "23505") {
        const retryExisting = await client.query<VoiceSessionRow>(
          "SELECT * FROM voice_sessions WHERE interview_id = $1 AND status IN ('CREATED', 'ACTIVE') LIMIT 1",
          [interviewId],
        );
        if (retryExisting.rows[0]) return retryExisting.rows[0];
      }
      throw err;
    }
  });

  const firstName = user.full_name.trim().split(/\s+/)[0] || "there";
  return c.json({
    sessionId: session.id,
    interviewId,
    provider: "gemini-live",
    providerDisplayName: "Gemini Live API (Free Tier)",
    freeTier: true,
    fallbackActivated: false,
    model: session.model,
    voice: session.voice,
    status: session.status,
    wsPath: `/ws/voice/${interviewId}/${session.id}`,
    remainingSeconds: session.duration_limit_seconds,
    maxQuestions: iv.max_questions,
    openingPrompt: `Greet ${firstName} naturally, introduce yourself as their Elyqor interviewer for the ${iv.experience_level} ${iv.job_role} interview, and ask Question 1.`,
  });
});

interface TranscriptInput {
  speaker: "AI" | "CANDIDATE" | "SYSTEM";
  transcriptText: string;
  realtimeItemId?: string;
  sequenceIndex: number;
  final?: boolean;
  spokenAt?: string;
}

async function upsertTranscriptBatch(
  env: Env,
  interviewId: string,
  sessionId: string,
  entries: TranscriptInput[],
) {
  await withDb(env, async (client) => {
    for (const item of entries) {
      if (!item.transcriptText || !item.transcriptText.trim()) continue;
      await client.query(
        `INSERT INTO voice_transcript_entries
           (interview_id, voice_session_id, speaker, transcript_text, realtime_item_id, sequence_index, is_final, spoken_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::timestamptz, NOW()))
         ON CONFLICT (voice_session_id, sequence_index) DO UPDATE SET
           transcript_text = EXCLUDED.transcript_text,
           is_final = EXCLUDED.is_final`,
        [
          interviewId,
          sessionId,
          item.speaker || "SYSTEM",
          item.transcriptText.trim(),
          item.realtimeItemId || null,
          item.sequenceIndex,
          item.final !== false,
          item.spokenAt || null,
        ],
      );
    }
  });
}

function mapTranscript(row: VoiceTranscriptRow) {
  return {
    id: row.id,
    speaker: row.speaker,
    transcriptText: row.transcript_text,
    realtimeItemId: row.realtime_item_id,
    sequenceIndex: row.sequence_index,
    final: row.is_final,
    isFinal: row.is_final,
    spokenAt: row.spoken_at,
    questionId: row.question_id,
  };
}

voiceRoutes.post("/interviews/:interviewId/sessions/:sessionId/transcripts", async (c) => {
  const user = c.get("user");
  const interviewId = c.req.param("interviewId");
  const sessionId = c.req.param("sessionId");
  const ivRes = await dbQuery<InterviewRow>(c.env, "SELECT * FROM interviews WHERE id = $1", [interviewId]);
  if (!ivRes.rows[0]) throw new ApiHttpError(404, "RESOURCE_NOT_FOUND", "Interview not found.");
  if (ivRes.rows[0].user_id !== user.id) throw new ApiHttpError(403, "ACCESS_DENIED", "Access denied.");

  const body = (await c.req.json().catch(() => ({}))) as { entries?: TranscriptInput[] };
  if (Array.isArray(body.entries) && body.entries.length > 0) {
    await upsertTranscriptBatch(c.env, interviewId, sessionId, body.entries);
  }
  const rows = await dbQuery<VoiceTranscriptRow>(
    c.env,
    "SELECT * FROM voice_transcript_entries WHERE interview_id = $1 ORDER BY sequence_index ASC",
    [interviewId],
  );
  return c.json(rows.rows.map(mapTranscript));
});

voiceRoutes.get("/interviews/:interviewId/transcript", async (c) => {
  const user = c.get("user");
  const interviewId = c.req.param("interviewId");
  const ivRes = await dbQuery<InterviewRow>(c.env, "SELECT * FROM interviews WHERE id = $1", [interviewId]);
  if (!ivRes.rows[0]) throw new ApiHttpError(404, "RESOURCE_NOT_FOUND", "Interview not found.");
  if (ivRes.rows[0].user_id !== user.id) throw new ApiHttpError(403, "ACCESS_DENIED", "Access denied.");

  const rows = await dbQuery<VoiceTranscriptRow>(
    c.env,
    "SELECT * FROM voice_transcript_entries WHERE interview_id = $1 ORDER BY sequence_index ASC",
    [interviewId],
  );
  return c.json(rows.rows.map(mapTranscript));
});

voiceRoutes.post("/interviews/:interviewId/sessions/:sessionId/heartbeat", async (c) => {
  const user = c.get("user");
  const interviewId = c.req.param("interviewId");
  const sessionId = c.req.param("sessionId");
  const res = await dbQuery<VoiceSessionRow>(
    c.env,
    "SELECT * FROM voice_sessions WHERE id = $1 AND interview_id = $2",
    [sessionId, interviewId],
  );
  const s = res.rows[0];
  if (!s) throw new ApiHttpError(404, "RESOURCE_NOT_FOUND", "Voice session not found.");
  if (s.user_id !== user.id) throw new ApiHttpError(403, "ACCESS_DENIED", "Access denied.");

  const startedMs = s.started_at ? new Date(s.started_at).getTime() : Date.now();
  const elapsedSec = Math.max(0, Math.floor((Date.now() - startedMs) / 1000));
  const remainingSeconds = Math.max(0, s.duration_limit_seconds - elapsedSec);
  return c.json({
    sessionId: s.id,
    status: s.status,
    remainingSeconds,
    shouldEnd: remainingSeconds <= 0 || s.status === "ENDED" || s.status === "EXPIRED",
  });
});

interface TurnPair {
  questionText: string;
  answerText: string;
  followUp: boolean;
  entryIds: string[];
}

function groupIntoPairs(entries: VoiceTranscriptRow[], maxQuestions: number): TurnPair[] {
  const pairs: TurnPair[] = [];
  let currentAi = "";
  let currentCand = "";
  let currentIds: string[] = [];

  for (const e of entries) {
    if (e.speaker === "SYSTEM") continue;
    if (e.speaker === "AI") {
      if (currentCand.length > 0) {
        const q = currentAi.trim() || "Spoken interview prompt";
        const lower = q.toLowerCase();
        pairs.push({
          questionText: q,
          answerText: currentCand.trim(),
          followUp: lower.includes("follow up") || lower.includes("elaborate") || lower.includes("dig deeper"),
          entryIds: currentIds,
        });
        currentAi = "";
        currentCand = "";
        currentIds = [];
        if (pairs.length >= maxQuestions) break;
      }
      currentAi = currentAi ? `${currentAi} ${e.transcript_text}` : e.transcript_text;
      currentIds.push(e.id);
    } else if (e.speaker === "CANDIDATE") {
      if (!currentAi) currentAi = "Candidate opening response";
      currentCand = currentCand ? `${currentCand} ${e.transcript_text}` : e.transcript_text;
      currentIds.push(e.id);
    }
  }
  if ((currentAi || currentCand) && pairs.length < maxQuestions && (currentCand || pairs.length === 0)) {
    const q = currentAi.trim() || "Spoken interview prompt";
    const lower = q.toLowerCase();
    pairs.push({
      questionText: q,
      answerText: currentCand.trim(),
      followUp: lower.includes("follow up") || lower.includes("elaborate") || lower.includes("dig deeper"),
      entryIds: currentIds,
    });
  }
  return pairs;
}

voiceRoutes.post("/interviews/:interviewId/sessions/:sessionId/complete", async (c) => {
  const user = c.get("user");
  const interviewId = c.req.param("interviewId");
  const sessionId = c.req.param("sessionId");

  const ivRes = await dbQuery<InterviewRow>(c.env, "SELECT * FROM interviews WHERE id = $1", [interviewId]);
  const iv = ivRes.rows[0];
  if (!iv) throw new ApiHttpError(404, "RESOURCE_NOT_FOUND", "Interview not found.");
  if (iv.user_id !== user.id) throw new ApiHttpError(403, "ACCESS_DENIED", "Access denied.");

  const sRes = await dbQuery<VoiceSessionRow>(
    c.env,
    "SELECT * FROM voice_sessions WHERE id = $1 AND interview_id = $2",
    [sessionId, interviewId],
  );
  const session = sRes.rows[0];
  if (!session) throw new ApiHttpError(404, "RESOURCE_NOT_FOUND", "Voice session not found.");

  const body = (await c.req.json().catch(() => ({}))) as { entries?: TranscriptInput[] };
  if (iv.status !== "COMPLETED" && Array.isArray(body.entries) && body.entries.length > 0) {
    await upsertTranscriptBatch(c.env, interviewId, sessionId, body.entries);
  }

  if (session.status === "CREATED" || session.status === "ACTIVE") {
    await dbQuery(
      c.env,
      "UPDATE voice_sessions SET status = 'ENDED', ended_at = NOW(), updated_at = NOW() WHERE id = $1",
      [sessionId],
    );
  }

  let finalIv = iv;
  if (iv.status !== "COMPLETED") {
    const qCountRes = await dbQuery<{ count: string }>(
      c.env,
      "SELECT COUNT(*) AS count FROM questions WHERE interview_id = $1",
      [interviewId],
    );
    const tRes = await dbQuery<VoiceTranscriptRow>(
      c.env,
      "SELECT * FROM voice_transcript_entries WHERE interview_id = $1 ORDER BY sequence_index ASC",
      [interviewId],
    );

    if (Number(qCountRes.rows[0]?.count || 0) === 0 && tRes.rows.length > 0) {
      const pairs = groupIntoPairs(tRes.rows, iv.max_questions);
      let order = 1;
      for (const pair of pairs) {
        const qType = order === 1 ? "opening" : pair.followUp ? "follow_up" : "technical";
        const qIns = await dbQuery<QuestionRow>(
          c.env,
          `INSERT INTO questions (interview_id, question_text, question_type, order_index, expected_focus, ai_metadata)
           VALUES ($1, $2, $3, $4, '[]', $5) RETURNING *`,
          [
            interviewId,
            pair.questionText,
            qType,
            order++,
            JSON.stringify({ mode: "VOICE", provider: iv.voice_provider || "gemini-live" }),
          ],
        );
        const qRow = qIns.rows[0]!;
        if (pair.entryIds.length > 0) {
          await dbQuery(
            c.env,
            "UPDATE voice_transcript_entries SET question_id = $1 WHERE id = ANY($2::uuid[])",
            [qRow.id, pair.entryIds],
          );
        }
        if (pair.answerText) {
          try {
            const evalRes = await evaluateAnswer(c.env, {
              questionText: qRow.question_text,
              answerText: pair.answerText,
              expectedFocus: "[]",
              jobRole: iv.job_role,
              experienceLevel: iv.experience_level,
            });
            await dbQuery(
              c.env,
              `INSERT INTO answers (
                question_id, interview_id, answer_text, ai_score, ai_feedback,
                strengths, weaknesses, missing_concepts, improvements, better_example,
                follow_up_recommended, evaluation_status, criteria_json
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'COMPLETED', $12)`,
              [
                qRow.id,
                interviewId,
                pair.answerText,
                evalRes.score,
                evalRes.better_explanation || evalRes.strengths[0] || "Evaluated",
                JSON.stringify(evalRes.strengths),
                JSON.stringify(evalRes.weaknesses),
                JSON.stringify(evalRes.missing_concepts),
                JSON.stringify(evalRes.suggested_improvements),
                evalRes.better_explanation,
                evalRes.follow_up_recommended,
                JSON.stringify(evalRes.criteria),
              ],
            );
          } catch (err) {
            await dbQuery(
              c.env,
              `INSERT INTO answers (question_id, interview_id, answer_text, evaluation_status, evaluation_error)
               VALUES ($1, $2, $3, 'FAILED', $4)`,
              [qRow.id, interviewId, pair.answerText, err instanceof Error ? err.message : "Evaluation failed"],
            );
          }
        }
      }
    }

    const scoreRes = await dbQuery<AnswerRow>(
      c.env,
      "SELECT ai_score FROM answers WHERE interview_id = $1 AND ai_score IS NOT NULL",
      [interviewId],
    );
    const scores = scoreRes.rows.map((r) => Number(r.ai_score));
    const overall = computeInterviewScore(scores);

    const upd = await dbQuery<InterviewRow>(
      c.env,
      "UPDATE interviews SET status = 'COMPLETED', overall_score = $1, completed_at = NOW(), updated_at = NOW() WHERE id = $2 RETURNING *",
      [overall, interviewId],
    );
    finalIv = upd.rows[0]!;
  }

  const report = await buildInterviewReport(c.env, interviewId, user.id);
  return c.json({
    interview: mapInterview(finalIv),
    report,
  });
});

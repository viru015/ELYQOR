import { Hono } from "hono";
import { dbQuery } from "../lib/db.ts";
import { buildInterviewReport, safeJsonArray } from "../lib/mappers.ts";
import type { AnswerRow, Env, InterviewRow, UserRow } from "../types.ts";

export const dashboardRoutes = new Hono<{ Bindings: Env; Variables: { user: UserRow } }>();

dashboardRoutes.get("/dashboard", async (c) => {
  const user = c.get("user");
  const [ivRes, weakRes] = await Promise.all([
    dbQuery<InterviewRow>(
      c.env,
      "SELECT * FROM interviews WHERE user_id = $1 ORDER BY created_at DESC",
      [user.id],
    ),
    dbQuery<Pick<AnswerRow, "weaknesses" | "improvements" | "ai_score">>(
      c.env,
      `SELECT a.weaknesses, a.improvements, a.ai_score
       FROM answers a
       JOIN interviews i ON i.id = a.interview_id
       WHERE i.user_id = $1 AND a.evaluation_status = 'COMPLETED'
       ORDER BY a.created_at DESC
       LIMIT 30`,
      [user.id],
    ),
  ]);
  const interviews = ivRes.rows;
  const completed = interviews.filter((i) => i.status === "COMPLETED" && i.overall_score !== null);
  const averageScore =
    completed.length > 0
      ? Math.round(
          (completed.reduce((sum, i) => sum + Number(i.overall_score || 0), 0) / completed.length) * 100,
        ) / 100
      : null;

  const recentInterviews = interviews.slice(0, 5).map((i) => ({
    id: i.id,
    jobRole: i.job_role,
    experienceLevel: i.experience_level,
    overallScore: i.overall_score !== null && i.overall_score !== undefined ? Number(i.overall_score) : null,
    completedAt: i.completed_at,
  }));

  const byMonth = new Map<string, { sum: number; count: number }>();
  const byDay = new Map<string, { sum: number; count: number }>();
  for (const i of completed) {
    const rawDate = i.completed_at || i.created_at;
    const iso = rawDate instanceof Date ? rawDate.toISOString() : String(rawDate);
    const monthKey = iso.slice(0, 7);
    const dayKey = iso.slice(0, 10);
    const score = Number(i.overall_score || 0);

    const mCur = byMonth.get(monthKey) || { sum: 0, count: 0 };
    mCur.sum += score;
    mCur.count += 1;
    byMonth.set(monthKey, mCur);

    const dCur = byDay.get(dayKey) || { sum: 0, count: 0 };
    dCur.sum += score;
    dCur.count += 1;
    byDay.set(dayKey, dCur);
  }

  let progressOverTime = [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, v]) => ({
      period,
      averageScore: Math.round((v.sum / v.count) * 100) / 100,
      interviewCount: v.count,
    }));

  if (byMonth.size <= 1 && byDay.size > 1) {
    progressOverTime = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8)
      .map(([period, v]) => ({
        period,
        averageScore: Math.round((v.sum / v.count) * 100) / 100,
        interviewCount: v.count,
      }));
  } else if (byMonth.size <= 1 && byDay.size === 1 && completed.length > 1) {
    progressOverTime = [...completed]
      .slice(0, 8)
      .reverse()
      .map((i, idx) => ({
        period: `Session ${idx + 1}`,
        averageScore: Math.round(Number(i.overall_score || 0) * 100) / 100,
        interviewCount: 1,
      }));
  }

  const weakSet = new Set<string>();
  const recSet = new Set<string>();
  for (const row of weakRes.rows) {
    if (Number(row.ai_score ?? 100) < 75) {
      for (const w of safeJsonArray(row.weaknesses)) weakSet.add(w);
    }
    for (const r of safeJsonArray(row.improvements)) recSet.add(r);
  }

  const strongRoles = new Set<string>();
  for (const i of completed) {
    if (Number(i.overall_score || 0) >= 75) strongRoles.add(i.job_role);
  }

  return c.json({
    totalInterviews: interviews.length,
    averageScore,
    recentInterviews,
    progressOverTime,
    weakSkillAreas: [...weakSet].slice(0, 10),
    recommendedImprovements: [...recSet].slice(0, 6),
    strongestSkills: [...strongRoles].slice(0, 6),
  });
});

dashboardRoutes.get("/reports/:interviewId", async (c) => {
  const user = c.get("user");
  const report = await buildInterviewReport(c.env, c.req.param("interviewId"), user.id);
  return c.json(report);
});

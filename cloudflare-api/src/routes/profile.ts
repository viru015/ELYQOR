import { Hono } from "hono";
import { withDb } from "../lib/db.ts";
import { safeJsonArray, safeJsonObject } from "../lib/mappers.ts";
import type { Env, ProfileRow, UserRow } from "../types.ts";

export type AuthedVars = { user: UserRow };

export const profileRoutes = new Hono<{ Bindings: Env; Variables: AuthedVars }>();

function mapProfile(user: UserRow, p: ProfileRow) {
  return {
    id: p.id,
    userId: p.user_id,
    email: user.email,
    fullName: user.full_name,
    targetRole: p.target_role,
    experienceLevel: p.experience_level,
    difficulty: p.difficulty,
    skills: safeJsonArray(p.skills),
    preferences: safeJsonObject(p.preferences),
  };
}

profileRoutes.get("/", async (c) => {
  const user = c.get("user");
  const profile = await withDb(c.env, async (client) => {
    const res = await client.query<ProfileRow>("SELECT * FROM profiles WHERE user_id = $1 LIMIT 1", [user.id]);
    if (res.rows[0]) return res.rows[0];
    const ins = await client.query<ProfileRow>(
      "INSERT INTO profiles (user_id, skills, preferences) VALUES ($1, '[]', '{}') RETURNING *",
      [user.id],
    );
    return ins.rows[0]!;
  });
  return c.json(mapProfile(user, profile));
});

profileRoutes.put("/", async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => ({}))) as {
    targetRole?: string | null;
    experienceLevel?: string | null;
    difficulty?: string | null;
    skills?: unknown[];
    preferences?: Record<string, unknown>;
  };
  const skillsJson = JSON.stringify(Array.isArray(body.skills) ? body.skills.map(String) : []);
  const prefsJson = JSON.stringify(
    body.preferences && typeof body.preferences === "object" && !Array.isArray(body.preferences)
      ? body.preferences
      : {},
  );
  const profile = await withDb(c.env, async (client) => {
    const res = await client.query<ProfileRow>(
      `INSERT INTO profiles (user_id, target_role, experience_level, difficulty, skills, preferences)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id) DO UPDATE SET
         target_role = EXCLUDED.target_role,
         experience_level = EXCLUDED.experience_level,
         difficulty = EXCLUDED.difficulty,
         skills = EXCLUDED.skills,
         preferences = EXCLUDED.preferences,
         updated_at = NOW()
       RETURNING *`,
      [
        user.id,
        body.targetRole ?? null,
        body.experienceLevel ?? null,
        body.difficulty ?? null,
        skillsJson,
        prefsJson,
      ],
    );
    return res.rows[0]!;
  });
  return c.json(mapProfile(user, profile));
});

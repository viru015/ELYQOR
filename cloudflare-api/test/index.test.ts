import { describe, expect, it } from "vitest";
import app from "../src/index.ts";
import { signJwt, verifyJwt } from "../src/lib/crypto.ts";
import { computeInterviewScore, computeQuestionScore } from "../src/lib/ai.ts";
import type { Env } from "../src/types.ts";

const TEST_ENV: Env = {
  JWT_SECRET: "QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE=",
  AI_PROVIDER: "mock",
  AI_INTERNAL_KEY: "test-internal-key",
  CORS_ALLOWED_ORIGINS: "https://elyqor-frontend.onrender.com",
  GOOGLE_CLIENT_ID: "test-client.apps.googleusercontent.com",
  GEMINI_API_KEY: "test-gemini-key",
  VOICE_PROVIDER: "gemini-live",
};

const DUMMY_CTX = {
  waitUntil() {},
  passThroughOnException() {},
} as unknown as ExecutionContext;

describe("Elyqor Cloudflare Workers API", () => {
  it("returns UP on health endpoints", async () => {
    const r1 = await app.fetch(new Request("http://localhost/actuator/health"), TEST_ENV, DUMMY_CTX);
    expect(r1.status).toBe(200);
    expect(await r1.json()).toMatchObject({ status: "UP" });

    const r2 = await app.fetch(new Request("http://localhost/api/health"), TEST_ENV, DUMMY_CTX);
    expect(r2.status).toBe(200);
    expect(await r2.json()).toMatchObject({ status: "UP", runtime: "cloudflare-workers" });
  });

  it("enforces 401 on protected routes and 403 REGISTRATION_DISABLED on /api/auth/register", async () => {
    const dash = await app.fetch(new Request("http://localhost/api/dashboard"), TEST_ENV, DUMMY_CTX);
    expect(dash.status).toBe(401);

    const reg = await app.fetch(
      new Request("http://localhost/api/auth/register", { method: "POST", body: "{}" }),
      TEST_ENV,
      DUMMY_CTX,
    );
    expect(reg.status).toBe(403);
    expect(await reg.json()).toMatchObject({ error: "REGISTRATION_DISABLED" });
  });

  it("exposes oauth config and handles CORS preflight for production frontend", async () => {
    const oauth = await app.fetch(new Request("http://localhost/api/auth/oauth/config"), TEST_ENV, DUMMY_CTX);
    expect(oauth.status).toBe(200);
    expect(await oauth.json()).toMatchObject({
      google: { enabled: true, configured: true, clientId: "test-client.apps.googleusercontent.com" },
    });

    const preflight = await app.fetch(
      new Request("http://localhost/api/interviews", {
        method: "OPTIONS",
        headers: {
          Origin: "https://elyqor-frontend.onrender.com",
          "Access-Control-Request-Method": "POST",
        },
      }),
      TEST_ENV,
      DUMMY_CTX,
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("https://elyqor-frontend.onrender.com");
  });

  it("signs and verifies HMAC-SHA256 JWTs compatible with Spring Boot secret format", async () => {
    const token = await signJwt("candidate@example.com", TEST_ENV.JWT_SECRET, 3600);
    const claims = await verifyJwt(token, TEST_ENV.JWT_SECRET);
    expect(claims.sub).toBe("candidate@example.com");
  });

  it("protects /ai/* with X-Internal-Key and generates/evaluates in mock mode", async () => {
    const unauth = await app.fetch(new Request("http://localhost/ai/health"), TEST_ENV, DUMMY_CTX);
    expect(unauth.status).toBe(401);

    const qRes = await app.fetch(
      new Request("http://localhost/ai/questions/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-key": "test-internal-key",
        },
        body: JSON.stringify({
          job_role: "Backend Engineer",
          experience_level: "Mid",
          difficulty: "Medium",
          count: 3,
          skills: ["TypeScript", "PostgreSQL"],
        }),
      }),
      TEST_ENV,
      DUMMY_CTX,
    );
    expect(qRes.status).toBe(200);
    const qBody = (await qRes.json()) as { questions: unknown[] };
    expect(qBody.questions).toHaveLength(3);

    const eRes = await app.fetch(
      new Request("http://localhost/ai/answers/evaluate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-key": "test-internal-key",
        },
        body: JSON.stringify({
          question_text: "Explain idempotency",
          answer_text: "Use idempotency keys with database unique constraints.",
          job_role: "Backend Engineer",
          experience_level: "Mid",
        }),
      }),
      TEST_ENV,
      DUMMY_CTX,
    );
    expect(eRes.status).toBe(200);
    const eBody = (await eRes.json()) as { score: number; follow_up_recommended: boolean };
    expect(eBody.score).toBeGreaterThan(0);
    expect(eBody.follow_up_recommended).toBe(true);
  });

  it("computes deterministic rubric and interview scores", () => {
    expect(
      computeQuestionScore({
        correctness: 5,
        relevance: 4,
        completeness: 4,
        clarity: 4,
        practical_understanding: 3,
      }),
    ).toBe(80);
    expect(computeInterviewScore([80, 90])).toBe(85);
    expect(computeInterviewScore([])).toBe(0);
  });
});

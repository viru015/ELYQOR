import { Hono } from "hono";
import { cors } from "hono/cors";
import { verifyJwt } from "./lib/crypto.ts";
import { dbQuery } from "./lib/db.ts";
import { aiRoutes } from "./routes/ai.ts";
import { authRoutes } from "./routes/auth.ts";
import { dashboardRoutes } from "./routes/dashboard.ts";
import { interviewRoutes } from "./routes/interviews.ts";
import { profileRoutes } from "./routes/profile.ts";
import { voiceRoutes } from "./routes/voice.ts";
import { ApiHttpError, type Env, type UserRow } from "./types.ts";
import { VoiceBridgeDO } from "./voice/VoiceBridgeDO.ts";

export { VoiceBridgeDO };

function parseAllowedOrigins(raw?: string): string[] {
  const list = (raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!list.includes("http://localhost:5173")) list.unshift("http://localhost:5173");
  if (!list.includes("http://localhost")) list.push("http://localhost");
  return list;
}

const app = new Hono<{ Bindings: Env; Variables: { user: UserRow } }>();

app.use("*", async (c, next) => {
  const allowed = parseAllowedOrigins(c.env.CORS_ALLOWED_ORIGINS);
  const mw = cors({
    origin: (origin) => (allowed.includes(origin) ? origin : ""),
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Authorization", "Content-Type", "X-Requested-With", "X-Internal-Key"],
    credentials: true,
    maxAge: 3600,
  });
  return mw(c, next);
});

app.onError((err, c) => {
  const path = new URL(c.req.url).pathname;
  if (err instanceof ApiHttpError) {
    return c.json(
      {
        error: err.code,
        message: err.message,
        path,
        timestamp: new Date().toISOString(),
      },
      err.status as 400 | 401 | 403 | 404 | 409 | 503,
    );
  }
  console.error("Unhandled Worker error:", err);
  return c.json(
    {
      error: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred.",
      path,
      timestamp: new Date().toISOString(),
    },
    500,
  );
});

app.get("/actuator/health", (c) => c.json({ status: "UP", groups: ["liveness", "readiness"] }));
app.get("/actuator/health/readiness", (c) => c.json({ status: "UP" }));
app.get("/api/health", (c) => c.json({ status: "UP", runtime: "cloudflare-workers" }));

app.route("/api/auth", authRoutes);
app.route("/ai", aiRoutes);

app.get("/ws/voice/:interviewId/:sessionId", async (c) => {
  const sessionId = c.req.param("sessionId");
  const ctx = c.executionCtx as ExecutionContext & {
    exports?: {
      VoiceBridgeDO?: {
        getByName(name: string, opts?: { locationHint?: string }): { fetch(req: Request): Promise<Response> };
      };
    };
  };
  const stub = ctx.exports?.VoiceBridgeDO?.getByName(sessionId, { locationHint: "wnam" });
  if (!stub) {
    throw new ApiHttpError(503, "VOICE_UNAVAILABLE", "Voice Durable Object binding is unavailable.");
  }
  return stub.fetch(c.req.raw);
});

app.use("/api/*", async (c, next) => {
  const path = new URL(c.req.url).pathname;
  if (path.startsWith("/api/auth/") || path === "/api/health") {
    return next();
  }
  const authHeader = c.req.header("Authorization") || "";
  if (!/^bearer\s+/i.test(authHeader)) {
    throw new ApiHttpError(401, "UNAUTHORIZED", "Unauthorized");
  }
  const jwt = authHeader.slice(7).trim();
  const claims = await verifyJwt(jwt, c.env.JWT_SECRET);
  const res = await dbQuery<UserRow>(
    c.env,
    "SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1",
    [claims.sub.trim().toLowerCase()],
  );
  const user = res.rows[0];
  if (!user || !user.is_active) {
    throw new ApiHttpError(401, "UNAUTHORIZED", "User account is inactive or not found.");
  }
  c.set("user", user);
  return next();
});

app.route("/api/profile", profileRoutes);
app.route("/api/interviews", interviewRoutes);
app.route("/api/voice", voiceRoutes);
app.route("/api", dashboardRoutes);

export default app;

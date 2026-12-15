import { Hono } from "hono";
import { dbQuery, withDb } from "../lib/db.ts";
import { exchangeGoogleCode, signJwt, verifyGoogleIdToken, verifyPassword } from "../lib/crypto.ts";
import { ApiHttpError, type Env, type UserRow } from "../types.ts";

export const authRoutes = new Hono<{ Bindings: Env }>();

authRoutes.post("/register", (c) => {
  return c.json(
    {
      error: "REGISTRATION_DISABLED",
      message: "Email and password registration is temporarily unavailable. Please sign in with Google to create an account.",
      path: new URL(c.req.url).pathname,
      timestamp: new Date().toISOString(),
    },
    403,
  );
});

authRoutes.post("/login", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = body?.email?.trim().toLowerCase() || "";
  const password = body?.password || "";
  if (!email || !password) {
    throw new ApiHttpError(400, "VALIDATION_ERROR", "Email and password are required.");
  }

  const res = await dbQuery<UserRow>(
    c.env,
    "SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1",
    [email],
  );
  const user = res.rows[0];
  if (!user || !user.password_hash) {
    throw new ApiHttpError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }
  if (!user.is_active) {
    throw new ApiHttpError(403, "ACCOUNT_INACTIVE", "User account is inactive.");
  }
  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    throw new ApiHttpError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const exp = Number(c.env.JWT_EXPIRATION_SECONDS || "86400");
  const token = await signJwt(user.email, c.env.JWT_SECRET, exp);
  return c.json({
    id: user.id,
    token,
    type: "Bearer",
    email: user.email,
    fullName: user.full_name,
  });
});

authRoutes.get("/oauth/config", (c) => {
  const clientId = c.env.GOOGLE_CLIENT_ID?.trim() || "";
  const configured = Boolean(clientId);
  return c.json({
    google: {
      enabled: configured,
      configured,
      clientId,
      message: configured ? "Google Sign-In ready" : "Google Sign-In is not configured.",
    },
  });
});

function isAllowedRedirectUri(uri: string, allowedCsv?: string): boolean {
  const allowed = (allowedCsv || "http://localhost:5173/login,http://localhost/login,http://localhost:5173/register,http://localhost/register")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.includes(uri.trim());
}

authRoutes.post("/google", async (c) => {
  const clientId = c.env.GOOGLE_CLIENT_ID?.trim() || "";
  if (!clientId) {
    throw new ApiHttpError(503, "GOOGLE_AUTH_UNAVAILABLE", "Google Sign-In is not configured.");
  }
  const body = (await c.req.json().catch(() => null)) as {
    idToken?: string;
    code?: string;
    codeVerifier?: string;
    redirectUri?: string;
  } | null;

  let rawIdToken = body?.idToken?.trim() || "";
  if (!rawIdToken && body?.code) {
    const redirectUri = body.redirectUri?.trim() || "";
    if (!redirectUri || !isAllowedRedirectUri(redirectUri, c.env.GOOGLE_ALLOWED_REDIRECT_URIS)) {
      throw new ApiHttpError(400, "INVALID_REDIRECT_URI", "Disallowed or missing Google OAuth redirect URI.");
    }
    rawIdToken = await exchangeGoogleCode(
      body.code.trim(),
      redirectUri,
      body.codeVerifier,
      clientId,
      c.env.GOOGLE_CLIENT_SECRET,
    );
  }
  if (!rawIdToken) {
    throw new ApiHttpError(400, "VALIDATION_ERROR", "Missing Google authorization code or ID token.");
  }

  const identity = await verifyGoogleIdToken(rawIdToken, clientId);
  const { user, newUser } = await withDb(c.env, async (client) => {
    const bySub = await client.query<UserRow>("SELECT * FROM users WHERE google_sub = $1 LIMIT 1", [identity.sub]);
    let existing = bySub.rows[0];
    let created = false;

    if (!existing) {
      const byEmail = await client.query<UserRow>("SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1", [identity.email]);
      existing = byEmail.rows[0];
      if (existing) {
        if (!existing.is_active) {
          throw new ApiHttpError(403, "ACCOUNT_INACTIVE", "User account is inactive.");
        }
        const updated = await client.query<UserRow>(
          `UPDATE users
           SET google_sub = $1, email_verified = TRUE, auth_provider = CASE WHEN password_hash IS NULL THEN 'GOOGLE' ELSE auth_provider END, updated_at = NOW()
           WHERE id = $2 RETURNING *`,
          [identity.sub, existing.id],
        );
        existing = updated.rows[0]!;
      } else {
        const inserted = await client.query<UserRow>(
          `INSERT INTO users (email, password_hash, full_name, role, is_active, auth_provider, google_sub, email_verified)
           VALUES ($1, NULL, $2, 'USER', TRUE, 'GOOGLE', $3, TRUE) RETURNING *`,
          [identity.email, identity.fullName, identity.sub],
        );
        existing = inserted.rows[0]!;
        created = true;
        await client.query(
          "INSERT INTO profiles (user_id, skills, preferences) VALUES ($1, '[]', '{}') ON CONFLICT (user_id) DO NOTHING",
          [existing.id],
        );
      }
    } else if (!existing.is_active) {
      throw new ApiHttpError(403, "ACCOUNT_INACTIVE", "User account is inactive.");
    }

    return { user: existing, newUser: created };
  });

  const exp = Number(c.env.JWT_EXPIRATION_SECONDS || "86400");
  const token = await signJwt(user.email, c.env.JWT_SECRET, exp);
  return c.json({
    id: user.id,
    token,
    type: "Bearer",
    email: user.email,
    fullName: user.full_name,
    newUser,
  });
});

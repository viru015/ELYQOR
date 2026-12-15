import bcrypt from "bcryptjs";
import { ApiHttpError } from "../types.ts";

const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

interface JwkCache {
  keys: JsonWebKey[];
  expiresAt: number;
}

let jwksCache: JwkCache | null = null;

function b64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64UrlDecode(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function decodeSecretKeyBytes(secret: string): Uint8Array {
  const trimmed = secret.trim();
  try {
    const raw = atob(trimmed);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      bytes[i] = raw.charCodeAt(i);
    }
    if (bytes.length >= 32) return bytes;
  } catch {
    // Fall back to UTF-8 bytes if secret is not base64
  }
  return new TextEncoder().encode(trimmed);
}

export async function signJwt(
  email: string,
  secret: string,
  expirationSeconds = 86400,
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = b64UrlEncode(new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = b64UrlEncode(
    new TextEncoder().encode(
      JSON.stringify({
        sub: email,
        iat: nowSec,
        exp: nowSec + expirationSeconds,
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "raw",
    decodeSecretKeyBytes(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${b64UrlEncode(new Uint8Array(sig))}`;
}

export async function verifyJwt(token: string, secret: string): Promise<{ sub: string; exp: number }> {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    throw new ApiHttpError(401, "INVALID_TOKEN", "Invalid or expired token.");
  }
  const [headerB64, payloadB64, sigB64] = parts as [string, string, string];
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await crypto.subtle.importKey(
    "raw",
    decodeSecretKeyBytes(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    b64UrlDecode(sigB64),
    new TextEncoder().encode(signingInput),
  );
  if (!valid) {
    throw new ApiHttpError(401, "INVALID_TOKEN", "Invalid or expired token.");
  }
  const payload = JSON.parse(new TextDecoder().decode(b64UrlDecode(payloadB64))) as {
    sub?: string;
    exp?: number;
  };
  if (!payload.sub || typeof payload.exp !== "number") {
    throw new ApiHttpError(401, "INVALID_TOKEN", "Invalid or expired token.");
  }
  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    throw new ApiHttpError(401, "INVALID_TOKEN", "Invalid or expired token.");
  }
  return { sub: payload.sub, exp: payload.exp };
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function timingSafeEqualText(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i]! ^ bBytes[i]!;
  }
  return diff === 0;
}

async function getGoogleJwks(forceRefresh = false): Promise<JsonWebKey[]> {
  if (!forceRefresh && jwksCache && jwksCache.expiresAt > Date.now()) {
    return jwksCache.keys;
  }
  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) {
    throw new ApiHttpError(503, "GOOGLE_AUTH_UNAVAILABLE", "Unable to fetch Google OAuth certificates.");
  }
  const data = (await res.json()) as { keys?: JsonWebKey[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  jwksCache = { keys, expiresAt: Date.now() + 5 * 60 * 1000 };
  return keys;
}

export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
}

export async function exchangeGoogleCode(
  code: string,
  redirectUri: string,
  codeVerifier: string | undefined,
  clientId: string,
  clientSecret?: string,
): Promise<string> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    client_id: clientId,
    redirect_uri: redirectUri,
  });
  if (clientSecret && clientSecret.trim()) {
    body.set("client_secret", clientSecret.trim());
  }
  if (codeVerifier && codeVerifier.trim()) {
    body.set("code_verifier", codeVerifier.trim());
  }
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const payload = (await res.json().catch(() => ({}))) as { id_token?: string; error_description?: string; error?: string };
  if (!res.ok || !payload.id_token) {
    throw new ApiHttpError(
      401,
      "GOOGLE_AUTH_FAILED",
      payload.error_description || payload.error || "Google authorization code exchange failed.",
    );
  }
  return payload.id_token;
}

export async function verifyGoogleIdToken(idToken: string, expectedClientId: string): Promise<GoogleIdentity> {
  const parts = idToken.trim().split(".");
  if (parts.length !== 3) {
    throw new ApiHttpError(401, "INVALID_GOOGLE_TOKEN", "Invalid Google ID token.");
  }
  const [headerB64, payloadB64, sigB64] = parts as [string, string, string];
  const header = JSON.parse(new TextDecoder().decode(b64UrlDecode(headerB64))) as { kid?: string; alg?: string };
  if (header.alg !== "RS256" || !header.kid) {
    throw new ApiHttpError(401, "INVALID_GOOGLE_TOKEN", "Unsupported Google ID token algorithm.");
  }

  let keys = await getGoogleJwks(false);
  let jwk = keys.find((k) => (k as { kid?: string }).kid === header.kid);
  if (!jwk) {
    keys = await getGoogleJwks(true);
    jwk = keys.find((k) => (k as { kid?: string }).kid === header.kid);
  }
  if (!jwk) {
    throw new ApiHttpError(401, "INVALID_GOOGLE_TOKEN", "Google signing key not found.");
  }

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    b64UrlDecode(sigB64),
    new TextEncoder().encode(`${headerB64}.${payloadB64}`),
  );
  if (!valid) {
    throw new ApiHttpError(401, "INVALID_GOOGLE_TOKEN", "Google ID token signature verification failed.");
  }

  const claims = JSON.parse(new TextDecoder().decode(b64UrlDecode(payloadB64))) as {
    iss?: string;
    aud?: string;
    exp?: number;
    sub?: string;
    email?: string;
    email_verified?: boolean | string;
    name?: string;
  };
  if (!claims.iss || !GOOGLE_ISSUERS.has(claims.iss)) {
    throw new ApiHttpError(401, "INVALID_GOOGLE_TOKEN", "Invalid Google token issuer.");
  }
  if (claims.aud !== expectedClientId) {
    throw new ApiHttpError(401, "INVALID_GOOGLE_TOKEN", "Google token audience mismatch.");
  }
  if (!claims.exp || claims.exp <= Math.floor(Date.now() / 1000)) {
    throw new ApiHttpError(401, "INVALID_GOOGLE_TOKEN", "Google token has expired.");
  }
  const emailVerified = claims.email_verified === true || claims.email_verified === "true";
  if (!claims.sub || !claims.email || !emailVerified) {
    throw new ApiHttpError(401, "INVALID_GOOGLE_TOKEN", "Google account email must be verified.");
  }

  return {
    sub: claims.sub,
    email: claims.email.trim().toLowerCase(),
    emailVerified: true,
    fullName: (claims.name || claims.email.split("@")[0] || "Elyqor User").trim(),
  };
}

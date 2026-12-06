const OAUTH_STATE_KEY = "mockmate_google_oauth_state";

type StoredOAuthState = {
  state: string;
  codeVerifier: string;
  redirectUri: string;
  from?: string;
};

export type OAuthCallbackResult =
  | { status: "none" }
  | { status: "cancelled"; message: string }
  | { status: "error"; message: string }
  | { status: "code"; code: string; codeVerifier: string; redirectUri: string; from?: string };

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomBase64Url(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function computeCodeChallenge(verifier: string): Promise<string> {
  const subtle = typeof crypto !== "undefined" ? crypto.subtle : undefined;
  if (!subtle) {
    return verifier;
  }
  const digest = await subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return toBase64Url(new Uint8Array(digest));
}

export async function buildGoogleAuthorizeUrl({
  clientId,
  redirectUri,
  from,
}: {
  clientId: string;
  redirectUri: string;
  from?: string;
}): Promise<string> {
  const state = randomBase64Url(24);
  const codeVerifier = randomBase64Url(48);
  const usesS256 = typeof crypto !== "undefined" && Boolean(crypto.subtle);
  const codeChallenge = await computeCodeChallenge(codeVerifier);

  const payload: StoredOAuthState = { state, codeVerifier, redirectUri, from };
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.setItem(OAUTH_STATE_KEY, JSON.stringify(payload));
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: usesS256 ? "S256" : "plain",
    prompt: "select_account",
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function readAndConsumeOAuthCallback(search: string): OAuthCallbackResult {
  const params = new URLSearchParams(search);
  const oauthError = params.get("error");
  const code = params.get("code");
  const returnedState = params.get("state");

  if (!oauthError && !code) {
    return { status: "none" };
  }

  const rawStored = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(OAUTH_STATE_KEY) : null;
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.removeItem(OAUTH_STATE_KEY);
  }

  if (oauthError) {
    if (oauthError === "access_denied" || oauthError === "popup_closed_by_user") {
      return { status: "cancelled", message: "Google sign-in was canceled. You can retry or use email and password." };
    }
    return { status: "error", message: "Google authentication could not be completed. Please try again." };
  }

  if (!code || !rawStored) {
    return { status: "error", message: "Google sign-in session expired. Please try again." };
  }

  try {
    const parsed = JSON.parse(rawStored) as StoredOAuthState;
    if (!parsed.state || parsed.state !== returnedState) {
      return { status: "error", message: "Google sign-in verification failed (state mismatch). Please try again." };
    }
    return {
      status: "code",
      code,
      codeVerifier: parsed.codeVerifier,
      redirectUri: parsed.redirectUri,
      from: parsed.from,
    };
  } catch {
    return { status: "error", message: "Invalid Google sign-in session state. Please try again." };
  }
}

export const googleRedirectAdapter = {
  navigate(url: string) {
    window.location.assign(url);
  },
};

/**
 * Maps internal voice engine identifiers and status/error strings into
 * neutral, product-facing language without exposing model, vendor, or stack details.
 */

const INTERNAL_TECH_PATTERN =
  /(gemini|nvidia|nemotron|openai|anthropic|claude|gpt[- ]?[0-9a-z.]*|llama|ollama|whisper|piper|self[- ]?hosted|free[- ]?tier|zero[- ]?cost|local stack|fallback|gemini_api_key|openai_api_key|ai_internal_key|ai_service_url|spring boot|fastapi|uvicorn|postgresql|flyway|websocket)/i;

const ENGINE_DISPLAY_NAMES: Record<string, string> = {
  "gemini-live": "Live Voice Interview",
  "self-hosted": "AI Voice Interviewer",
};

/**
 * Returns a product-facing label for an internal voice provider identifier.
 */
export function getVoiceEngineLabel(providerId?: string | null): string {
  const key = (providerId ?? "").trim().toLowerCase();
  if (key && key in ENGINE_DISPLAY_NAMES) {
    return ENGINE_DISPLAY_NAMES[key]!;
  }
  return "AI Voice Interviewer";
}

/**
 * Scrubs internal provider, model, and infrastructure terms from user-facing messages
 * while preserving actionable candidate guidance.
 */
export function scrubInternalTechTerms(raw: string): string {
  let text = raw.trim();
  if (!text) return "";

  if (
    /(^|\s)(java\.|org\.springframework\.|org\.hibernate\.|PSQLException|SQL \[|PreparedStatementCallback|Flyway)/i.test(
      text,
    )
  ) {
    return "An unexpected server error occurred. Please try again.";
  }

  text = text
    .replace(/\b[A-Z0-9_]*_(?:GEMINI|OPENAI|ANTHROPIC|NVIDIA|NEMOTRON|API_KEY|SERVICE_URL|INTERNAL_KEY)[A-Z0-9_]*\b/g, "service configuration")
    .replace(/\b(?:GEMINI|OPENAI|ANTHROPIC|NVIDIA|NEMOTRON|AI)_[A-Z0-9_]+\b/g, "service configuration")
    .replace(/\bgemini-[a-z0-9.-]+/gi, "AI engine")
    .replace(/\bGemini\s+Live(?:\s+API)?(?:\s*\([^)]*\))?/gi, "AI Voice Interviewer")
    .replace(/\bGemini\b/gi, "AI engine")
    .replace(/\bNVIDIA\s+Nemotron\b/gi, "AI evaluation engine")
    .replace(/\b(NVIDIA|Nemotron)\b/gi, "AI engine")
    .replace(/\b(Self-Hosted Local Voice Stack|Self-Hosted Voice|self[- ]hosted)\b(?:\s*\([^)]*\))?/gi, "AI Voice Interviewer")
    .replace(/\b(OpenAI|Anthropic|Claude|GPT-[0-9a-z.-]+|Faster-Whisper|Whisper|Piper|Ollama)\b/gi, "AI engine")
    .replace(/\b(?:FastAPI|Spring Boot|PostgreSQL)\b/gi, "platform service")
    .replace(/\b(?:free[- ]?tier|zero[- ]?cost)\s+(quota|limit)\b/gi, "usage $1")
    .replace(/\b(?:free[- ]?tier|zero[- ]?cost)\s+(?:model|provider)\b/gi, "AI service")
    .replace(/\(?\b(?:free[- ]?tier|zero[- ]?cost)\b\)?/gi, "")
    .replace(/\bWebSockets?\b/gi, "live connection")
    .replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();

  return text || "Please try again or switch to Text Mode.";
}

/**
 * Formats backend provider readiness text cleanly without leaking internal model names or keys.
 */
export function sanitizeVoiceStatusReason(
  raw?: string | null,
  options?: { available?: boolean; quotaExceeded?: boolean },
): string {
  if (options?.quotaExceeded) {
    return "Service usage limit reached. Please try again later or switch to Text Mode.";
  }
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) {
    return options?.available
      ? "Service ready for real-time voice interviews."
      : "Voice service is currently unavailable.";
  }
  if (INTERNAL_TECH_PATTERN.test(trimmed)) {
    if (options?.available === true) {
      return "Service ready for real-time voice interviews.";
    }
    if (options?.available === false) {
      return "Voice service is currently unavailable.";
    }
  }
  return scrubInternalTechTerms(trimmed);
}

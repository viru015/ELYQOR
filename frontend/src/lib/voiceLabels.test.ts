import { describe, expect, it } from "vitest";
import {
  getVoiceEngineLabel,
  sanitizeVoiceStatusReason,
  scrubInternalTechTerms,
} from "@/lib/voiceLabels";

describe("voiceLabels", () => {
  it("maps internal voice provider IDs to neutral product labels", () => {
    expect(getVoiceEngineLabel("gemini-live")).toBe("Live Voice Interview");
    expect(getVoiceEngineLabel("self-hosted")).toBe("AI Voice Interviewer");
    expect(getVoiceEngineLabel("unknown-provider")).toBe("AI Voice Interviewer");
    expect(getVoiceEngineLabel(undefined)).toBe("AI Voice Interviewer");
  });

  it("scrubs internal vendor, model, and infrastructure terms while keeping actionable guidance", () => {
    const cleaned = scrubInternalTechTerms(
      "Gemini Live API (Free Tier) failed for gemini-2.5-flash-native-audio-preview-12-2025: GEMINI_API_KEY quota reached.",
    );
    expect(cleaned).not.toMatch(/gemini|free[- ]?tier|GEMINI_API_KEY|gemini-2\.5/i);
    expect(cleaned).toContain("AI Voice Interviewer");

    const nemotron = scrubInternalTechTerms("Evaluated with NVIDIA Nemotron on FastAPI.");
    expect(nemotron).not.toMatch(/nvidia|nemotron/i);
    expect(nemotron).toContain("AI evaluation engine");

    expect(scrubInternalTechTerms("Invalid email or password")).toBe("Invalid email or password");
  });

  it("sanitizes backend provider readiness strings without leaking secrets or model names", () => {
    expect(
      sanitizeVoiceStatusReason("Configured (GEMINI_API_KEY present, model=gemini-2.5-flash).", {
        available: true,
      }),
    ).toBe("Service ready for real-time voice interviews.");

    expect(
      sanitizeVoiceStatusReason("GEMINI_API_KEY is missing.", { available: false }),
    ).toBe("Voice service is currently unavailable.");

    expect(
      sanitizeVoiceStatusReason("Free-tier quota reached", { quotaExceeded: true }),
    ).toBe("Service usage limit reached. Please try again later or switch to Text Mode.");
  });
});

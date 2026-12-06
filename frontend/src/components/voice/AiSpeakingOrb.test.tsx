import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { AiSpeakingOrb } from "@/components/voice/AiSpeakingOrb";

describe("AiSpeakingOrb", () => {
  it("renders idle, listening, thinking, and speaking states synchronized with voice props", () => {
    const { rerender } = render(
      <AiSpeakingOrb turnState="idle" connectionState="idle" aiAudioLevel={0} />,
    );
    expect(screen.getByRole("img", { name: /AI Interviewer orb state: Ready/i })).toHaveAttribute(
      "data-orb-state",
      "idle",
    );

    rerender(<AiSpeakingOrb turnState="listening" connectionState="connected" aiAudioLevel={0} micAudioLevel={0.4} />);
    expect(screen.getByRole("img", { name: /Listening/i })).toHaveAttribute("data-orb-state", "listening");

    rerender(<AiSpeakingOrb turnState="thinking" connectionState="connected" aiAudioLevel={0} />);
    expect(screen.getByRole("img", { name: /Thinking/i })).toHaveAttribute("data-orb-state", "thinking");

    rerender(<AiSpeakingOrb turnState="ai_speaking" connectionState="connected" aiAudioLevel={0.82} />);
    const speakingOrb = screen.getByRole("img", { name: /Speaking/i });
    expect(speakingOrb).toHaveAttribute("data-orb-state", "speaking");
    expect(speakingOrb).toHaveAttribute("data-audio-level", "0.82");
  });
});

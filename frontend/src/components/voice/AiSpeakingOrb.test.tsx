import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import { AiSpeakingOrb } from "@/components/voice/AiSpeakingOrb";

describe("AiSpeakingOrb", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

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

  it("continuously animates radial waveform bars and scale across frames in speaking state using live levels without React re-renders", () => {
    let rafCallback: FrameRequestCallback | null = null;
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallback = cb;
      return 1;
    });

    let liveAi = 0.25;
    const getLiveAudioLevels = vi.fn(() => ({ ai: liveAi, mic: 0 }));

    const { container, unmount } = render(
      <AiSpeakingOrb
        turnState="ai_speaking"
        connectionState="connected"
        aiAudioLevel={0}
        getLiveAudioLevels={getLiveAudioLevels}
      />,
    );

    const lines = container.querySelectorAll("svg line");
    expect(lines.length).toBe(24);

    // Frame 1 at lower live level
    act(() => {
      rafCallback?.(100);
    });
    const y2Frame1 = Array.from(lines).map((l) => l.getAttribute("y2"));

    // Frame 2 with higher live AI audio level (no React re-render triggered)
    liveAi = 0.9;
    act(() => {
      rafCallback?.(260);
    });
    const y2Frame2 = Array.from(lines).map((l) => l.getAttribute("y2"));

    expect(y2Frame2).not.toEqual(y2Frame1);
    expect(getLiveAudioLevels).toHaveBeenCalled();

    unmount();
    expect(cancelSpy).toHaveBeenCalled();
  });

  it("respects prefers-reduced-motion by skipping continuous rAF animation loops", () => {
    const rafSpy = vi.spyOn(window, "requestAnimationFrame");
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    render(<AiSpeakingOrb turnState="ai_speaking" connectionState="connected" aiAudioLevel={0.5} />);
    expect(rafSpy).not.toHaveBeenCalled();
  });
});

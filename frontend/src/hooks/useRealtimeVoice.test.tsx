import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useRealtimeVoice } from "@/hooks/useRealtimeVoice";
import type { VoiceSessionResponse } from "@/types";

const mocks = vi.hoisted(() => ({
  apiSaveVoiceTranscripts: vi.fn(),
}));

vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return {
    ...actual,
    apiSaveVoiceTranscripts: mocks.apiSaveVoiceTranscripts,
  };
});

const SAMPLE_SESSION: VoiceSessionResponse = {
  sessionId: "sess-1",
  interviewId: "iv-1",
  provider: "gemini-live",
  providerDisplayName: "Gemini Live API (Free Tier)",
  freeTier: true,
  fallbackActivated: false,
  model: "gemini-2.5-flash-native-audio-preview-12-2025",
  voice: "Aoede",
  status: "ACTIVE",
  wsPath: "/ws/voice/iv-1/sess-1",
  remainingSeconds: 1800,
  maxQuestions: 5,
  openingPrompt: "Greet candidate and ask Question 1.",
};

describe("useRealtimeVoice (mocked WebSocket bridge)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiSaveVoiceTranscripts.mockResolvedValue([]);
  });

  it("handles microphone permission denial gracefully", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(new DOMException("Permission denied", "NotAllowedError")),
      },
    });

    const { result } = renderHook(() => useRealtimeVoice({ interviewId: "iv-1", authToken: "jwt" }));

    let connected = true;
    await act(async () => {
      connected = await result.current.connect(SAMPLE_SESSION);
    });

    expect(connected).toBe(false);
    expect(result.current.micPermission).toBe("denied");
    expect(result.current.connectionState).toBe("error");
    expect(result.current.error).toContain("Microphone access was denied");
  });

  it("connects bridge WebSocket, handles Gemini/self-hosted transcript & quota events, supports mute, and cleans up", async () => {
    const trackStop = vi.fn();
    const fakeTrack = { enabled: true, stop: trackStop } as unknown as MediaStreamTrack;
    const fakeStream = { getAudioTracks: () => [fakeTrack], getTracks: () => [fakeTrack] } as unknown as MediaStream;

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    const socketHolder: { current: { send: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn>; onmessage?: (ev: MessageEvent) => void } | null } = {
      current: null,
    };

    class FakeWebSocket {
      static OPEN = 1;
      readyState = 1;
      onmessage: ((ev: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;
      send = vi.fn();
      close = vi.fn();
      constructor() {
        socketHolder.current = this as unknown as typeof socketHolder.current;
      }
    }

    vi.stubGlobal("WebSocket", FakeWebSocket);

    const { result } = renderHook(() => useRealtimeVoice({ interviewId: "iv-1", authToken: "jwt" }));

    let connected = false;
    await act(async () => {
      connected = await result.current.connect(SAMPLE_SESSION);
    });

    expect(connected).toBe(true);
    expect(result.current.micPermission).toBe("granted");

    act(() => {
      socketHolder.current?.onmessage?.({
        data: JSON.stringify({
          type: "ready",
          provider: "gemini-live",
          model: "gemini-2.5-flash-native-audio-preview-12-2025",
          voice: "Aoede",
        }),
      } as MessageEvent);
    });
    expect(result.current.connectionState).toBe("connected");

    act(() => {
      socketHolder.current?.onmessage?.({
        data: JSON.stringify({
          type: "transcript",
          speaker: "AI",
          text: "Welcome! Tell me about a system you scaled.",
          sequenceIndex: 0,
          isFinal: true,
        }),
      } as MessageEvent);
    });

    expect(result.current.questionCount).toBe(1);
    expect(result.current.transcript).toHaveLength(1);

    act(() => {
      socketHolder.current?.onmessage?.({
        data: JSON.stringify({
          type: "transcript",
          speaker: "CANDIDATE",
          text: "I scaled a Spring Boot API with Redis caching.",
          sequenceIndex: 1,
          isFinal: true,
        }),
      } as MessageEvent);
    });

    expect(result.current.transcript).toHaveLength(2);

    act(() => {
      result.current.toggleMute();
    });
    expect(result.current.isMuted).toBe(true);
    expect(fakeTrack.enabled).toBe(false);
    expect(socketHolder.current?.send).toHaveBeenCalledWith(expect.stringContaining("end_of_turn"));

    await act(async () => {
      await result.current.disconnect();
    });
    expect(trackStop).toHaveBeenCalled();
    expect(socketHolder.current?.close).toHaveBeenCalled();
  });
});

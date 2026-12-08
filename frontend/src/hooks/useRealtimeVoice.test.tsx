import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useRealtimeVoice, buildVoiceWebSocketUrl } from "@/hooks/useRealtimeVoice";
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

type FakeSocketInstance = {
  url: string;
  readyState: number;
  onmessage: ((ev: MessageEvent) => void) | null;
  onerror: (() => void) | null;
  onclose: ((ev: CloseEvent) => void) | null;
  send: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
};

describe("useRealtimeVoice startup lifecycle & WebSocket bridge", () => {
  let sockets: FakeSocketInstance[];

  beforeEach(() => {
    vi.clearAllMocks();
    sockets = [];
    mocks.apiSaveVoiceTranscripts.mockResolvedValue([]);

    class FakeWebSocket {
      static OPEN = 1;
      url: string;
      readyState = 1;
      onmessage: ((ev: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: ((ev: CloseEvent) => void) | null = null;
      send = vi.fn();
      close = vi.fn(() => {
        this.readyState = 3;
      });
      constructor(url: string) {
        this.url = url;
        sockets.push(this);
      }
    }
    vi.stubGlobal("WebSocket", FakeWebSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("defers microphone capture until WebSocket ready arrives, and handles mic denial cleanly", async () => {
    const getUserMedia = vi.fn().mockRejectedValue(new DOMException("Permission denied", "NotAllowedError"));
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    const { result } = renderHook(() => useRealtimeVoice({ interviewId: "iv-1", authToken: "jwt" }));

    let initiated = false;
    await act(async () => {
      initiated = await result.current.connect(SAMPLE_SESSION);
    });

    expect(initiated).toBe(true);
    expect(result.current.connectionState).toBe("connecting");
    // Microphone must NOT be captured before server sends 'ready' (Gemini setupComplete)
    expect(getUserMedia).not.toHaveBeenCalled();

    await act(async () => {
      sockets[0]!.onmessage?.({
        data: JSON.stringify({
          type: "ready",
          provider: "gemini-live",
          model: "gemini-2.5-flash-native-audio-preview-12-2025",
          voice: "Aoede",
        }),
      } as MessageEvent);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(result.current.micPermission).toBe("denied");
    expect(result.current.connectionState).toBe("error");
    expect(result.current.error).toContain("Microphone access was denied");
    expect(sockets[0]!.close).toHaveBeenCalled();
  });

  it("fails fast on WebSocket errors, auth failures, premature close, and setup timeouts", async () => {
    vi.useFakeTimers();
    const getUserMedia = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    // 1. Setup timeout before ready
    const { result } = renderHook(() =>
      useRealtimeVoice({ interviewId: "iv-1", authToken: "jwt", connectTimeoutMs: 100 }),
    );
    await act(async () => {
      await result.current.connect(SAMPLE_SESSION);
    });
    expect(result.current.connectionState).toBe("connecting");

    act(() => {
      vi.advanceTimersByTime(110);
    });
    expect(result.current.connectionState).toBe("error");
    expect(result.current.error).toContain("Timed out waiting for live voice session initialization");
    expect(getUserMedia).not.toHaveBeenCalled();

    // 2. Backend error frame (e.g. AUTH_FAILED or GEMINI_SETUP_FAILED)
    await act(async () => {
      await result.current.connect(SAMPLE_SESSION, true);
    });
    expect(result.current.connectionState).toBe("reconnecting");

    act(() => {
      sockets[1]!.onmessage?.({
        data: JSON.stringify({
          type: "error",
          code: "AUTH_FAILED",
          message: "Authentication token is invalid or expired.",
          quotaExceeded: false,
        }),
      } as MessageEvent);
    });
    expect(result.current.connectionState).toBe("error");
    expect(result.current.error).toContain("Authentication token is invalid or expired.");
    expect(sockets[1]!.close).toHaveBeenCalled();

    // 3. Premature WebSocket close before ready
    await act(async () => {
      await result.current.connect(SAMPLE_SESSION, true);
    });
    act(() => {
      sockets[2]!.onclose?.({ code: 1008, reason: "Policy violation" } as CloseEvent);
    });
    expect(result.current.connectionState).toBe("error");
    expect(result.current.error).toContain("closed before initialization completed");

    // 4. WebSocket network error
    await act(async () => {
      await result.current.connect(SAMPLE_SESSION, true);
    });
    act(() => {
      sockets[3]!.onerror?.();
    });
    expect(result.current.connectionState).toBe("error");
    expect(result.current.error).toContain("Live voice connection failed");
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("completes startup after ready, processes transcripts/mute, deduplicates connects, and cleans up", async () => {
    const trackStop = vi.fn();
    const fakeTrack = { enabled: true, stop: trackStop } as unknown as MediaStreamTrack;
    const fakeStream = { getAudioTracks: () => [fakeTrack], getTracks: () => [fakeTrack] } as unknown as MediaStream;

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    const { result } = renderHook(() => useRealtimeVoice({ interviewId: "iv-1", authToken: "jwt" }));

    await act(async () => {
      await result.current.connect(SAMPLE_SESSION);
    });
    expect(sockets[0]!.url).toContain("/ws/voice/iv-1/sess-1?token=jwt");

    await act(async () => {
      sockets[0]!.onmessage?.({
        data: JSON.stringify({
          type: "ready",
          provider: "gemini-live",
          model: "gemini-2.5-flash-native-audio-preview-12-2025",
          voice: "Aoede",
        }),
      } as MessageEvent);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.connectionState).toBe("connected");
    expect(result.current.micPermission).toBe("granted");

    act(() => {
      sockets[0]!.onmessage?.({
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
      sockets[0]!.onmessage?.({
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
    expect(sockets[0]!.send).toHaveBeenCalledWith(expect.stringContaining("end_of_turn"));

    // Reconnect should clean up previous socket & stream before opening socket 1
    await act(async () => {
      await result.current.connect(SAMPLE_SESSION, true);
    });
    expect(sockets[0]!.close).toHaveBeenCalled();
    expect(trackStop).toHaveBeenCalled();
    expect(result.current.connectionState).toBe("reconnecting");

    await act(async () => {
      sockets[1]!.onmessage?.({
        data: JSON.stringify({ type: "ready", provider: "gemini-live" }),
      } as MessageEvent);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.connectionState).toBe("connected");

    // Simulate ws.close() throwing during cleanup: disconnect() must still resolve cleanly with transcripts
    sockets[1]!.close.mockImplementation(() => {
      throw new Error("socket close failed");
    });

    let returnedEntries: unknown[] = [];
    await act(async () => {
      returnedEntries = await result.current.disconnect();
    });

    expect(returnedEntries).toHaveLength(2);
    expect((returnedEntries[0] as { final?: boolean }).final).toBe(true);
    expect(result.current.connectionState).toBe("disconnected");
  });

  it("keeps turnState in ai_speaking until queued audio playback ends even when turn_complete arrives early", async () => {
    const fakeTrack = { enabled: true, stop: vi.fn() } as unknown as MediaStreamTrack;
    const fakeStream = { getAudioTracks: () => [fakeTrack], getTracks: () => [fakeTrack] } as unknown as MediaStream;
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) },
    });

    const sources: Array<{ onended: (() => void) | null; stop: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; connect: ReturnType<typeof vi.fn>; buffer: unknown }> = [];
    class FakeAudioContext {
      state = "running";
      sampleRate = 48000;
      currentTime = 0;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      close = vi.fn().mockResolvedValue(undefined);
      createAnalyser = vi.fn(() => ({
        fftSize: 256,
        frequencyBinCount: 128,
        connect: vi.fn(),
        getByteTimeDomainData: vi.fn((arr: Uint8Array) => arr.fill(128)),
      }));
      createMediaStreamSource = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() }));
      createScriptProcessor = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn(), onaudioprocess: null }));
      createGain = vi.fn(() => ({ gain: { value: 1 }, connect: vi.fn() }));
      createBuffer = vi.fn((_ch: number, len: number) => ({
        duration: len / 24000,
        getChannelData: () => new Float32Array(len),
      }));
      createBufferSource = vi.fn(() => {
        const src = { onended: null as (() => void) | null, stop: vi.fn(), start: vi.fn(), connect: vi.fn(), buffer: null };
        sources.push(src);
        return src;
      });
    }
    vi.stubGlobal("AudioContext", FakeAudioContext);

    const { result } = renderHook(() => useRealtimeVoice({ interviewId: "iv-1", authToken: "jwt" }));
    await act(async () => {
      await result.current.connect(SAMPLE_SESSION);
    });
    await act(async () => {
      sockets[0]!.onmessage?.({ data: JSON.stringify({ type: "ready", provider: "gemini-live" }) } as MessageEvent);
      await Promise.resolve();
      await Promise.resolve();
    });

    // Two 16-bit PCM samples ("AAAA") trigger queued Web Audio playback
    act(() => {
      sockets[0]!.onmessage?.({
        data: JSON.stringify({ type: "ai_audio", sampleRate: 24000, data: "AAAAAA==" }),
      } as MessageEvent);
    });
    expect(result.current.turnState).toBe("ai_speaking");
    expect(sources).toHaveLength(1);

    // Server signals turn_complete before audio buffer finishes playing
    act(() => {
      sockets[0]!.onmessage?.({ data: JSON.stringify({ type: "turn_complete" }) } as MessageEvent);
    });
    expect(result.current.turnState).toBe("ai_speaking");

    // When Web Audio source ends, turnState immediately settles to listening
    act(() => {
      sources[0]!.onended?.();
    });
    expect(result.current.turnState).toBe("listening");
  });

  it("preserves gesture-unlocked AudioContext across connect, transmits only audio chunks (no video), and keeps ai_speaking active over echo candidate transcripts", async () => {
    const fakeTrack = { kind: "audio", enabled: true, stop: vi.fn() } as unknown as MediaStreamTrack;
    const fakeStream = {
      getAudioTracks: () => [fakeTrack],
      getVideoTracks: () => [],
      getTracks: () => [fakeTrack],
    } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(fakeStream);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    const closeCtx = vi.fn().mockResolvedValue(undefined);
    let createdCount = 0;
    const sources: Array<{ onended: (() => void) | null; stop: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; connect: ReturnType<typeof vi.fn>; buffer: unknown }> = [];
    class FakeAudioContext {
      state = "running";
      sampleRate = 48000;
      currentTime = 0;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      close = closeCtx;
      createAnalyser = vi.fn(() => ({
        fftSize: 1024,
        smoothingTimeConstant: 0.72,
        frequencyBinCount: 512,
        connect: vi.fn(),
        getByteTimeDomainData: vi.fn((arr: Uint8Array) => arr.fill(128)),
      }));
      createMediaStreamSource = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() }));
      createScriptProcessor = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn(), onaudioprocess: null }));
      createGain = vi.fn(() => ({ gain: { value: 0 }, connect: vi.fn() }));
      createBuffer = vi.fn((_ch: number, len: number) => ({
        duration: len / 24000,
        getChannelData: () => new Float32Array(len),
      }));
      createBufferSource = vi.fn(() => {
        const src = { onended: null as (() => void) | null, stop: vi.fn(), start: vi.fn(), connect: vi.fn(), buffer: null };
        sources.push(src);
        return src;
      });
      constructor() {
        createdCount += 1;
      }
    }
    vi.stubGlobal("AudioContext", FakeAudioContext);

    const { result } = renderHook(() => useRealtimeVoice({ interviewId: "iv-1", authToken: "jwt" }));

    // Simulate click handler preparing AudioContext synchronously before connect()
    act(() => {
      result.current.preparePlaybackAudio();
    });
    expect(createdCount).toBe(1);

    await act(async () => {
      await result.current.connect(SAMPLE_SESSION);
    });
    // Must reuse gesture-unlocked AudioContext rather than closing and creating a blocked one
    expect(createdCount).toBe(1);
    expect(closeCtx).not.toHaveBeenCalled();

    await act(async () => {
      sockets[0]!.onmessage?.({ data: JSON.stringify({ type: "ready", provider: "gemini-live" }) } as MessageEvent);
      await Promise.resolve();
      await Promise.resolve();
    });

    // Audio-only getUserMedia call: never requests camera/video
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    expect(getUserMedia.mock.calls[0]?.[0]).not.toHaveProperty("video");

    // Incoming AI audio transitions turnState -> ai_speaking; spurious non-final CANDIDATE transcript must not drop ai_speaking while audio is playing
    act(() => {
      sockets[0]!.onmessage?.({
        data: JSON.stringify({ type: "ai_audio", sampleRate: 24000, data: "AAAAAA==" }),
      } as MessageEvent);
    });
    expect(result.current.turnState).toBe("ai_speaking");

    act(() => {
      sockets[0]!.onmessage?.({
        data: JSON.stringify({
          type: "transcript",
          speaker: "CANDIDATE",
          text: "...",
          isFinal: false,
        }),
      } as MessageEvent);
    });
    expect(result.current.turnState).toBe("ai_speaking");

    await act(async () => {
      await result.current.disconnect();
    });
    expect(closeCtx).toHaveBeenCalledTimes(1);
  });
});

describe("buildVoiceWebSocketUrl production & local URL normalization", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses configured VITE_WS_BASE, normalizes protocols and trailing slashes, and preserves JWT query", () => {
    expect(
      buildVoiceWebSocketUrl("/ws/voice/iv-1/sess-1", "jwt token+1", "wss://elyqor.onrender.com/", ""),
    ).toBe("wss://elyqor.onrender.com/ws/voice/iv-1/sess-1?token=jwt%20token%2B1");

    expect(
      buildVoiceWebSocketUrl("ws/voice/iv-1/sess-1", "tok", "https://elyqor.onrender.com/ws/", ""),
    ).toBe("wss://elyqor.onrender.com/ws/voice/iv-1/sess-1?token=tok");

    expect(
      buildVoiceWebSocketUrl("/ws/voice/iv-1/sess-1?foo=bar", "tok", "http://localhost:8080/", ""),
    ).toBe("ws://localhost:8080/ws/voice/iv-1/sess-1?foo=bar&token=tok");
  });

  it("derives WebSocket host from VITE_API_BASE if VITE_WS_BASE is unset, and falls back to same-origin locally", () => {
    expect(
      buildVoiceWebSocketUrl("/ws/voice/iv-1/sess-1", "tok", "", "https://elyqor.onrender.com/api/"),
    ).toBe("wss://elyqor.onrender.com/ws/voice/iv-1/sess-1?token=tok");

    vi.stubEnv("VITE_WS_BASE", "");
    vi.stubEnv("VITE_API_BASE", "");
    const expectedProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    expect(buildVoiceWebSocketUrl("/ws/voice/iv-1/sess-1", "tok")).toBe(
      `${expectedProtocol}//${window.location.host}/ws/voice/iv-1/sess-1?token=tok`,
    );
  });
});

describe("buildVoiceWebSocketUrl production & local URL normalization", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses configured VITE_WS_BASE, normalizes protocols and trailing slashes, and preserves JWT query", () => {
    expect(
      buildVoiceWebSocketUrl("/ws/voice/iv-1/sess-1", "jwt token+1", "wss://elyqor.onrender.com/", ""),
    ).toBe("wss://elyqor.onrender.com/ws/voice/iv-1/sess-1?token=jwt%20token%2B1");

    expect(
      buildVoiceWebSocketUrl("ws/voice/iv-1/sess-1", "tok", "https://elyqor.onrender.com/ws/", ""),
    ).toBe("wss://elyqor.onrender.com/ws/voice/iv-1/sess-1?token=tok");

    expect(
      buildVoiceWebSocketUrl("/ws/voice/iv-1/sess-1?foo=bar", "tok", "http://localhost:8080/", ""),
    ).toBe("ws://localhost:8080/ws/voice/iv-1/sess-1?foo=bar&token=tok");
  });

  it("derives WebSocket host from VITE_API_BASE if VITE_WS_BASE is unset, and falls back to same-origin locally", () => {
    expect(
      buildVoiceWebSocketUrl("/ws/voice/iv-1/sess-1", "tok", "", "https://elyqor.onrender.com/api/"),
    ).toBe("wss://elyqor.onrender.com/ws/voice/iv-1/sess-1?token=tok");

    vi.stubEnv("VITE_WS_BASE", "");
    vi.stubEnv("VITE_API_BASE", "");
    const expectedProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    expect(buildVoiceWebSocketUrl("/ws/voice/iv-1/sess-1", "tok")).toBe(
      `${expectedProtocol}//${window.location.host}/ws/voice/iv-1/sess-1?token=tok`,
    );
  });
});

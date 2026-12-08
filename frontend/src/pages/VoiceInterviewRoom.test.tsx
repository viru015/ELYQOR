import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import VoiceInterviewRoom from "@/pages/VoiceInterviewRoom";
import type { MicPermissionState, VoiceConnectionState, VoiceTurnState } from "@/hooks/useRealtimeVoice";

const mocks = vi.hoisted(() => ({
  apiGetInterview: vi.fn(),
  apiGetVoiceConfig: vi.fn(),
  apiGetVoiceTranscript: vi.fn(),
  apiCreateVoiceSession: vi.fn(),
  apiCompleteVoiceSession: vi.fn(),
  connect: vi.fn(),
  cancelConnect: vi.fn(),
  disconnect: vi.fn(),
  toggleMute: vi.fn(),
  preparePlaybackAudio: vi.fn(),
  resumePlaybackAudio: vi.fn(),
  navigate: vi.fn(),
  hookState: {
    micPermission: "granted" as MicPermissionState,
    connectionState: "connected" as VoiceConnectionState,
    turnState: "ai_speaking" as VoiceTurnState,
    isMuted: false,
    aiAudioLevel: 0.6,
    micAudioLevel: 0.1,
    audioAutoplayBlocked: false,
    transcript: [
      {
        speaker: "AI" as const,
        transcriptText: "Welcome! Walk me through a distributed system you designed.",
        sequenceIndex: 0,
        final: true,
        spokenAt: "2026-12-06T08:00:00Z",
      },
    ],
    activeAiCaption: "",
    activeCandidateCaption: "",
    questionCount: 1,
    quotaExceeded: false,
    error: "",
  },
}));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
  };
});

vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return {
    ...actual,
    apiGetInterview: mocks.apiGetInterview,
    apiGetVoiceConfig: mocks.apiGetVoiceConfig,
    apiGetVoiceTranscript: mocks.apiGetVoiceTranscript,
    apiCreateVoiceSession: mocks.apiCreateVoiceSession,
    apiCompleteVoiceSession: mocks.apiCompleteVoiceSession,
  };
});

vi.mock("@/hooks/useRealtimeVoice", () => ({
  useRealtimeVoice: () => ({
    ...mocks.hookState,
    connect: mocks.connect,
    cancelConnect: mocks.cancelConnect,
    disconnect: mocks.disconnect.mockResolvedValue([]),
    toggleMute: mocks.toggleMute,
    preparePlaybackAudio: mocks.preparePlaybackAudio,
    resumePlaybackAudio: mocks.resumePlaybackAudio,
    flushPendingTranscripts: vi.fn(),
    getUnsavedAndAllTranscripts: () => mocks.hookState.transcript,
  }),
}));

function renderRoom() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/voice-interview/iv-voice-1"]}>
        <Routes>
          <Route path="/voice-interview/:id" element={<VoiceInterviewRoom />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe("VoiceInterviewRoom (mocked WebSocket bridge)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hookState = {
      micPermission: "granted",
      connectionState: "connected",
      turnState: "ai_speaking",
      isMuted: false,
      aiAudioLevel: 0.6,
      micAudioLevel: 0.1,
      audioAutoplayBlocked: false,
      transcript: [
        {
          speaker: "AI",
          transcriptText: "Welcome! Walk me through a distributed system you designed.",
          sequenceIndex: 0,
          final: true,
          spokenAt: "2026-12-06T08:00:00Z",
        },
      ],
      activeAiCaption: "",
      activeCandidateCaption: "",
      questionCount: 1,
      quotaExceeded: false,
      error: "",
    };
    mocks.apiGetInterview.mockResolvedValue({
      id: "iv-voice-1",
      jobRole: "Backend Engineer",
      experienceLevel: "Senior",
      difficulty: "Hard",
      durationMinutes: 30,
      maxQuestions: 5,
      status: "ACTIVE",
      interviewMode: "VOICE",
      createdAt: "2026-12-06T08:00:00Z",
    });
    mocks.apiGetVoiceConfig.mockResolvedValue({
      available: true,
      activeProvider: "gemini-live",
      providerDisplayName: "Gemini Live API (Free Tier)",
      freeTier: true,
      allowLocalFallback: false,
      model: "gemini-2.5-flash-native-audio-preview-12-2025",
      defaultVoice: "Aoede",
      supportedVoices: ["Aoede", "Puck"],
      textModeAvailable: true,
      message: "Gemini Live API ready",
      providers: {
        "gemini-live": {
          providerId: "gemini-live",
          displayName: "Gemini Live API (Free Tier)",
          freeTier: true,
          configured: true,
          available: true,
          model: "gemini-2.5-flash-native-audio-preview-12-2025",
          defaultVoice: "Aoede",
          supportedVoices: ["Aoede", "Puck"],
          statusReason: "Ready",
          quotaExceeded: false,
        },
      },
    });
    mocks.apiGetVoiceTranscript.mockResolvedValue([]);
    mocks.apiCreateVoiceSession.mockResolvedValue({
      sessionId: "sess-1",
      interviewId: "iv-voice-1",
      provider: "gemini-live",
      providerDisplayName: "Gemini Live API (Free Tier)",
      freeTier: true,
      fallbackActivated: false,
      model: "gemini-2.5-flash-native-audio-preview-12-2025",
      voice: "Aoede",
      status: "ACTIVE",
      wsPath: "/ws/voice/iv-voice-1/sess-1",
      remainingSeconds: 1800,
      maxQuestions: 5,
      openingPrompt: "Open interview.",
    });
    mocks.connect.mockResolvedValue(true);
  });

  it("renders active engine badge, voice studio controls, speaking state, waveforms, and live captions toggle", async () => {
    renderRoom();

    expect(await screen.findByText("Elyqor AI Interviewer")).toBeInTheDocument();
    expect(screen.getByText("Live Voice Interview")).toBeInTheDocument();
    expect(screen.queryByText(/Gemini/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Free Tier/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/gemini-2\.5-flash/i)).not.toBeInTheDocument();
    expect(screen.getByText("AI Interviewer is speaking...")).toBeInTheDocument();
    expect(screen.getByLabelText("AI interviewer audio waveform")).toBeInTheDocument();
    expect(screen.getByLabelText("Candidate microphone waveform")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /live captions/i }));
    await waitFor(() => {
      expect(screen.getByText(/Live Captions/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /mute microphone/i }));
    expect(mocks.toggleMute).toHaveBeenCalled();
  });

  it("shows Start voice interview button in idle state and invokes preparePlaybackAudio + session creation on click", async () => {
    mocks.hookState.connectionState = "idle";
    mocks.hookState.turnState = "idle";
    mocks.hookState.transcript = [];

    renderRoom();

    expect(await screen.findByText("Click Start Voice Interview to begin")).toBeInTheDocument();
    const startBtn = screen.getByRole("button", { name: /start voice interview/i });
    expect(startBtn).toBeInTheDocument();

    fireEvent.click(startBtn);
    await waitFor(() => {
      expect(mocks.preparePlaybackAudio).toHaveBeenCalled();
      expect(mocks.apiCreateVoiceSession).toHaveBeenCalledWith("iv-voice-1", {
        provider: "gemini-live",
        voice: "Aoede",
      });
      expect(mocks.connect).toHaveBeenCalled();
    });
  });

  it("shows honest connecting label and Cancel control during connecting state instead of Start CTA copy", async () => {
    mocks.hookState.connectionState = "connecting";
    mocks.hookState.turnState = "idle";
    mocks.hookState.transcript = [];

    renderRoom();

    expect(await screen.findByText("Connecting to AI voice interviewer...")).toBeInTheDocument();
    expect(screen.queryByText("Click Start Voice Interview to begin")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(mocks.cancelConnect).toHaveBeenCalled();
  });

  it("shows Retry start / Reconnect and Text Mode fallback when in error state", async () => {
    mocks.hookState.connectionState = "error";
    mocks.hookState.turnState = "idle";
    mocks.hookState.error = "Timed out waiting for Gemini Live session initialization.";

    renderRoom();

    expect(await screen.findByText("Voice connection interrupted")).toBeInTheDocument();
    expect(screen.getByText("Voice session notice")).toBeInTheDocument();
    expect(screen.queryByText(/Gemini Live/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry start/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /switch to text mode/i })).toBeInTheDocument();
  });

  it("prevents duplicate completion requests, disables confirm button during save, and closes dialog + navigates on success", async () => {
    mocks.hookState.connectionState = "idle";
    mocks.hookState.turnState = "idle";
    let resolveComplete!: (v: unknown) => void;
    mocks.apiCompleteVoiceSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveComplete = resolve;
        }),
    );
    mocks.disconnect.mockResolvedValue([
      {
        speaker: "AI",
        transcriptText: "Hello",
        sequenceIndex: 0,
        final: true,
        spokenAt: "2026-12-06T08:00:00Z",
      },
    ]);

    renderRoom();

    const startBtn = await screen.findByRole("button", { name: /start voice interview/i });
    fireEvent.click(startBtn);
    await waitFor(() => expect(mocks.connect).toHaveBeenCalled());

    fireEvent.click(screen.getAllByRole("button", { name: /end interview/i })[0]!);
    const finishBtn = await screen.findByRole("button", { name: /finish & evaluate/i });

    // Rapid double click must only invoke completion once and disable confirm button while processing
    fireEvent.click(finishBtn);
    fireEvent.click(finishBtn);

    await waitFor(() => {
      expect(finishBtn).toBeDisabled();
      expect(mocks.apiCompleteVoiceSession).toHaveBeenCalledTimes(1);
    });

    resolveComplete({ interview: { id: "iv-voice-1", status: "COMPLETED" }, report: {} });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(mocks.navigate).toHaveBeenCalledWith("/completion/iv-voice-1", { replace: true });
    });
  });

  it("keeps dialog open and shows actionable error (without misleading Voice session notice) on completion failure, even if disconnect throws", async () => {
    mocks.hookState.connectionState = "idle";
    mocks.hookState.turnState = "idle";
    mocks.disconnect.mockRejectedValue(new Error("WebSocket close error"));
    mocks.apiCompleteVoiceSession.mockRejectedValue(new Error("Could not evaluate voice transcript (500)"));

    renderRoom();

    const startBtn = await screen.findByRole("button", { name: /start voice interview/i });
    fireEvent.click(startBtn);
    await waitFor(() => expect(mocks.connect).toHaveBeenCalled());

    fireEvent.click(screen.getAllByRole("button", { name: /end interview/i })[0]!);
    const finishBtn = await screen.findByRole("button", { name: /finish & evaluate/i });
    fireEvent.click(finishBtn);

    await waitFor(() => {
      expect(mocks.apiCompleteVoiceSession).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.getByRole("dialog")).toHaveTextContent("Could not evaluate voice transcript (500)");
    });

    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen.queryByText("Voice session notice")).not.toBeInTheDocument();
    expect(screen.queryByText("Service limit reached")).not.toBeInTheDocument();
  });

  it("synchronizes AI speaking orb state and renders local camera preview", async () => {
    renderRoom();

    const orb = await screen.findByRole("img", { name: /AI Interviewer orb state: Speaking/i });
    expect(orb).toHaveAttribute("data-orb-state", "speaking");
    expect(orb).toHaveAttribute("data-audio-level", "0.60");
    expect(screen.getByLabelText("Local camera preview")).toBeInTheDocument();
    expect(screen.getByText("Local only")).toBeInTheDocument();
  });
});

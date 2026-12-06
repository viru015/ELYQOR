import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import VoiceInterviewRoom from "@/pages/VoiceInterviewRoom";

const mocks = vi.hoisted(() => ({
  apiGetInterview: vi.fn(),
  apiGetVoiceConfig: vi.fn(),
  apiGetVoiceTranscript: vi.fn(),
  apiCreateVoiceSession: vi.fn(),
  apiCompleteVoiceSession: vi.fn(),
  connect: vi.fn(),
  disconnect: vi.fn(),
  toggleMute: vi.fn(),
}));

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
    micPermission: "granted",
    connectionState: "connected",
    turnState: "ai_speaking",
    isMuted: false,
    aiAudioLevel: 0.6,
    micAudioLevel: 0.1,
    transcript: [
      {
        speaker: "AI",
        transcriptText: "Welcome! Walk me through a distributed system you designed.",
        sequenceIndex: 0,
        isFinal: true,
        spokenAt: "2026-12-06T08:00:00Z",
      },
    ],
    activeAiCaption: "",
    activeCandidateCaption: "",
    questionCount: 1,
    quotaExceeded: false,
    error: "",
    connect: mocks.connect,
    disconnect: mocks.disconnect.mockResolvedValue([]),
    toggleMute: mocks.toggleMute,
    flushPendingTranscripts: vi.fn(),
    getUnsavedAndAllTranscripts: () => [],
  }),
}));

describe("VoiceInterviewRoom (mocked WebSocket bridge)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
  });

  it("renders active provider badge, voice studio controls, speaking state, waveforms, and live captions toggle", async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/voice-interview/iv-voice-1"]}>
          <Routes>
            <Route path="/voice-interview/:id" element={<VoiceInterviewRoom />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText("MockMate AI Interviewer")).toBeInTheDocument();
    expect(screen.getByText("Gemini Live API (Free Tier)")).toBeInTheDocument();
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
});

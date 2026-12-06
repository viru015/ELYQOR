import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/hooks/useAuth";
import InterviewConfig from "@/pages/InterviewConfig";

const mocks = vi.hoisted(() => ({
  apiGetProfile: vi.fn(),
  apiGetVoiceConfig: vi.fn(),
  apiUpdateProfile: vi.fn(),
  apiCreateInterview: vi.fn(),
  apiStartInterview: vi.fn(),
}));

vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return {
    ...actual,
    apiGetProfile: mocks.apiGetProfile,
    apiGetVoiceConfig: mocks.apiGetVoiceConfig,
    apiUpdateProfile: mocks.apiUpdateProfile,
    apiCreateInterview: mocks.apiCreateInterview,
    apiStartInterview: mocks.apiStartInterview,
  };
});

function renderConfig() {
  return render(
    <ThemeProvider attribute="class" defaultTheme="light">
      <AuthProvider>
        <MemoryRouter initialEntries={["/configure"]}>
          <Routes>
            <Route path="/configure" element={<InterviewConfig />} />
            <Route path="/interview/:id" element={<div>Text Interview Room</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  );
}

describe("InterviewConfig", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    mocks.apiGetProfile.mockResolvedValue({
      targetRole: "",
      experienceLevel: "Mid",
      difficulty: "Medium",
      skills: ["TypeScript"],
      preferences: {},
    });
    mocks.apiGetVoiceConfig.mockResolvedValue({
      available: false,
      activeProvider: "gemini-live",
      providerDisplayName: "Gemini Live API (Free Tier)",
      freeTier: true,
      allowLocalFallback: false,
      model: "",
      defaultVoice: "Aoede",
      supportedVoices: ["Aoede"],
      textModeAvailable: true,
      message: "Unconfigured",
      providers: {},
    });
    mocks.apiUpdateProfile.mockResolvedValue({ skills: ["TypeScript"], preferences: { interviewFocus: "hr" } });
  });

  it("validates missing job role without calling backend", async () => {
    renderConfig();

    const submitBtn = await screen.findByRole("button", { name: /start interview/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText("Enter a target job role to begin.")).toBeInTheDocument();
    expect(mocks.apiCreateInterview).not.toHaveBeenCalled();
  });

  it("saves category focus via Profile.preferences and posts strict InterviewRequest without extra unknown fields", async () => {
    mocks.apiCreateInterview.mockResolvedValue({
      id: "iv-new",
      jobRole: "Backend Engineer",
      experienceLevel: "Mid",
      difficulty: "Medium",
      durationMinutes: 30,
      maxQuestions: 8,
      status: "CREATED",
      createdAt: "2026-12-06T08:00:00Z",
    });
    mocks.apiStartInterview.mockResolvedValue({
      interview: {
        id: "iv-new",
        jobRole: "Backend Engineer",
        experienceLevel: "Mid",
        difficulty: "Medium",
        durationMinutes: 30,
        maxQuestions: 8,
        status: "ACTIVE",
        createdAt: "2026-12-06T08:00:00Z",
      },
      firstQuestion: {
        id: "q-1",
        questionText: "Tell me about your motivation.",
        questionType: "opening",
        orderIndex: 1,
        followUp: false,
      },
    });

    renderConfig();

    const roleInput = await screen.findByLabelText(/job role/i);
    fireEvent.change(roleInput, { target: { value: "Backend Engineer" } });
    fireEvent.click(screen.getByRole("button", { name: /HR & Culture/i }));
    fireEvent.click(screen.getByRole("button", { name: /start interview/i }));

    await waitFor(() => {
      expect(mocks.apiUpdateProfile).toHaveBeenCalledWith({
        skills: ["TypeScript"],
        preferences: { interviewFocus: "hr" },
      });
      expect(mocks.apiCreateInterview).toHaveBeenCalledWith({
        jobRole: "Backend Engineer",
        experienceLevel: "Mid",
        difficulty: "Medium",
        durationMinutes: 30,
        maxQuestions: 8,
      });
      expect(screen.getByText("Text Interview Room")).toBeInTheDocument();
    });
  });

  it("displays backend error message if interview creation or start fails", async () => {
    mocks.apiCreateInterview.mockRejectedValue({
      response: { data: { message: "AI service unavailable" } },
    });

    renderConfig();

    const roleInput = await screen.findByLabelText(/job role/i);
    fireEvent.change(roleInput, { target: { value: "Frontend Developer" } });
    fireEvent.click(screen.getByRole("button", { name: /start interview/i }));

    expect(await screen.findByText("AI service unavailable")).toBeInTheDocument();
  });
});

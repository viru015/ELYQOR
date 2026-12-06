import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/hooks/useAuth";
import Report from "@/pages/Report";

const mocks = vi.hoisted(() => ({
  apiGetReport: vi.fn(),
  apiGetVoiceTranscript: vi.fn(),
}));

vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return {
    ...actual,
    apiGetReport: mocks.apiGetReport,
    apiGetVoiceTranscript: mocks.apiGetVoiceTranscript,
  };
});

describe("Report", () => {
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
  });

  it("renders overall score, optional dimension scoring, study topics, improvement plan, and question breakdown", async () => {
    mocks.apiGetReport.mockResolvedValue({
      interviewId: "rep-1",
      jobRole: "Backend Engineer",
      experienceLevel: "Senior",
      difficulty: "Hard",
      interviewMode: "TEXT",
      overallScore: 84,
      totalQuestions: 1,
      answeredQuestions: 1,
      createdAt: "2026-12-06T08:00:00Z",
      weakAreas: ["technical"],
      recommendations: ["Practice distributed locking trade-offs"],
      questions: [
        {
          questionId: "q-1",
          questionText: "Explain optimistic vs pessimistic locking.",
          questionType: "technical",
          orderIndex: 1,
          answerText: "Optimistic locking uses version columns.",
          score: 84,
          feedback: "Clear conceptual contrast.",
          strengths: ["Mentioned version column"],
          weaknesses: ["Skipped contention failure handling"],
          missingConcepts: ["ABA & retry backoff"],
          improvements: ["Explain exponential backoff"],
          betterExample: "Use @Version in JPA with bounded retry.",
          followUp: false,
          criteria: {
            technicalCorrectness: 4.5,
            communicationClarity: 4.0,
          },
        },
      ],
    });

    render(
      <ThemeProvider attribute="class" defaultTheme="light">
        <AuthProvider>
          <MemoryRouter initialEntries={["/report/rep-1"]}>
            <Routes>
              <Route path="/report/:id" element={<Report />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>,
    );

    expect(await screen.findByText("Dimension-wise scoring")).toBeInTheDocument();
    expect(screen.getByText("Recommended study topics")).toBeInTheDocument();
    expect(screen.getAllByText("ABA & retry backoff").length).toBeGreaterThan(0);
    expect(screen.getByText("Study recommendations & improvement plan")).toBeInTheDocument();
    expect(screen.getByText("Practice distributed locking trade-offs")).toBeInTheDocument();
    expect(screen.getByText("Use @Version in JPA with bounded retry.")).toBeInTheDocument();
  });
});

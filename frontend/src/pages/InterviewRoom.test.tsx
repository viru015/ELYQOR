import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import InterviewRoom from "@/pages/InterviewRoom";

const mocks = vi.hoisted(() => ({
  apiGetInterview: vi.fn(),
  apiStartInterview: vi.fn(),
  apiSubmitAnswer: vi.fn(),
  apiEndInterview: vi.fn(),
  apiGetReport: vi.fn(),
}));

vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return {
    ...actual,
    apiGetInterview: mocks.apiGetInterview,
    apiStartInterview: mocks.apiStartInterview,
    apiSubmitAnswer: mocks.apiSubmitAnswer,
    apiEndInterview: mocks.apiEndInterview,
    apiGetReport: mocks.apiGetReport,
  };
});

function renderRoom(id = "iv-1") {
  return render(
    <ThemeProvider attribute="class" defaultTheme="light">
      <MemoryRouter initialEntries={[`/interview/${id}`]}>
        <Routes>
          <Route path="/interview/:id" element={<InterviewRoom />} />
          <Route path="/completion/:id" element={<div>Completion Page</div>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe("InterviewRoom", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    mocks.apiGetInterview.mockResolvedValue({
      id: "iv-1",
      jobRole: "Software Engineer",
      experienceLevel: "Mid",
      difficulty: "Medium",
      durationMinutes: 30,
      maxQuestions: 3,
      status: "CREATED",
      createdAt: "2026-12-06T07:00:00Z",
    });
    mocks.apiStartInterview.mockResolvedValue({
      interview: {
        id: "iv-1",
        jobRole: "Software Engineer",
        experienceLevel: "Mid",
        difficulty: "Medium",
        durationMinutes: 30,
        maxQuestions: 3,
        status: "ACTIVE",
        createdAt: "2026-12-06T07:00:00Z",
      },
      firstQuestion: {
        id: "q-1",
        questionText: "Describe a system you architected.",
        questionType: "opening",
        orderIndex: 1,
        followUp: false,
      },
    });
  });

  it("preserves user answer and prevents advancing when submission fails", async () => {
    mocks.apiSubmitAnswer.mockRejectedValueOnce({
      response: { data: { message: "AI evaluation timed out" } },
    });

    renderRoom();

    await screen.findByText("Describe a system you architected.");
    const editor = screen.getByLabelText("Your response") as HTMLTextAreaElement;
    const draft = "I designed an event-driven billing service with PostgreSQL.";
    fireEvent.change(editor, { target: { value: draft } });

    fireEvent.click(screen.getByRole("button", { name: /submit answer/i }));

    await waitFor(() => {
      expect(screen.getByText("AI evaluation timed out")).toBeInTheDocument();
    });
    expect(editor.value).toBe(draft);
    expect(screen.getByText("Describe a system you architected.")).toBeInTheDocument();
  });

  it("rejects whitespace-only answers client-side without calling backend", async () => {
    renderRoom();

    await screen.findByText("Describe a system you architected.");
    const editor = screen.getByLabelText("Your response");
    fireEvent.change(editor, { target: { value: "    " } });
    fireEvent.click(screen.getByRole("button", { name: /submit answer/i }));

    expect(await screen.findByText("Please write an answer before submitting.")).toBeInTheDocument();
    expect(mocks.apiSubmitAnswer).not.toHaveBeenCalled();
  });

  it("handles provisional feedback, follow-up transition, and preserves expandable previous answer log", async () => {
    mocks.apiSubmitAnswer.mockResolvedValueOnce({
      answer: {
        id: "a-1",
        questionId: "q-1",
        answerText: "Partitioned PostgreSQL with Redis write-through.",
        aiScore: 76,
        aiFeedback: "Strong partitioning overview.",
        strengths: ["Clear partitioning strategy"],
        weaknesses: [],
        missingConcepts: ["Failover RTO"],
        improvements: ["Specify replication lag targets"],
        betterExample: "Mention synchronous standby.",
        followUpRecommended: true,
        evaluationStatus: "COMPLETED",
        createdAt: "2026-12-06T07:05:00Z",
      },
      nextQuestion: {
        id: "q-2",
        questionText: "How would you recover if a primary shard fails mid-write?",
        questionType: "follow_up",
        orderIndex: 2,
        followUp: true,
      },
      interviewCompleted: false,
    });

    renderRoom();

    await screen.findByText("Describe a system you architected.");
    fireEvent.change(screen.getByLabelText("Your response"), {
      target: { value: "Partitioned PostgreSQL with Redis write-through." },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit answer/i }));

    expect(await screen.findByText("Provisional feedback · Finalized in report")).toBeInTheDocument();
    expect(screen.getByText("Follow-up queued")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /answer follow-up/i }));

    expect(await screen.findByText("How would you recover if a primary shard fails mid-write?")).toBeInTheDocument();
    expect(screen.getByText("Follow-up")).toBeInTheDocument();

    // Expand previous answer in Question log
    fireEvent.click(screen.getByRole("button", { name: /Q1 · opening/i }));
    expect(await screen.findByText("Submitted answer")).toBeInTheDocument();
    expect(screen.getByText("Partitioned PostgreSQL with Redis write-through.")).toBeInTheDocument();
  });

  it("shows Next question instead of Follow-up queued when nextQuestion.followUp is false", async () => {
    mocks.apiSubmitAnswer.mockResolvedValueOnce({
      answer: {
        id: "a-1",
        questionId: "q-1",
        answerText: "Short draft.",
        aiScore: 25,
        aiFeedback: "",
        strengths: [],
        weaknesses: ["Incomplete"],
        missingConcepts: [],
        improvements: ["Elaborate"],
        betterExample: null,
        followUpRecommended: true,
        evaluationStatus: "COMPLETED",
        createdAt: "2026-12-06T07:05:00Z",
      },
      nextQuestion: {
        id: "q-2",
        questionText: "Unrelated next topic question.",
        questionType: "technical",
        orderIndex: 2,
        followUp: false,
      },
      interviewCompleted: false,
    });

    renderRoom();

    await screen.findByText("Describe a system you architected.");
    fireEvent.change(screen.getByLabelText("Your response"), { target: { value: "Short draft." } });
    fireEvent.click(screen.getByRole("button", { name: /submit answer/i }));

    expect(await screen.findByRole("button", { name: /next question/i })).toBeInTheDocument();
    expect(screen.queryByText("Follow-up queued")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /answer follow-up/i })).not.toBeInTheDocument();
  });

  it("recovers next question via report instead of ending early when intermediate evaluation fails", async () => {
    mocks.apiSubmitAnswer.mockResolvedValueOnce({
      answer: {
        id: "a-1",
        questionId: "q-1",
        answerText: "Valid architecture response.",
        aiScore: null,
        aiFeedback: null,
        strengths: [],
        weaknesses: [],
        missingConcepts: [],
        improvements: [],
        betterExample: null,
        followUpRecommended: false,
        evaluationStatus: "FAILED",
        createdAt: "2026-12-06T07:05:00Z",
      },
      nextQuestion: null,
      interviewCompleted: false,
    });
    mocks.apiGetReport.mockResolvedValueOnce({
      interviewId: "iv-1",
      jobRole: "Software Engineer",
      experienceLevel: "Mid",
      difficulty: "Medium",
      overallScore: null,
      totalQuestions: 3,
      answeredQuestions: 1,
      createdAt: "2026-12-06T07:00:00Z",
      questions: [
        {
          questionId: "q-1",
          questionText: "Describe a system you architected.",
          questionType: "opening",
          orderIndex: 1,
          answerText: "Valid architecture response.",
          score: null,
          evaluationStatus: "FAILED",
        },
        {
          questionId: "q-2",
          questionText: "Recovered second question.",
          questionType: "technical",
          orderIndex: 2,
          answerText: null,
        },
      ],
      weakAreas: [],
      recommendations: [],
    });

    renderRoom();

    await screen.findByText("Describe a system you architected.");
    fireEvent.change(screen.getByLabelText("Your response"), { target: { value: "Valid architecture response." } });
    fireEvent.click(screen.getByRole("button", { name: /submit answer/i }));

    expect(await screen.findByText("Answer saved, AI evaluation unavailable")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /next question/i }));
    expect(await screen.findByText("Recovered second question.")).toBeInTheDocument();
  });
});

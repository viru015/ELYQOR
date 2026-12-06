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
});

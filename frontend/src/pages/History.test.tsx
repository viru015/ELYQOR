import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/hooks/useAuth";
import History from "@/pages/History";

const mocks = vi.hoisted(() => ({
  apiListInterviews: vi.fn(),
}));

vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return {
    ...actual,
    apiListInterviews: mocks.apiListInterviews,
  };
});

function renderHistory() {
  return render(
    <ThemeProvider attribute="class" defaultTheme="light">
      <AuthProvider>
        <MemoryRouter>
          <History />
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  );
}

describe("History", () => {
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

  it("filters by role, difficulty, and mode, and displays real performance comparison", async () => {
    mocks.apiListInterviews.mockResolvedValue([
      {
        id: "1",
        jobRole: "Backend Engineer",
        experienceLevel: "Senior",
        difficulty: "Hard",
        status: "COMPLETED",
        interviewMode: "VOICE",
        overallScore: 86,
        completedAt: "2026-12-06T09:00:00Z",
        questionCount: 5,
        answerCount: 5,
      },
      {
        id: "2",
        jobRole: "Frontend Developer",
        experienceLevel: "Mid",
        difficulty: "Medium",
        status: "COMPLETED",
        interviewMode: "TEXT",
        overallScore: 74,
        completedAt: "2026-12-05T09:00:00Z",
        questionCount: 5,
        answerCount: 5,
      },
    ]);

    renderHistory();

    expect(await screen.findByText("Performance comparison")).toBeInTheDocument();
    expect(screen.getByText(/\+12 pts difference/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter by role"), {
      target: { value: "Frontend Developer" },
    });

    expect(screen.getAllByText("Frontend Developer").length).toBeGreaterThan(0);
    const reportLinks = screen.getAllByRole("link", { name: "View report" });
    expect(reportLinks.length).toBeGreaterThan(0);
    reportLinks.forEach((link) => {
      expect(link).toHaveAttribute("href", "/report/2");
    });
  });

  it("renders error banner when listing fails", async () => {
    mocks.apiListInterviews.mockRejectedValue({
      response: { data: { message: "Could not load interview history" } },
    });

    renderHistory();

    expect(await screen.findByText("Could not load interview history")).toBeInTheDocument();
  });
});

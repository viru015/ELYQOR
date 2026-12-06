import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/hooks/useAuth";
import Dashboard from "@/pages/Dashboard";

const mocks = vi.hoisted(() => ({
  apiGetDashboard: vi.fn(),
  apiListInterviews: vi.fn(),
  apiGetProfile: vi.fn(),
}));

vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return {
    ...actual,
    apiGetDashboard: mocks.apiGetDashboard,
    apiListInterviews: mocks.apiListInterviews,
    apiGetProfile: mocks.apiGetProfile,
  };
});

function renderDashboard() {
  return render(
    <ThemeProvider attribute="class" defaultTheme="light">
      <AuthProvider>
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  );
}

describe("Dashboard", () => {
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

  it("renders empty state cleanly when user has no interviews", async () => {
    mocks.apiGetDashboard.mockResolvedValue({
      totalInterviews: 0,
      averageScore: 0,
      recentInterviews: [],
      progressOverTime: [],
      weakSkillAreas: [],
      recommendedImprovements: [],
    });
    mocks.apiListInterviews.mockResolvedValue([]);
    mocks.apiGetProfile.mockResolvedValue({
      targetRole: "Backend Engineer",
      skills: [],
      preferences: {},
    });

    renderDashboard();

    expect(await screen.findByText("No interviews yet")).toBeInTheDocument();
  });

  it("renders real KPIs, strongest areas, weak areas, and recommended next interview from backend data", async () => {
    mocks.apiGetDashboard.mockResolvedValue({
      totalInterviews: 2,
      averageScore: 76.5,
      recentInterviews: [],
      progressOverTime: [{ period: "2026-12", averageScore: 76.5, interviewCount: 2 }],
      weakSkillAreas: ["technical"],
      recommendedImprovements: ["Quantify p99 latency impact"],
    });
    mocks.apiListInterviews.mockResolvedValue([
      {
        id: "iv-1",
        jobRole: "Backend Engineer",
        experienceLevel: "Senior",
        difficulty: "Hard",
        status: "COMPLETED",
        overallScore: 84,
        completedAt: "2026-12-06T08:00:00Z",
        questionCount: 5,
        answerCount: 5,
      },
      {
        id: "iv-2",
        jobRole: "Distributed Systems Engineer",
        experienceLevel: "Senior",
        difficulty: "Hard",
        status: "COMPLETED",
        overallScore: 58,
        completedAt: "2026-12-05T08:00:00Z",
        questionCount: 5,
        answerCount: 5,
      },
    ]);
    mocks.apiGetProfile.mockResolvedValue({
      targetRole: "Backend Engineer",
      experienceLevel: "Senior",
      skills: ["Java", "PostgreSQL"],
      preferences: {},
    });

    renderDashboard();

    const scores = await screen.findAllByText("76.5");
    expect(scores.length).toBeGreaterThan(0);
    expect(screen.getByText("Strongest areas")).toBeInTheDocument();
    expect(screen.getByText("Quantify p99 latency impact")).toBeInTheDocument();
    expect(screen.getByText("Recommended next interview")).toBeInTheDocument();
    expect(screen.getByText(/Distributed Systems Engineer \(Medium\)/i)).toBeInTheDocument();
  });

  it("hides numeric 0.0 Needs Work badge when user has active interviews but 0 completed", async () => {
    mocks.apiGetDashboard.mockResolvedValue({
      totalInterviews: 0,
      averageScore: 0,
      recentInterviews: [],
      progressOverTime: [],
      weakSkillAreas: [],
      recommendedImprovements: [],
    });
    mocks.apiListInterviews.mockResolvedValue([
      {
        id: "iv-active",
        jobRole: "Backend Engineer",
        experienceLevel: "Mid",
        difficulty: "Medium",
        status: "ACTIVE",
        overallScore: null,
        createdAt: "2026-12-06T09:00:00Z",
        questionCount: 3,
        answerCount: 0,
      },
    ]);
    mocks.apiGetProfile.mockResolvedValue({ skills: [], preferences: {} });

    renderDashboard();

    await screen.findByText("Continue your Backend Engineer session");
    expect(screen.queryByText("Needs Work")).not.toBeInTheDocument();
    expect(screen.getByText("Complete a session to see score")).toBeInTheDocument();
  });

  it("renders error banner with retry when dashboard API fails", async () => {
    mocks.apiGetDashboard.mockRejectedValue({
      response: { data: { message: "Dashboard service temporarily unreachable" } },
    });
    mocks.apiListInterviews.mockResolvedValue([]);
    mocks.apiGetProfile.mockResolvedValue({ skills: [], preferences: {} });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText("Dashboard service temporarily unreachable")).toBeInTheDocument();
    });
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import {
  AuthProvider,
  useAuth,
  apiLogin,
  apiRegister,
  apiSaveVoiceTranscripts,
  apiCompleteVoiceSession,
  extractMessage,
} from "@/hooks/useAuth";

vi.mock("@/services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/api")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      post: vi.fn(),
      get: vi.fn(),
      put: vi.fn(),
    },
  };
});

import { api } from "@/services/api";

const storage = () => {
  const store: Record<string, string> = {};
  return {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      Object.keys(store).forEach((k) => delete store[k]);
    },
  };
};

vi.stubGlobal("localStorage", storage());
vi.stubGlobal("sessionStorage", storage());

function renderWithAuth() {
  return render(
    <AuthProvider>
      <TestComponent />
    </AuthProvider>,
  );
}

function TestComponent() {
  const { user, login, logout, loading } = useAuth();
  if (loading) return <div data-testid="loading">loading</div>;
  return (
    <div>
      {user ? (
        <div data-testid="user">{user.email}</div>
      ) : null}
      <button data-testid="login" onClick={() =>        login("tok-1", { email: "a@b.c", fullName: "A", id: "u1", role: "USER" })}>
        login
      </button>
      <button data-testid="logout" onClick={logout}>logout</button>
    </div>
  );
}

describe("useAuth", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    (api.post as any).mockClear();
    (api.get as any).mockClear();
    (api.put as any).mockClear();
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("logs in and stores token/user in localStorage", () => {
    renderWithAuth();
    fireEvent.click(screen.getByTestId("login"));
    expect(screen.getByTestId("user").textContent).toBe("a@b.c");
    expect(localStorage.getItem("mockmate_token")).toBe("tok-1");
    expect(JSON.parse(localStorage.getItem("mockmate_user")!).email).toBe("a@b.c");
  });

  it("logs out and clears storage", () => {
    renderWithAuth();
    fireEvent.click(screen.getByTestId("login"));
    fireEvent.click(screen.getByTestId("logout"));
    expect(screen.queryByTestId("user")).not.toBeInTheDocument();
    expect(localStorage.getItem("mockmate_token")).toBeNull();
  });
});

describe("api helpers", () => {
  it("extractMessage pulls message from response, cleans Spring 404 prefixes, and explains timeouts", () => {
    expect(typeof extractMessage).toBe("function");
    expect(extractMessage({ message: "direct" })).toBe("direct");
    expect(extractMessage({ response: { data: { message: "boom" } } })).toContain("boom");
    expect(
      extractMessage({ response: { data: { message: '404 NOT_FOUND "Interview not found with id: 123"' } } }),
    ).toBe("Interview not found with id: 123");
    expect(
      extractMessage({ response: { data: { message: "org.hibernate.exception.SQLGrammarException: relation missing" } } }),
    ).toBe("An unexpected server error occurred. Please try again.");
    expect(extractMessage({ code: "ECONNABORTED", message: "timeout of 120000ms exceeded" })).toContain(
      "took too long to respond",
    );
  });

  it("apiLogin posts and returns payload", async () => {
    (api.post as any).mockResolvedValue({ data: { token: "t", email: "a@b.c", fullName: "A" } });
    const res = await apiLogin("a@b.c", "pw");
    expect(res.token).toBe("t");
    expect(api.post).toHaveBeenLastCalledWith("/auth/login", { email: "a@b.c", password: "pw" });
  });

  it("apiRegister posts and returns payload", async () => {
    (api.post as any).mockResolvedValue({ data: { token: "t", email: "a@b.c", fullName: "A" } });
    const res = await apiRegister("a@b.c", "pw", "A");
    expect(res.token).toBe("t");
    expect(api.post).toHaveBeenLastCalledWith("/auth/register", { email: "a@b.c", password: "pw", fullName: "A" });
  });

  it("voice transcript & completion APIs serialize canonical 'final' property and omit 'isFinal'", async () => {
    (api.post as any).mockClear();
    (api.post as any).mockResolvedValue({ data: [] });
    await apiSaveVoiceTranscripts("iv-1", "sess-1", [
      {
        speaker: "AI",
        transcriptText: "Question 1?",
        sequenceIndex: 0,
        final: true,
        spokenAt: "2026-12-06T08:00:00Z",
      },
    ]);

    const saveCall = (api.post as any).mock.calls[0];
    expect(saveCall[0]).toBe("/voice/interviews/iv-1/sessions/sess-1/transcripts");
    expect(saveCall[1].entries[0]).toEqual({
      speaker: "AI",
      transcriptText: "Question 1?",
      sequenceIndex: 0,
      final: true,
      spokenAt: "2026-12-06T08:00:00Z",
    });
    expect("isFinal" in saveCall[1].entries[0]).toBe(false);

    (api.post as any).mockClear();
    (api.post as any).mockResolvedValue({ data: { interview: {}, report: {} } });
    await apiCompleteVoiceSession(
      "iv-1",
      "sess-1",
      [
        {
          speaker: "CANDIDATE",
          transcriptText: "My answer",
          sequenceIndex: 1,
          final: false,
          spokenAt: "2026-12-06T08:00:30Z",
        },
      ],
      "user_ended",
    );

    const completeCall = (api.post as any).mock.calls[0];
    expect(completeCall[0]).toBe("/voice/interviews/iv-1/sessions/sess-1/complete");
    expect(completeCall[1]).toEqual({
      endReason: "user_ended",
      entries: [
        {
          speaker: "CANDIDATE",
          transcriptText: "My answer",
          sequenceIndex: 1,
          final: false,
          spokenAt: "2026-12-06T08:00:30Z",
        },
      ],
    });
    expect("isFinal" in completeCall[1].entries[0]).toBe(false);
  });

  it("discards expired JWT tokens on AuthProvider initialization", () => {
    const pastExp = Math.floor(Date.now() / 1000) - 120;
    const payloadB64 = btoa(JSON.stringify({ sub: "a@b.c", exp: pastExp }))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const expiredJwt = `eyJhbGciOiJIUzI1NiJ9.${payloadB64}.sig`;

    localStorage.setItem("mockmate_token", expiredJwt);
    localStorage.setItem(
      "mockmate_user",
      JSON.stringify({ id: "u1", email: "a@b.c", fullName: "A", role: "USER" }),
    );

    renderWithAuth();
    expect(screen.queryByTestId("user")).toBeNull();
    expect(localStorage.getItem("mockmate_token")).toBeNull();
    expect(localStorage.getItem("mockmate_user")).toBeNull();
  });
});

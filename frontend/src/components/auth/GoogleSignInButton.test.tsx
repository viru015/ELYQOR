import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ToastProvider } from "@/components/ui/Toast";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import { googleRedirectAdapter } from "@/lib/googleOAuth";

const mocks = vi.hoisted(() => ({
  apiGetOAuthConfig: vi.fn(),
  apiGoogleAuth: vi.fn(),
  apiLogin: vi.fn(),
  apiRegister: vi.fn(),
}));

vi.mock("@/hooks/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useAuth")>();
  return {
    ...actual,
    apiGetOAuthConfig: mocks.apiGetOAuthConfig,
    apiGoogleAuth: mocks.apiGoogleAuth,
    apiLogin: mocks.apiLogin,
    apiRegister: mocks.apiRegister,
  };
});

function createStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
  };
}

function renderAuthRoute(initialEntry: string) {
  return render(
    <ToastProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/dashboard" element={<div>Dashboard Destination</div>} />
            <Route path="/configure" element={<div>Configure Destination</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ToastProvider>,
  );
}

describe("Google Sign-In integration on Login & Register", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("localStorage", createStorageMock());
    vi.stubGlobal("sessionStorage", createStorageMock());
    vi.spyOn(googleRedirectAdapter, "navigate").mockImplementation(() => {});
  });

  it("renders Continue with Google alongside email/password login on /login and enforces Google-only registration on /register", () => {
    const loginView = renderAuthRoute("/login");
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();
    loginView.unmount();

    renderAuthRoute("/register");
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.getByText("Create your Elyqor account securely with Google.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Full name/i)).toBeNull();
    expect(screen.queryByLabelText(/Email address/i)).toBeNull();
    expect(screen.queryByLabelText(/^Password/i)).toBeNull();
    expect(screen.queryByRole("button", { name: "Create account" })).toBeNull();
  });

  it("initiates Google OAuth flow from /register as well", async () => {
    mocks.apiGetOAuthConfig.mockResolvedValue({
      google: {
        enabled: true,
        configured: true,
        clientId: "mock-google-client-id.apps.googleusercontent.com",
        message: "Google Sign-In ready",
      },
    });

    renderAuthRoute("/register");
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    await waitFor(
      () => {
        expect(googleRedirectAdapter.navigate).toHaveBeenCalledTimes(1);
      },
      { timeout: 4000 },
    );
    expect(vi.mocked(googleRedirectAdapter.navigate).mock.calls[0]![0]).toContain(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
  });

  it("shows clear configuration error without crashing when Google OAuth is unconfigured", async () => {
    mocks.apiGetOAuthConfig.mockResolvedValue({
      google: {
        enabled: false,
        configured: false,
        clientId: "",
        message: "Google Sign-In requires GOOGLE_CLIENT_ID to be configured on the backend.",
      },
    });

    renderAuthRoute("/login");
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/GOOGLE_CLIENT_ID/i);
    });
    expect(googleRedirectAdapter.navigate).not.toHaveBeenCalled();
  });

  it("initiates PKCE authorization redirect with CSRF state when configured", async () => {
    mocks.apiGetOAuthConfig.mockResolvedValue({
      google: {
        enabled: true,
        configured: true,
        clientId: "mock-google-client-id.apps.googleusercontent.com",
        message: "Google Sign-In ready",
      },
    });

    renderAuthRoute("/login");
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    await waitFor(
      () => {
        expect(googleRedirectAdapter.navigate).toHaveBeenCalledTimes(1);
      },
      { timeout: 4000 },
    );
    const url = vi.mocked(googleRedirectAdapter.navigate).mock.calls[0]![0];
    expect(url).toContain("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url).toContain("client_id=mock-google-client-id.apps.googleusercontent.com");
    expect(url).toContain("response_type=code");
    expect(url).toContain("state=");
    expect(url).toContain("code_challenge=");
    expect(sessionStorage.getItem("mockmate_google_oauth_state")).toContain("codeVerifier");
  });

  it("handles OAuth cancellation and CSRF state mismatch gracefully without signing in", async () => {
    const first = renderAuthRoute("/login?error=access_denied");
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Google sign-in was canceled/i);
    });
    expect(localStorage.getItem("mockmate_token")).toBeNull();
    first.unmount();

    sessionStorage.setItem(
      "mockmate_google_oauth_state",
      JSON.stringify({
        state: "expected-csrf-state",
        codeVerifier: "verifier-1",
        redirectUri: "http://localhost:3000/login",
      }),
    );
    renderAuthRoute("/login?code=abc&state=forged-state");
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/state mismatch/i);
    });
    expect(mocks.apiGoogleAuth).not.toHaveBeenCalled();
  });

  it("exchanges valid OAuth callback code, stores JWT, and redirects new vs returning users", async () => {
    sessionStorage.setItem(
      "mockmate_google_oauth_state",
      JSON.stringify({
        state: "csrf-ok-1",
        codeVerifier: "pkce-verifier-1",
        redirectUri: "http://localhost:3000/login",
      }),
    );
    mocks.apiGoogleAuth.mockResolvedValue({
      id: "u-g1",
      token: "jwt-from-google",
      type: "Bearer",
      email: "alex@gmail.com",
      fullName: "Alex Google",
      newUser: true,
    });

    renderAuthRoute("/login?code=google-code-123&state=csrf-ok-1");

    await waitFor(() => {
      expect(screen.getByText("Configure Destination")).toBeInTheDocument();
    });
    expect(mocks.apiGoogleAuth).toHaveBeenCalledWith({
      code: "google-code-123",
      codeVerifier: "pkce-verifier-1",
      redirectUri: "http://localhost:3000/login",
    });
    expect(localStorage.getItem("mockmate_token")).toBe("jwt-from-google");
    expect(localStorage.getItem("mockmate_user")).toContain("alex@gmail.com");
  });

  it("resets Google button busy state on persisted pageshow (bfcache Back navigation) and cleans up listener on unmount", async () => {
    mocks.apiGetOAuthConfig.mockResolvedValue({
      google: {
        enabled: true,
        configured: true,
        clientId: "mock-google-client-id.apps.googleusercontent.com",
        message: "Google Sign-In ready",
      },
    });

    const removeSpy = vi.spyOn(window, "removeEventListener");
    const view = renderAuthRoute("/login");
    const googleBtn = screen.getByRole("button", { name: "Continue with Google" });

    fireEvent.click(googleBtn);
    await waitFor(() => {
      expect(googleRedirectAdapter.navigate).toHaveBeenCalledTimes(1);
    });
    expect(googleBtn).toBeDisabled();
    expect(googleBtn).toHaveTextContent("Connecting to Google...");

    // Non-persisted pageshow must not clear busy state prematurely
    const nonPersisted = new Event("pageshow");
    Object.defineProperty(nonPersisted, "persisted", { value: false });
    act(() => {
      window.dispatchEvent(nonPersisted);
    });
    expect(googleBtn).toBeDisabled();

    // Persisted pageshow (browser Back from bfcache) resets state & ref so user can retry
    const persisted = new Event("pageshow");
    Object.defineProperty(persisted, "persisted", { value: true });
    act(() => {
      window.dispatchEvent(persisted);
    });
    expect(googleBtn).toBeEnabled();
    expect(googleBtn).toHaveTextContent("Continue with Google");

    fireEvent.click(googleBtn);
    await waitFor(() => {
      expect(googleRedirectAdapter.navigate).toHaveBeenCalledTimes(2);
    });

    view.unmount();
    expect(removeSpy).toHaveBeenCalledWith("pageshow", expect.any(Function));
    removeSpy.mockRestore();
  });
});

import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button, cn } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { apiGetOAuthConfig, apiGoogleAuth, useAuth } from "@/hooks/useAuth";
import { extractMessage } from "@/services/api";
import {
  buildGoogleAuthorizeUrl,
  googleRedirectAdapter,
  readAndConsumeOAuthCallback,
} from "@/lib/googleOAuth";

function GoogleLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

/**
 * Handles Google OAuth authorization-code/error callbacks on /login and /register.
 */
export function useGoogleOAuthCallback({
  redirectTo,
  onError,
  onPendingChange,
}: {
  redirectTo: string;
  onError: (message: string) => void;
  onPendingChange: (pending: boolean) => void;
}) {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const processedSearchRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!location.search || processedSearchRef.current === location.search) {
      return;
    }
    const result = readAndConsumeOAuthCallback(location.search);
    if (result.status === "none") {
      return;
    }
    processedSearchRef.current = location.search;

    // Strip OAuth query parameters cleanly so page reload never replays a single-use code
    if (typeof window !== "undefined" && window.history?.replaceState) {
      window.history.replaceState(window.history.state, "", location.pathname);
    }

    if (result.status === "cancelled" || result.status === "error") {
      onError(result.message);
      return;
    }

    onPendingChange(true);
    apiGoogleAuth({
      code: result.code,
      codeVerifier: result.codeVerifier,
      redirectUri: result.redirectUri,
    })
      .then((data) => {
        if (!mountedRef.current) return;
        login(data.token, {
          id: data.id,
          email: data.email,
          fullName: data.fullName,
          role: "USER",
        });
        toast({
          type: "success",
          title: data.newUser ? "Account created" : "Signed in with Google",
          description: data.newUser
            ? "Configure your first mock interview to get started."
            : `Welcome back, ${data.fullName}.`,
        });
        const nextPath = data.newUser ? "/configure" : result.from || redirectTo || "/dashboard";
        navigate(nextPath, { replace: true });
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        onError(extractMessage(err));
        onPendingChange(false);
      });
  }, [location.pathname, location.search, login, navigate, onError, onPendingChange, redirectTo, toast]);
}

export function GoogleSignInButton({
  label = "Continue with Google",
  redirectFrom,
  disabled = false,
  loading: externalLoading = false,
  onError,
  className,
}: {
  label?: string;
  redirectFrom?: string;
  disabled?: boolean;
  loading?: boolean;
  onError: (message: string) => void;
  className?: string;
}) {
  const location = useLocation();
  const [starting, setStarting] = useState(false);
  const startingRef = useRef(false);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        startingRef.current = false;
        setStarting(false);
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const isBusy = starting || externalLoading;

  const handleGoogleClick = async () => {
    if (disabled || isBusy || startingRef.current) return;
    onError("");
    startingRef.current = true;
    setStarting(true);
    try {
      const cfg = await apiGetOAuthConfig();
      const googleCfg = cfg?.google;
      if (!googleCfg?.enabled || !googleCfg.clientId?.trim()) {
        onError(
          googleCfg?.message ||
            "Google Sign-In is not configured for this environment. Use email and password or set GOOGLE_CLIENT_ID.",
        );
        startingRef.current = false;
        setStarting(false);
        return;
      }

      const redirectUri = `${window.location.origin}${location.pathname}`;
      const authorizeUrl = await buildGoogleAuthorizeUrl({
        clientId: googleCfg.clientId.trim(),
        redirectUri,
        from: redirectFrom,
      });
      googleRedirectAdapter.navigate(authorizeUrl);
    } catch (err) {
      onError(extractMessage(err));
      startingRef.current = false;
      setStarting(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      disabled={disabled || isBusy}
      loading={isBusy}
      onClick={() => void handleGoogleClick()}
      aria-label={label}
      className={cn(
        "w-full border-black/15 bg-white text-ink-900 hover:bg-paper-50 dark:border-white/15 dark:bg-navy-800 dark:text-white dark:hover:bg-white/10",
        className,
      )}
    >
      {!isBusy && <GoogleLogo />}
      <span>{isBusy ? "Connecting to Google..." : label}</span>
    </Button>
  );
}

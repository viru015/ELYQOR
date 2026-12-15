import { useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, CheckCircle2, Lock, Mail } from "lucide-react";
import { GoogleSignInButton, useGoogleOAuthCallback } from "@/components/auth/GoogleSignInButton";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Navbar } from "@/components/layout/Navbar";
import { useToast } from "@/components/ui/Toast";
import { apiLogin, extractMessage, useAuth } from "@/hooks/useAuth";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const submittingRef = useRef(false);

  const redirectTo = (location.state as { from?: string } | null)?.from || "/dashboard";

  useGoogleOAuthCallback({
    redirectTo,
    onError: setError,
    onPendingChange: setGooglePending,
  });

  if (user) {
    return <Navigate to={redirectTo} replace />;
  }

  const validate = () => {
    const next: { email?: string; password?: string } = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Enter a valid email address.";
    }
    if (!password) {
      next.password = "Enter your password.";
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting || googlePending) return;
    setError("");
    if (!validate()) return;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const data = await apiLogin(email.trim(), password);
      login(data.token, {
        id: data.id,
        email: data.email,
        fullName: data.fullName,
        role: "USER",
      });
      toast({ type: "success", title: "Signed in", description: `Welcome back, ${data.fullName}.` });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractMessage(err));
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[var(--mm-text)]">
      <Navbar variant="app" />
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-black/10 bg-white/55 shadow-elevated backdrop-blur-md dark:border-white/15 dark:bg-navy-900/55 md:grid-cols-12">
          <div className="relative hidden flex-col justify-between border-r border-black/10 bg-white/40 p-8 text-ink-950 backdrop-blur-md dark:border-white/10 dark:bg-[#111111]/75 dark:text-white md:col-span-5 md:flex">
            <div className="relative">
              <div className="mb-5 inline-flex items-center rounded-xl border border-black/10 bg-white/80 px-3 py-2 dark:border-white/15 dark:bg-white">
                <img src="/logo.png" alt="Elyqor" className="h-9 w-auto object-contain" />
              </div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-500 dark:text-slate-400">
                ELYQOR WORKSPACE
              </p>
              <h2 className="mt-3 text-2xl font-medium leading-snug tracking-[-0.02em] text-ink-950 dark:text-white">
                Pick up right where you left off.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-600 dark:text-slate-300">
                Review past interview reports, inspect weak areas, and launch your next practice session.
              </p>
            </div>
            <ul className="relative space-y-2.5 text-xs text-ink-700 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Structured AI answer scoring
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Voice Studio & local camera check
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Full question-wise reports
              </li>
            </ul>
          </div>

          <Card padding="lg" className="border-0 rounded-none bg-transparent shadow-none backdrop-blur-none dark:bg-transparent md:col-span-7">
            <div className="mb-6">
              <div className="mb-4 inline-flex items-center rounded-xl border border-black/10 bg-white px-2.5 py-1.5 dark:border-white/15 md:hidden">
                <img src="/logo.png" alt="Elyqor" className="h-8 w-auto object-contain" />
              </div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">SIGN IN</p>
              <h1 className="mt-1 text-2xl font-medium text-ink-900 dark:text-white">Welcome back</h1>
              <p className="mt-1 text-sm text-ink-500 dark:text-slate-400">
                Sign in to your Elyqor account to continue practicing.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="Email address"
                id="email"
                name="email"
                placeholder="you@example.com"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
                error={fieldErrors.email}
                icon={<Mail className="h-4 w-4" />}
                required
              />

              <Input
                label="Password"
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                }}
                error={fieldErrors.password}
                icon={<Lock className="h-4 w-4" />}
                allowPasswordToggle
                required
              />

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="submit"
                loading={submitting}
                disabled={googlePending}
                className="w-full rounded-full bg-[#111111] text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
                size="lg"
              >
                {submitting ? "Signing in..." : "Sign in"}
                {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3" aria-hidden="true">
              <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-400">or</span>
              <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
            </div>

            <GoogleSignInButton
              label="Continue with Google"
              redirectFrom={redirectTo}
              disabled={submitting}
              loading={googlePending}
              onError={setError}
            />

            <p className="mt-6 text-center text-sm text-ink-500 dark:text-slate-400">
              New to Elyqor?{" "}
              <Link
                to="/register"
                className="font-semibold text-brand-600 hover:underline dark:text-brand-300"
              >
                Create an account with Google
              </Link>
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}

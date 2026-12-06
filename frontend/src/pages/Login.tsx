import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, CheckCircle2, Lock, Mail } from "lucide-react";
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

  const redirectTo = (location.state as { from?: string } | null)?.from || "/dashboard";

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
    setError("");
    if (!validate()) return;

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
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--mm-bg)] text-[var(--mm-text)]">
      <Navbar variant="landing" />
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-elevated dark:border-brand-200/15 dark:bg-[#13182E] md:grid-cols-12">
          <div className="relative hidden flex-col justify-between bg-navy-900 p-8 text-white md:col-span-5 md:flex">
            <div className="hero-radial-glow pointer-events-none absolute inset-0" aria-hidden="true" />
            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-200">
                MockMate Workspace
              </p>
              <h2 className="mt-3 text-2xl font-bold leading-snug text-white">
                Pick up right where you left off.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Review past interview reports, inspect weak areas, and launch your next targeted practice session.
              </p>
            </div>
            <ul className="relative space-y-2.5 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Instant AI answer scoring
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Full question-wise reports
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Score progress over time
              </li>
            </ul>
          </div>

          <Card padding="lg" className="border-0 rounded-none shadow-none md:col-span-7">
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Welcome back</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Sign in to your MockMate account to continue practicing.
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

              <Button type="submit" loading={submitting} className="w-full" size="lg">
                {submitting ? "Signing in..." : "Sign in"}
                {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
              Don&apos;t have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-brand-500 hover:text-brand-600 hover:underline dark:text-brand-300"
              >
                Create one
              </Link>
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}

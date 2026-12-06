import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, CheckCircle2, Lock, Mail, User } from "lucide-react";
import { GoogleSignInButton, useGoogleOAuthCallback } from "@/components/auth/GoogleSignInButton";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Navbar } from "@/components/layout/Navbar";
import { useToast } from "@/components/ui/Toast";
import { apiRegister, extractMessage, useAuth } from "@/hooks/useAuth";

export default function Register() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
  }>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googlePending, setGooglePending] = useState(false);

  useGoogleOAuthCallback({
    redirectTo: "/configure",
    onError: setError,
    onPendingChange: setGooglePending,
  });

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const validate = () => {
    const next: { fullName?: string; email?: string; password?: string } = {};
    if (!fullName.trim()) {
      next.fullName = "Enter your full name.";
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Enter a valid email address.";
    }
    if (!password || password.length < 8) {
      next.password = "Password must be at least 8 characters.";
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
      const data = await apiRegister(email.trim(), password, fullName.trim());
      login(data.token, {
        id: data.id,
        email: data.email,
        fullName: data.fullName,
        role: "USER",
      });
      toast({
        type: "success",
        title: "Account created",
        description: "Configure your first mock interview to get started.",
      });
      navigate("/configure", { replace: true });
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-grid-paper min-h-screen flex flex-col bg-[var(--mm-bg)] text-[var(--mm-text)]">
      <Navbar variant="app" />
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-black/10 bg-white shadow-elevated dark:border-white/15 dark:bg-navy-900 md:grid-cols-12">
          <div className="cofounder-sky-band relative hidden flex-col justify-between p-8 text-white md:col-span-5 md:flex">
            <div className="relative mb-4">
              <img
                src="/logo.png"
                alt="Elyqor"
                className="h-8 w-8 object-contain"
                loading="eager"
              />
            </div>
            <div className="relative">
              <div className="mb-5 inline-flex items-center rounded-xl bg-white px-3 py-2">
                <img src="/logo.png" alt="Elyqor" className="h-10 w-auto object-contain" />
              </div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-white/80">
                GET STARTED
              </p>
              <h2 className="mt-3 text-2xl font-medium leading-snug text-white">
                Prepare smarter. Interview with confidence.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/85">
                Create your workspace to run AI-guided text or real-time voice interviews and track your readiness.
              </p>
            </div>
            <ul className="relative space-y-2.5 text-xs text-white/90">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-200" /> Role & seniority customization
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-200" /> Adaptive follow-up prompts
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-200" /> Detailed post-interview reports
              </li>
            </ul>
          </div>

          <Card padding="lg" className="border-0 rounded-none shadow-none md:col-span-7">
            <div className="mb-6">
              <div className="mb-4 inline-flex items-center rounded-xl border border-black/10 bg-white px-2.5 py-1.5 dark:border-white/15 md:hidden">
                <img src="/logo.png" alt="Elyqor" className="h-8 w-auto object-contain" />
              </div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
                NEW WORKSPACE
              </p>
              <h1 className="mt-1 text-2xl font-medium text-ink-900 dark:text-white">Create account</h1>
              <p className="mt-1 text-sm text-ink-500 dark:text-slate-400">
                Start practicing AI-guided interviews in less than a minute.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="Full name"
                id="fullName"
                name="fullName"
                placeholder="Jane Doe"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
                }}
                error={fieldErrors.fullName}
                icon={<User className="h-4 w-4" />}
                required
              />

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
                autoComplete="new-password"
                placeholder="At least 8 characters"
                hint="Minimum 8 characters."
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

              <Button type="submit" loading={submitting} disabled={googlePending} className="w-full" size="lg">
                {submitting ? "Creating account..." : "Create account"}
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
              redirectFrom="/configure"
              disabled={submitting}
              loading={googlePending}
              onError={setError}
            />

            <p className="mt-6 text-center text-sm text-ink-500 dark:text-slate-400">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-brand-600 hover:underline dark:text-brand-300"
              >
                Sign in
              </Link>
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}

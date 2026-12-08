import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";
import { GoogleSignInButton, useGoogleOAuthCallback } from "@/components/auth/GoogleSignInButton";
import { Card } from "@/components/ui/Card";
import { Navbar } from "@/components/layout/Navbar";
import { useAuth } from "@/hooks/useAuth";

export default function Register() {
  const { user } = useAuth();
  const [error, setError] = useState("");
  const [googlePending, setGooglePending] = useState(false);

  useGoogleOAuthCallback({
    redirectTo: "/configure",
    onError: setError,
    onPendingChange: setGooglePending,
  });

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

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

          <Card padding="lg" className="border-0 rounded-none shadow-none md:col-span-7 flex flex-col justify-center">
            <div className="mb-6">
              <div className="mb-4 inline-flex items-center rounded-xl border border-black/10 bg-white px-2.5 py-1.5 dark:border-white/15 md:hidden">
                <img src="/logo.png" alt="Elyqor" className="h-8 w-auto object-contain" />
              </div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
                NEW WORKSPACE
              </p>
              <h1 className="mt-1 text-2xl font-medium text-ink-900 dark:text-white">
                Create account
              </h1>
              <p className="mt-1 text-sm text-ink-500 dark:text-slate-400">
                Create your Elyqor account securely with Google.
              </p>
            </div>

            <div className="mb-5 flex items-start gap-3 rounded-xl border border-black/10 bg-paper-50 p-4 text-sm text-ink-600 dark:border-white/10 dark:bg-navy-950/60 dark:text-slate-300">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium text-ink-900 dark:text-white">
                  Google Sign-In required for new accounts
                </p>
                <p className="text-xs leading-relaxed text-ink-500 dark:text-slate-400">
                  Email and password registration is temporarily disabled. Use your verified Google account below to get started immediately.
                </p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <GoogleSignInButton
              label="Continue with Google"
              redirectFrom="/configure"
              loading={googlePending}
              onError={setError}
            />

            <p className="mt-6 text-center text-sm text-ink-500 dark:text-slate-400">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-brand-600 hover:underline dark:text-brand-300"
              >
                Sign in with email or Google
              </Link>
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}

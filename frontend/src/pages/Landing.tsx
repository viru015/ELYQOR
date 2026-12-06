import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Flag,
  Layers,
  Lightbulb,
  MessageSquareText,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import { Navbar, BrandMark } from "@/components/layout/Navbar";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ScoreRing } from "@/components/ui/Progress";
import { useAuth } from "@/hooks/useAuth";

const FEATURES = [
  {
    icon: SlidersHorizontal,
    title: "Role-tailored sessions",
    description:
      "Configure target job role, seniority, difficulty, duration, and question limit to match the exact interview you are preparing for.",
  },
  {
    icon: MessageSquareText,
    title: "Adaptive follow-up questions",
    description:
      "When your response leaves room to go deeper, MockMate automatically generates contextual follow-ups just like a real interviewer.",
  },
  {
    icon: ClipboardCheck,
    title: "Structured AI scoring",
    description:
      "Receive a deterministic 0–100 score alongside clear strengths, weaknesses, missing concepts, and an example stronger answer.",
  },
  {
    icon: BarChart3,
    title: "Longitudinal progress tracking",
    description:
      "Monitor average scores over time, spot recurring weak skill categories, and review full question-by-question reports.",
  },
];

const STEPS = [
  {
    step: "01",
    icon: Target,
    title: "Set your role & skills",
    description:
      "Create your profile with your target role, experience level, and core skills, then customize a session in seconds.",
  },
  {
    step: "02",
    icon: Compass,
    title: "Practice in a focused room",
    description:
      "Work through opening, technical, behavioral, and adaptive follow-up questions under a realistic session timer.",
  },
  {
    step: "03",
    icon: Layers,
    title: "Review & level up",
    description:
      "Inspect per-question feedback, study stronger example responses, and track score trends across attempts.",
  },
];

const EVALUATION_CRITERIA = [
  {
    name: "Technical correctness",
    detail: "Accuracy of architecture, terminology, edge-case handling, and engineering trade-offs.",
  },
  {
    name: "Relevance to the question",
    detail: "How directly your response addresses the prompt and follows the expected focus areas.",
  },
  {
    name: "Completeness",
    detail: "Coverage of core concepts without leaving critical steps or constraints unaddressed.",
  },
  {
    name: "Clarity of communication",
    detail: "Logical structure (such as STAR for behavioral answers) and concise explanation.",
  },
  {
    name: "Practical understanding",
    detail: "Real-world execution details, measurable outcomes, and production awareness.",
  },
];

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--mm-bg)] text-[var(--mm-text)]">
      <Navbar variant="landing" />

      {/* Genia-inspired Deep Navy Hero */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="hero-radial-glow pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 sm:pt-20 lg:px-8 lg:pb-24 lg:pt-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-400/30 bg-brand-500/15 px-3.5 py-1.5 text-xs font-medium text-brand-200 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-brand-300" aria-hidden="true" />
                AI-powered interview preparation
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                Prepare smarter.{" "}
                <span className="text-brand-200">Interview with confidence.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Practice realistic technical and behavioral interviews tailored to your target role,
                get instant structured AI evaluation on every answer, and track measurable progress
                over time.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button size="lg" asChild className="shadow-glow">
                  <Link to={user ? "/configure" : "/register"}>
                    {user ? "Start new interview" : "Start practicing free"}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                >
                  <Link to={user ? "/dashboard" : "/login"}>
                    {user ? "Open dashboard" : "Sign in"}
                  </Link>
                </Button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  Adaptive follow-up questions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  5-criteria scoring rubric
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  Persistent session reports
                </span>
              </div>
            </div>

            {/* Product Preview Showcase (Sample UI preview — clearly illustrative) */}
            <div className="lg:col-span-6">
              <div className="relative mx-auto max-w-xl rounded-3xl border border-white/15 bg-white p-5 text-slate-900 shadow-elevated dark:border-brand-200/20 dark:bg-[#13182E] dark:text-white sm:p-6">
                <div className="mb-4 flex items-center justify-between border-b border-slate-200/80 pb-3.5 dark:border-white/10">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Sample Session Preview
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Mid-Level Software Engineer · Medium
                    </p>
                  </div>
                  <Badge variant="primary">AI Evaluation</Badge>
                </div>

                <div className="grid items-center gap-5 sm:grid-cols-12">
                  <div className="flex justify-center rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03] sm:col-span-5">
                    <ScoreRing score={78} size={112} strokeWidth={9} />
                  </div>
                  <div className="space-y-3 sm:col-span-7">
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 dark:border-emerald-500/25 dark:bg-emerald-500/10">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        <Flag className="h-3.5 w-3.5" aria-hidden="true" /> What was great
                      </p>
                      <p className="mt-1 text-xs text-emerald-900/85 dark:text-emerald-100/80">
                        Clear architectural breakdown with explicit trade-offs and API boundary design.
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 dark:border-amber-500/25 dark:bg-amber-500/10">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                        <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" /> Level up tip
                      </p>
                      <p className="mt-1 text-xs text-amber-900/85 dark:text-amber-100/80">
                        Quantify latency targets or database indexing impact to strengthen depth.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
                  <span>Question 3 of 8 · Technical</span>
                  <span className="font-medium text-brand-500 dark:text-brand-300">
                    Adaptive follow-up ready
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="primary" className="mb-3">
            Platform Capabilities
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Built for deliberate interview practice
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
            Every workflow connects cleanly from role setup to live practice, structured critique, and long-term analytics.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card transition-colors hover:border-brand-300 dark:border-brand-200/15 dark:bg-[#13182E] dark:hover:border-brand-400/40"
            >
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/20 dark:text-brand-300">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="border-y border-slate-200/80 bg-white py-20 dark:border-white/10 dark:bg-[#101529]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="neutral" className="mb-3">
              Workflow
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              From setup to actionable report in three steps
            </h2>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map(({ step, icon: Icon, title, description }) => (
              <div
                key={step}
                className="relative rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 dark:border-white/10 dark:bg-white/[0.02]"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-white shadow-sm">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-brand-500 dark:text-brand-300">
                    STEP {step}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Evaluation explanation */}
      <section id="evaluation" className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Badge variant="primary" className="mb-3">
              Transparent Rubric
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              How MockMate evaluates every answer
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
              Each submitted answer is scored deterministically on a 0–100 scale across five core
              interview competencies, paired with concrete strengths, missing concepts, and a stronger
              reference example.
            </p>
            <div className="mt-6 rounded-2xl border border-brand-200/80 bg-brand-50/60 p-4 dark:border-brand-400/20 dark:bg-brand-500/10">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-500 dark:text-brand-300" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  Your answers are persisted safely in the backend before evaluation. Even if the AI
                  service is temporarily unavailable, your response is never lost.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:col-span-7">
            {EVALUATION_CRITERIA.map((criterion, idx) => (
              <div
                key={criterion.name}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card dark:border-brand-200/15 dark:bg-[#13182E]"
              >
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-brand-50 font-mono text-xs font-semibold text-brand-600 dark:bg-brand-500/20 dark:text-brand-300">
                    {idx + 1}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {criterion.name}
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {criterion.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-12 text-center text-white shadow-elevated sm:px-12">
          <div className="hero-radial-glow pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready for your next mock interview?
            </h2>
            <p className="mt-3 text-sm text-slate-300 sm:text-base">
              Configure a tailored session in under a minute and get immediate feedback on your answers.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to={user ? "/configure" : "/register"}>
                  {user ? "Configure interview" : "Create free account"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              {!user && (
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                >
                  <Link to="/login">Sign in</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200/80 bg-white py-8 dark:border-white/10 dark:bg-navy-950">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-navy-900 px-2.5 py-1">
              <BrandMark size="sm" />
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              AI-powered interview practice & evaluation
            </span>
          </div>
          <div className="flex items-center gap-6 text-xs text-slate-500 dark:text-slate-400">
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-slate-900 dark:hover:text-white">
              Register
            </Link>
            <a href="#evaluation" className="hover:text-slate-900 dark:hover:text-white">
              Evaluation rubric
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

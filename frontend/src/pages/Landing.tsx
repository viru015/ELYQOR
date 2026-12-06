import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Flag,
  Layers,
  Lightbulb,
  Mic,
  MessageSquareText,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import { Navbar, BrandMark } from "@/components/layout/Navbar";
import { Button, cn } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ScoreRing } from "@/components/ui/Progress";
import { useAuth } from "@/hooks/useAuth";

type ShowcaseTab = "text" | "voice" | "report";

const CAPABILITIES = [
  {
    code: "01",
    icon: SlidersHorizontal,
    title: "Role-tailored sessions",
    description:
      "Configure target job role, seniority, category focus, duration, and question limit to match the exact interview loop.",
  },
  {
    code: "02",
    icon: MessageSquareText,
    title: "Contextual follow-up probing",
    description:
      "When an answer leaves technical depth on the table, MockMate generates a direct follow-up question in real time.",
  },
  {
    code: "03",
    icon: ClipboardCheck,
    title: "Structured 5-criteria evaluation",
    description:
      "Receive a deterministic 0–100 score alongside strengths, gaps, missing concepts, and an example stronger answer.",
  },
  {
    code: "04",
    icon: BarChart3,
    title: "Longitudinal performance tracking",
    description:
      "Track score trends across attempts, isolate recurring weak topics, and inspect question-by-question reports.",
  },
];

const WORKFLOW_STEPS = [
  {
    index: "1.0 — CONFIGURE",
    headingPrimary: "Tailor every loop",
    headingMuted: "before the timer starts",
    description:
      "Select Written Text or Real-Time Voice mode, set your target role and seniority, and pull profile skills straight into prompt generation.",
    items: [
      { code: "1.1", label: "Role, experience & difficulty calibration" },
      { code: "1.2", label: "Technical, behavioral, HR & balanced mixes" },
      { code: "1.3", label: "Profile skills synced automatically to prompts" },
    ],
  },
  {
    index: "2.0 — INTERVIEW",
    headingPrimary: "Practice live with text",
    headingMuted: "or conversational voice",
    description:
      "Write structured answers under a live session timer or converse naturally in Gemini Live Voice Studio with a local webcam preview and AI speaking orb.",
    items: [
      { code: "2.1", label: "Adaptive follow-up questions on weak spots" },
      { code: "2.2", label: "Real-time AI interviewer orb & live captions" },
      { code: "2.3", label: "Local-only candidate camera preview" },
    ],
  },
  {
    index: "3.0 — EVALUATE & TRACK",
    headingPrimary: "Turn every answer into",
    headingMuted: "targeted preparation",
    description:
      "Inspect dimension-by-dimension breakdowns, recommended study topics, side-by-side history comparisons, and monthly progress curves.",
    items: [
      { code: "3.1", label: "Per-question evaluation across 5 criteria" },
      { code: "3.2", label: "Missing concepts & actionable study plan" },
      { code: "3.3", label: "Side-by-side session score comparison" },
    ],
  },
];

export default function Landing() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("text");

  return (
    <div className="min-h-screen flex flex-col bg-[var(--mm-bg)] text-[var(--mm-text)]">
      <Navbar variant="landing" />

      {/* Cofounder-inspired Vivid Sky-Cerulean Hero */}
      <section className="cofounder-sky-band relative overflow-hidden text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,255,255,0.22),transparent_65%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent to-[#F5F5F3]/20 dark:to-[#0B0E15]/40"
        />

        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:px-8 lg:pb-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/30 bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI-powered interview preparation</span>
              <span className="opacity-50">·</span>
              <span className="font-mono text-[11px] opacity-90">Text + Real-Time Voice</span>
            </div>

            <h1 className="text-4xl font-medium tracking-[-0.03em] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.12)] sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
              Prepare smarter.{" "}
              <span className="text-white/80">Interview with confidence.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
              Practice realistic technical and behavioral interviews tailored to your target role,
              get instant structured AI evaluation on every answer, and track measurable progress
              over time.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button
                size="lg"
                asChild
                className="w-full bg-white text-ink-950 shadow-elevated hover:bg-paper-100 dark:bg-white dark:text-ink-950 sm:w-auto"
              >
                <Link to={user ? "/configure" : "/register"}>
                  {user ? "Start new interview" : "Start practicing free"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="w-full border-white/30 bg-white/15 text-white backdrop-blur-md hover:border-white/50 hover:bg-white/25 hover:text-white dark:border-white/30 dark:bg-white/15 dark:text-white sm:w-auto"
              >
                <Link to={user ? "/dashboard" : "/login"}>
                  {user ? "Open dashboard" : "Sign in"}
                </Link>
              </Button>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/90">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
                Adaptive follow-up questions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
                5-criteria scoring rubric
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
                Local-only camera + AI orb studio
              </span>
            </div>
          </div>

          {/* Interactive Product OS Preview Window (Cofounder signature frame) */}
          <div className="mx-auto mt-12 max-w-5xl rounded-2xl border border-white/35 bg-white/20 p-2 shadow-elevated backdrop-blur-md sm:p-3">
            <div className="overflow-hidden rounded-xl border border-black/10 bg-white text-ink-900 dark:border-white/15 dark:bg-navy-900 dark:text-paper-100">
              {/* Top Window Bar + Interactive Mode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 bg-paper-50 px-4 py-2.5 dark:border-white/10 dark:bg-navy-950/60">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" aria-hidden="true" />
                  <span className="ml-2 font-mono text-[11px] text-ink-500 dark:text-slate-400">
                    SAMPLE PREVIEW · MOCKMATE STUDIO
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-black/10 bg-white p-0.5 dark:border-white/10 dark:bg-navy-900">
                  {(
                    [
                      { id: "text", label: "01 Text Room" },
                      { id: "voice", label: "02 Voice & Camera" },
                      { id: "report", label: "03 Report" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={cn(
                        "rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors",
                        activeTab === t.id
                          ? "bg-ink-900 text-white dark:bg-brand-500"
                          : "text-ink-500 hover:text-ink-900 dark:text-slate-400 dark:hover:text-white",
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dotted Canvas Showcase Body */}
              <div className="bg-dot-canvas p-5 sm:p-7">
                {activeTab === "text" && (
                  <div className="grid items-center gap-5 md:grid-cols-12">
                    <div className="flex flex-col items-center justify-center rounded-xl border border-black/10 bg-white p-5 shadow-card dark:border-white/10 dark:bg-navy-950 md:col-span-4">
                      <ScoreRing score={84} size={112} strokeWidth={9} />
                      <p className="mt-2 font-mono text-[11px] text-ink-500 dark:text-slate-400">
                        Q1 / 5 · TECHNICAL
                      </p>
                    </div>
                    <div className="space-y-3 md:col-span-8">
                      <div className="rounded-xl border border-black/10 bg-white p-4 shadow-card dark:border-white/10 dark:bg-navy-950">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-ink-400">ADAPTIVE PROMPT</span>
                          <Badge variant="primary">Follow-up ready</Badge>
                        </div>
                        <p className="mt-1.5 text-sm font-medium text-ink-900 dark:text-white">
                          How would you isolate idempotency failures between your PostgreSQL ledger and payment webhook queue?
                        </p>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/80 p-3.5 dark:border-emerald-500/25 dark:bg-emerald-500/10">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                            <Flag className="h-3.5 w-3.5" aria-hidden="true" /> What was great
                          </p>
                          <p className="mt-1 text-xs text-emerald-900/85 dark:text-emerald-100/85">
                            Clear transactional outbox design with explicit lock-ordering guarantees.
                          </p>
                        </div>
                        <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 p-3.5 dark:border-amber-500/25 dark:bg-amber-500/10">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" /> Level up tip
                          </p>
                          <p className="mt-1 text-xs text-amber-900/85 dark:text-amber-100/85">
                            Quantify p99 tail latency budgets and dead-letter replay bounds.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "voice" && (
                  <div className="grid items-center gap-5 md:grid-cols-12">
                    <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-navy-950 p-6 text-white md:col-span-7">
                      <div className="relative flex h-28 w-28 items-center justify-center rounded-full border border-sky-300/60 bg-gradient-to-br from-brand-400 via-brand-500 to-brand-700 shadow-glow">
                        <span className="font-mono text-[10px] uppercase tracking-widest text-white">
                          Speaking
                        </span>
                      </div>
                      <p className="mt-4 text-sm font-medium text-white">MockMate Voice Interviewer</p>
                      <p className="mt-0.5 font-mono text-[11px] text-brand-200">
                        Gemini Live Free Tier · Synchronized orb
                      </p>
                    </div>
                    <div className="space-y-3 md:col-span-5">
                      <div className="rounded-xl border border-black/10 bg-white p-4 shadow-card dark:border-white/10 dark:bg-navy-950">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <Camera className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                            Candidate camera
                          </span>
                          <Badge variant="success">Local only</Badge>
                        </div>
                        <p className="mt-2 text-xs text-ink-500 dark:text-slate-400">
                          Persistent local webcam preview remains private in your browser throughout the session.
                        </p>
                      </div>
                      <div className="rounded-xl border border-black/10 bg-white p-4 shadow-card dark:border-white/10 dark:bg-navy-950">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <Mic className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                            Live captions & turn state
                          </span>
                          <span className="font-mono text-[11px] text-ink-400">00:14:22</span>
                        </div>
                        <p className="mt-2 text-xs text-ink-500 dark:text-slate-400">
                          Full spoken turns are saved and evaluated into structured reports on completion.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "report" && (
                  <div className="grid gap-4 md:grid-cols-12">
                    <div className="rounded-xl border border-black/10 bg-white p-4 shadow-card dark:border-white/10 dark:bg-navy-950 md:col-span-5">
                      <p className="font-mono text-[11px] text-ink-400">OVERALL READINESS</p>
                      <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-ink-900 dark:text-white">
                        82.4 <span className="text-sm font-normal text-ink-400">/ 100</span>
                      </p>
                      <div className="mt-4 space-y-2 text-xs">
                        {[
                          ["Technical correctness", 86],
                          ["System completeness", 80],
                          ["Communication clarity", 84],
                        ].map(([lbl, pct]) => (
                          <div key={String(lbl)} className="space-y-1">
                            <div className="flex justify-between">
                              <span className="text-ink-600 dark:text-slate-300">{lbl}</span>
                              <span className="font-mono font-medium tabular-nums">{pct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-paper-200 dark:bg-white/10">
                              <div
                                className="h-full rounded-full bg-brand-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-xl border border-black/10 bg-white p-4 shadow-card dark:border-white/10 dark:bg-navy-950 md:col-span-7">
                      <p className="font-mono text-[11px] text-ink-400">STUDY TOPICS & PLAN</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {[
                          "CAP theorem",
                          "Idempotency keys",
                          "p99 tail latency",
                          "Read-replica lag",
                        ].map((topic) => (
                          <Badge key={topic} variant="primary">
                            {topic}
                          </Badge>
                        ))}
                      </div>
                      <ul className="mt-4 space-y-2 text-xs text-ink-600 dark:text-slate-300">
                        <li>• Practice quantifying throughput & recovery SLOs in opening answers.</li>
                        <li>• Compare Read Committed vs Serializable trade-offs with concrete retry loops.</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Strip (Warm Paper Canvas) */}
      <section id="features" className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-wider text-ink-400">
            PLATFORM CAPABILITIES
          </p>
          <h2 className="mt-2 text-3xl font-medium tracking-[-0.025em] text-ink-900 dark:text-white sm:text-4xl">
            Built for deliberate interview practice{" "}
            <span className="text-ink-500 dark:text-slate-400">
              across written and spoken formats.
            </span>
          </h2>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map(({ code, icon: Icon, title, description }) => (
            <div
              key={title}
              className="group rounded-2xl border border-black/10 bg-white p-6 shadow-card transition-all duration-150 hover:-translate-y-px hover:border-black/20 hover:shadow-elevated dark:border-white/10 dark:bg-navy-900 dark:hover:border-brand-400/35"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/10 bg-paper-50 text-ink-900 dark:border-white/10 dark:bg-white/5 dark:text-brand-300">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-mono text-xs text-ink-400">{code}</span>
              </div>
              <h3 className="text-base font-medium text-ink-900 dark:text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-500 dark:text-slate-400">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Alternating Editorial Product Workflow (Cofounder 1.0 / 2.0 / 3.0 rhythm) */}
      <section
        id="how-it-works"
        className="border-y border-black/10 bg-white py-20 dark:border-white/10 dark:bg-navy-900"
      >
        <div className="mx-auto max-w-6xl space-y-20 px-4 sm:px-6 lg:px-8">
          {WORKFLOW_STEPS.map((step, idx) => (
            <div
              key={step.index}
              className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14"
            >
              <div className={cn("lg:col-span-5", idx % 2 === 1 && "lg:order-2")}>
                <p className="font-mono text-xs uppercase tracking-wider text-ink-400">
                  {step.index}
                </p>
                <h3 className="mt-2.5 text-2xl font-medium tracking-[-0.025em] text-ink-900 dark:text-white sm:text-3xl">
                  {step.headingPrimary}{" "}
                  <span className="text-ink-500 dark:text-slate-400">{step.headingMuted}</span>
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-500 dark:text-slate-400">
                  {step.description}
                </p>
                <div className="mt-6 space-y-2">
                  {step.items.map((item) => (
                    <div
                      key={item.code}
                      className="flex items-center justify-between gap-3 rounded-xl border border-black/10 bg-paper-50 px-3.5 py-2.5 text-xs shadow-card dark:border-white/10 dark:bg-navy-950/70"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-ink-400">{item.code}</span>
                        <span className="font-medium text-ink-900 dark:text-paper-100">
                          {item.label}
                        </span>
                      </div>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                    </div>
                  ))}
                </div>
              </div>

              <div className={cn("lg:col-span-7", idx % 2 === 1 && "lg:order-1")}>
                <div className="bg-dot-canvas rounded-2xl border border-black/10 p-6 shadow-card dark:border-white/10 sm:p-8">
                  {idx === 0 && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      {[
                        { stage: "Role target", status: "1/1", val: "Backend Engineer" },
                        { stage: "Focus category", status: "1/1", val: "Technical Depth" },
                        { stage: "Session mode", status: "READY", val: "Text or Voice" },
                      ].map((card) => (
                        <div
                          key={card.stage}
                          className="rounded-xl border border-black/10 bg-white p-3.5 shadow-card dark:border-white/10 dark:bg-navy-950"
                        >
                          <div className="flex items-center justify-between font-mono text-[10px] text-ink-400">
                            <span>{card.stage}</span>
                            <span className="text-brand-600 dark:text-brand-300">{card.status}</span>
                          </div>
                          <p className="mt-2 text-xs font-semibold text-ink-900 dark:text-white">
                            {card.val}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {idx === 1 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-black/10 bg-white p-4 shadow-card dark:border-white/10 dark:bg-navy-950">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <Compass className="h-3.5 w-3.5 text-brand-500" /> AI Orb State
                          </span>
                          <Badge variant="primary">Listening</Badge>
                        </div>
                        <p className="mt-2 font-mono text-[11px] text-ink-500 dark:text-slate-400">
                          Synced cleanly to live audio levels & turn events.
                        </p>
                      </div>
                      <div className="rounded-xl border border-black/10 bg-white p-4 shadow-card dark:border-white/10 dark:bg-navy-950">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <Camera className="h-3.5 w-3.5 text-emerald-500" /> Local Webcam
                          </span>
                          <Badge variant="success">Private</Badge>
                        </div>
                        <p className="mt-2 font-mono text-[11px] text-ink-500 dark:text-slate-400">
                          Persistent preview stays local until ended.
                        </p>
                      </div>
                    </div>
                  )}

                  {idx === 2 && (
                    <div className="rounded-xl border border-black/10 bg-white p-4 shadow-card dark:border-white/10 dark:bg-navy-950">
                      <div className="flex items-center justify-between border-b border-black/10 pb-3 dark:border-white/10">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-900 dark:text-white">
                          <Layers className="h-3.5 w-3.5 text-brand-500" /> Session Comparison
                        </span>
                        <Badge variant="success">+14.2 pts improvement</Badge>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-lg bg-paper-100 p-3 dark:bg-white/5">
                          <p className="font-mono text-[10px] text-ink-400">ATTEMPT 01</p>
                          <p className="mt-1 font-mono text-lg font-semibold text-ink-900 dark:text-white">
                            68.0
                          </p>
                        </div>
                        <div className="rounded-lg bg-brand-50 p-3 dark:bg-brand-500/15">
                          <p className="font-mono text-[10px] text-brand-700 dark:text-brand-200">
                            ATTEMPT 02
                          </p>
                          <p className="mt-1 font-mono text-lg font-semibold text-brand-700 dark:text-white">
                            82.2
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Evaluation Rubric Section + Editorial Paper Footer */}
      <section id="evaluation" className="bg-grid-paper mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-black/10 bg-white p-8 shadow-elevated dark:border-white/10 dark:bg-navy-900 sm:p-10">
          <div className="flex flex-col justify-between gap-6 border-b border-black/10 pb-8 dark:border-white/10 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs uppercase tracking-wider text-ink-400">
                SCORING RUBRIC
              </p>
              <h2 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-ink-900 dark:text-white sm:text-3xl">
                Consistent, reproducible evaluation{" "}
                <span className="text-ink-500 dark:text-slate-400">across five core signals.</span>
              </h2>
            </div>
            <Button size="lg" asChild>
              <Link to={user ? "/configure" : "/register"}>
                <Target className="h-4 w-4" aria-hidden="true" />
                {user ? "Launch practice session" : "Create free account"}
              </Link>
            </Button>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Technical correctness", "Architecture, edge cases & accuracy"],
              ["Relevance", "Directness to the prompt focus"],
              ["Completeness", "No critical steps omitted"],
              ["Clarity", "Logical or STAR structure"],
              ["Practical depth", "Measurable metrics & trade-offs"],
            ].map(([name, detail], i) => (
              <div
                key={name}
                className="rounded-xl border border-black/10 bg-paper-50 p-4 dark:border-white/10 dark:bg-navy-950/60"
              >
                <span className="font-mono text-[11px] text-ink-400">0{i + 1}</span>
                <p className="mt-2 text-sm font-medium text-ink-900 dark:text-white">{name}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-500 dark:text-slate-400">
                  {detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-black/10 bg-white px-4 py-8 dark:border-white/10 dark:bg-navy-900 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <BrandMark size="sm" />
          <p className="font-mono text-xs text-ink-400">
            MockMate · AI-Powered Mock Interview Platform
          </p>
        </div>
      </footer>
    </div>
  );
}

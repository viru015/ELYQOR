import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  BarChart2,
  BookOpen,
  ChevronLeft,
  Flag,
  Lightbulb,
  Printer,
  RotateCcw,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { AccordionCard } from "@/components/ui/Accordion";
import { Badge, getScoreRating } from "@/components/ui/Badge";
import { ProgressBar, QuestionSegmentBar, ScoreRing } from "@/components/ui/Progress";
import { ErrorBanner, PageLoader } from "@/components/ui/States";
import { EvaluationPanel } from "@/components/evaluation/EvaluationPanel";
import { apiGetReport, apiGetVoiceTranscript, extractMessage } from "@/hooks/useAuth";
import type { EvaluationCriteria, InterviewReport, QuestionReport, VoiceTranscriptEntry } from "@/types";

export default function Report() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState<VoiceTranscriptEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const data = await apiGetReport(id);
      setReport(data);
      if (data.interviewMode === "VOICE") {
        const transcript = await apiGetVoiceTranscript(id).catch(() => []);
        setVoiceTranscript(transcript);
      }
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (loading) {
    return (
      <AppShell maxWidth="5xl">
        <PageLoader message="Loading interview report..." />
      </AppShell>
    );
  }

  if (error || !report) {
    return (
      <AppShell maxWidth="5xl">
        <ErrorBanner
          title="Could not load report"
          message={error || "Report not available."}
          onRetry={loadReport}
          className="mb-4"
        />
        <Button variant="outline" onClick={() => navigate("/dashboard")}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Back to dashboard
        </Button>
      </AppShell>
    );
  }

  const questions = report.questions ?? [];
  const weakAreas = Array.from(new Set(report.weakAreas ?? []));
  const allStrengths = Array.from(new Set(questions.flatMap((q) => q.strengths ?? [])));
  const allWeaknesses = Array.from(new Set(questions.flatMap((q) => q.weaknesses ?? [])));
  const studyTopics = Array.from(
    new Set([
      ...(report.studyTopics ?? []),
      ...questions.flatMap((q) => q.missingConcepts ?? []),
    ]),
  );
  const recommendations = Array.from(
    new Set([
      ...(report.improvementPlan ?? []),
      ...(report.recommendations ?? []),
      ...questions.flatMap((q) => q.improvements ?? []),
    ]),
  );

  const dimensionConfig: Array<{ keys: Array<keyof EvaluationCriteria>; label: string }> = [
    { keys: ["technicalCorrectness", "correctness"], label: "Technical correctness" },
    { keys: ["practical_understanding", "conceptualUnderstanding"], label: "Conceptual understanding" },
    { keys: ["communicationClarity", "clarity"], label: "Communication & clarity" },
    { keys: ["completeness"], label: "Completeness" },
    { keys: ["relevance"], label: "Relevance" },
  ];
  const dimensionAverages = dimensionConfig
    .map((cfg) => {
      const vals = questions
        .map((q) => {
          for (const k of cfg.keys) {
            const raw = q.criteria?.[k];
            if (typeof raw === "number" && Number.isFinite(raw)) {
              return raw <= 5 ? (raw / 5) * 100 : raw;
            }
          }
          return null;
        })
        .filter((v): v is number => v !== null);
      if (vals.length === 0) return null;
      const avg = vals.reduce((acc, v) => acc + v, 0) / vals.length;
      return { label: cfg.label, avgPct: Math.round(avg) };
    })
    .filter((v): v is { label: string; avgPct: number } => v !== null);

  return (
    <AppShell maxWidth="5xl">
      {/* Breadcrumb & Header (Genia Interview Session Details layout) */}
      <div className="mb-6 space-y-3">
        <nav aria-label="Breadcrumb" className="no-print flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link to="/dashboard" className="hover:text-slate-900 dark:hover:text-white">
            Dashboard
          </Link>
          <span>/</span>
          <Link to="/history" className="hover:text-slate-900 dark:hover:text-white">
            History
          </Link>
          <span>/</span>
          <span className="truncate font-medium text-slate-700 dark:text-slate-200">
            {report.jobRole}
          </span>
        </nav>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
              EVALUATION REPORT
            </p>
            <h1 className="mt-1 text-2xl font-medium tracking-[-0.025em] text-ink-900 dark:text-white sm:text-3xl">
              Interview report
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-500 dark:text-slate-400">
              <span>
                {report.jobRole} · {report.experienceLevel} · {report.difficulty}
                {report.completedAt
                  ? ` · Completed ${new Date(report.completedAt).toLocaleDateString()}`
                  : ""}
              </span>
              {report.interviewMode === "VOICE" && (
                <Badge variant="primary">Voice Interview</Badge>
              )}
            </div>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2.5">
            <Button variant="outline" size="sm" onClick={() => navigate("/dashboard")} className="rounded-full border-black/15 px-4 dark:border-white/15">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Back to dashboard
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()} className="rounded-full border-black/15 px-4 dark:border-white/15">
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print
            </Button>
            <Button
              size="sm"
              asChild
              className="rounded-full bg-[#111111] px-4 text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
            >
              <Link
                to="/configure"
                state={{
                  prefillRole: report.jobRole,
                  prefillLevel: report.experienceLevel,
                  prefillDifficulty: report.difficulty,
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Practice again
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {/* Session Metadata Accordion */}
        <AccordionCard
          title="General Information"
          subtitle="Session parameters and timeline"
          defaultOpen={false}
        >
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Job role</dt>
              <dd className="mt-1 font-semibold text-slate-900 dark:text-white">{report.jobRole}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Experience / Difficulty</dt>
              <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                {report.experienceLevel} · {report.difficulty}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Created at</dt>
              <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                {new Date(report.createdAt).toLocaleString()}
              </dd>
            </div>
          </dl>
        </AccordionCard>

        {/* Interview Summary Accordion */}
        <AccordionCard
          title="Interview Summary"
          subtitle={`${report.answeredQuestions} of ${report.totalQuestions} questions evaluated`}
          defaultOpen
        >
          <div className="space-y-6">
            <div className="grid items-center gap-6 md:grid-cols-12">
              <div className="flex justify-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 dark:border-white/10 dark:bg-white/[0.02] md:col-span-4">
                <ScoreRing score={report.overallScore} size={132} strokeWidth={10} />
              </div>

              <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 dark:border-white/10 dark:bg-white/[0.02] md:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Completion coverage
                    </p>
                    <p className="mt-1 tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                      {report.answeredQuestions}{" "}
                      <span className="text-sm font-normal text-slate-500">
                        / {report.totalQuestions} answered
                      </span>
                    </p>
                  </div>
                  <Badge variant={getScoreRating(report.overallScore).variant}>
                    {report.overallScore != null ? `${report.overallScore.toFixed(1)} / 100` : "No score"}
                  </Badge>
                </div>

                <QuestionSegmentBar
                  scores={questions.map((q, idx) => ({
                    label: `Q${idx + 1}`,
                    score: q.score,
                  }))}
                />
              </div>
            </div>

            {dimensionAverages.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-white/10 dark:bg-navy-900/60">
                <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <BarChart2 className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                  Dimension-wise scoring
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {dimensionAverages.map((d) => (
                    <div key={d.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-300">{d.label}</span>
                        <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                          {d.avgPct}%
                        </span>
                      </div>
                      <ProgressBar value={d.avgPct} max={100} label={d.label} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(allStrengths.length > 0 || allWeaknesses.length > 0) && (
              <div className="grid gap-4 md:grid-cols-2">
                {allStrengths.length > 0 && (
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/[0.08]">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      Key strengths
                    </p>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-emerald-950/90 dark:text-emerald-100/85">
                      {allStrengths.slice(0, 5).map((s, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {allWeaknesses.length > 0 && (
                  <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-4 dark:border-rose-500/25 dark:bg-rose-500/[0.07]">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-900 dark:text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      Recurring weaknesses
                    </p>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-rose-950/90 dark:text-rose-100/85">
                      {allWeaknesses.slice(0, 5).map((w, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {(weakAreas.length > 0 || studyTopics.length > 0 || recommendations.length > 0) && (
              <div className="grid gap-4 md:grid-cols-2">
                {(weakAreas.length > 0 || studyTopics.length > 0) && (
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-500/25 dark:bg-amber-500/[0.08]">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      Recommended study topics
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {weakAreas.map((area) => (
                        <Badge key={`w-${area}`} variant="warning" className="capitalize">
                          {area.replace(/_/g, " ")}
                        </Badge>
                      ))}
                      {studyTopics.map((topic) => (
                        <Badge key={`t-${topic}`} variant="primary">
                          {topic}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {recommendations.length > 0 && (
                  <div className="rounded-xl border border-brand-200/80 bg-brand-50/50 p-4 dark:border-brand-400/20 dark:bg-brand-500/10">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-200">
                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                      Study recommendations & improvement plan
                    </p>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      {recommendations.slice(0, 6).map((rec, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </AccordionCard>

        {/* Full Voice Transcript (when interviewMode === VOICE) */}
        {voiceTranscript.length > 0 && (
          <AccordionCard
            title="Full Voice Transcript"
            subtitle={`${voiceTranscript.length} recorded speech turns`}
            defaultOpen={false}
          >
            <div className="space-y-2.5 text-sm">
              {voiceTranscript.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/[0.02]"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <Badge variant={entry.speaker === "AI" ? "primary" : "success"}>
                      {entry.speaker === "AI" ? "AI Interviewer" : "Candidate"}
                    </Badge>
                    {entry.spokenAt && (
                      <span className="text-[11px] text-slate-400">
                        {new Date(entry.spokenAt).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                  <p className="leading-relaxed text-slate-700 dark:text-slate-200">
                    {entry.transcriptText}
                  </p>
                </div>
              ))}
            </div>
          </AccordionCard>
        )}

        {/* Question-by-question breakdown */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Question-by-question feedback
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {questions.length} question{questions.length === 1 ? "" : "s"}
            </span>
          </div>

          {questions.map((q: QuestionReport, idx: number) => {
            const rating = getScoreRating(q.score);
            return (
              <AccordionCard
                key={q.questionId}
                title={`Question ${idx + 1}: ${q.questionType.replace(/_/g, " ")}`}
                subtitle={q.questionText}
                defaultOpen
                rightSlot={
                  <div className="flex items-center gap-2">
                    {q.followUp && <Badge variant="primary">Follow-up</Badge>}
                    {q.score != null ? (
                      <Badge variant={rating.variant} className="tabular-nums">
                        {q.score.toFixed(1)} / 100
                      </Badge>
                    ) : (
                      <Badge variant="neutral">
                        {q.answerText ? "Not evaluated" : "Not answered"}
                      </Badge>
                    )}
                  </div>
                }
              >
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.02]">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Question
                    </p>
                    <p className="mt-1 text-sm font-medium leading-relaxed text-slate-900 dark:text-white">
                      {q.questionText}
                    </p>
                  </div>

                  {q.answerText ? (
                    <>
                      <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-white/10 dark:bg-navy-900/60">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Your answer
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                          {q.answerText}
                        </p>
                      </div>

                      <EvaluationPanel
                        compact
                        data={{
                          score: q.score,
                          feedback: q.feedback,
                          strengths: q.strengths,
                          weaknesses: q.weaknesses,
                          missingConcepts: q.missingConcepts,
                          improvements: q.improvements,
                          betterExample: q.betterExample,
                          evaluationStatus: q.evaluationStatus ?? (q.score == null ? "FAILED" : "COMPLETED"),
                          criteria: q.criteria,
                        }}
                      />
                    </>
                  ) : (
                    <p className="text-xs italic text-slate-500 dark:text-slate-400">
                      This question was not answered before the interview ended.
                    </p>
                  )}
                </div>
              </AccordionCard>
            );
          })}
        </section>
      </div>
    </AppShell>
  );
}

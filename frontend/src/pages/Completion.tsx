import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  PlusCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge, getStatusBadge } from "@/components/ui/Badge";
import { ScoreRing } from "@/components/ui/Progress";
import { ErrorBanner, PageLoader } from "@/components/ui/States";
import { apiEndInterview, apiGetInterview, apiGetReport, extractMessage } from "@/hooks/useAuth";
import type { Interview, InterviewReport } from "@/types";

export default function Completion() {
  const { id } = useParams<{ id: string }>();
  const [interview, setInterview] = useState<Interview | null>(null);
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCompletion = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      let iv = await apiGetInterview(id);
      if (iv.status !== "COMPLETED") {
        iv = await apiEndInterview(id);
      }
      setInterview(iv);
      const rep = await apiGetReport(id).catch(() => null);
      setReport(rep);
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCompletion();
  }, [loadCompletion]);

  if (loading) {
    return (
      <AppShell maxWidth="4xl">
        <PageLoader message="Finalizing interview results..." />
      </AppShell>
    );
  }

  if (error || !interview) {
    return (
      <AppShell maxWidth="4xl">
        <ErrorBanner
          title="Could not load completion summary"
          message={error || "Interview not found."}
          onRetry={loadCompletion}
          className="mb-4"
        />
        <Button variant="outline" asChild>
          <Link to="/dashboard">Back to dashboard</Link>
        </Button>
      </AppShell>
    );
  }

  const statusInfo = getStatusBadge(interview.status);

  return (
    <AppShell maxWidth="4xl">
      <Card padding="lg" className="overflow-hidden border-black/10 bg-white/90 backdrop-blur-sm dark:border-white/10 dark:bg-navy-900/90">
        <CardContent className="space-y-8">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Award className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
              <Badge variant={statusInfo.variant}>
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                {statusInfo.label}
              </Badge>
              {interview.interviewMode === "VOICE" && (
                <Badge variant="primary">Real-Time Voice</Badge>
              )}
            </div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
              SESSION COMPLETE
            </p>
            <h1 className="mt-1 text-2xl font-medium tracking-[-0.025em] text-ink-900 dark:text-white sm:text-3xl">
              Interview complete
            </h1>
            <p className="mt-2 max-w-lg text-sm text-ink-500 dark:text-slate-300">
              Your answers for <strong className="text-slate-900 dark:text-white">{interview.jobRole}</strong>{" "}
              ({interview.experienceLevel} · {interview.difficulty}) have been evaluated and saved.
            </p>
          </div>

          <div className="grid items-center gap-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 dark:border-white/10 dark:bg-white/[0.03] sm:grid-cols-12">
            <div className="flex justify-center sm:col-span-5">
              <ScoreRing score={interview.overallScore} size={140} strokeWidth={11} />
            </div>

            <dl className="grid gap-4 sm:col-span-7 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-white/10 dark:bg-[#13182E]">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                  Configured duration
                </dt>
                <dd className="mt-1.5 tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                  {interview.durationMinutes} min
                </dd>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-white/10 dark:bg-[#13182E]">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Layers className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                  Questions answered
                </dt>
                <dd className="mt-1.5 tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                  {report ? `${report.answeredQuestions} / ${report.totalQuestions}` : `${interview.maxQuestions} max`}
                </dd>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-white/10 dark:bg-[#13182E] sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Session completed
                </dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {interview.completedAt
                    ? new Date(interview.completedAt).toLocaleString()
                    : new Date(interview.createdAt).toLocaleString()}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              size="lg"
              asChild
              className="rounded-full bg-[#111111] px-6 text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
            >
              <Link to={`/report/${id}`}>
                <FileText className="h-4 w-4" aria-hidden="true" />
                View detailed report
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button variant="secondary" size="lg" asChild className="rounded-full px-5">
              <Link to="/configure">
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Start another interview
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild className="rounded-full border-black/15 px-5 dark:border-white/15">
              <Link to="/dashboard">Back to dashboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}

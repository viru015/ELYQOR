import { AlertTriangle, Flag, Lightbulb, Sparkles, BookOpen, ShieldAlert } from "lucide-react";
import { Badge, getScoreRating } from "@/components/ui/Badge";
import { ScoreRing } from "@/components/ui/Progress";

export interface EvaluationData {
  score?: number | null;
  feedback?: string | null;
  strengths?: string[];
  weaknesses?: string[];
  missingConcepts?: string[];
  improvements?: string[];
  betterExample?: string | null;
  evaluationStatus?: string;
}

export function EvaluationPanel({
  data,
  compact = false,
}: {
  data: EvaluationData;
  compact?: boolean;
}) {
  const isFailed = data.evaluationStatus === "FAILED";
  const rating = getScoreRating(data.score);
  const strengths = data.strengths ?? [];
  const weaknesses = data.weaknesses ?? [];
  const missingConcepts = data.missingConcepts ?? [];
  const improvements = data.improvements ?? [];

  if (isFailed) {
    return (
      <div
        role="status"
        className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">Answer saved, AI evaluation unavailable</p>
            <p className="mt-1 text-xs text-amber-800/90 dark:text-amber-200/80">
              Your answer was safely stored, but the AI evaluator could not score it right now. You can continue or review your session in reports.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Answer Score
            </span>
            <Badge variant={rating.variant}>{rating.label}</Badge>
          </div>
          {data.feedback ? (
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{data.feedback}</p>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Structured breakdown across strengths, gaps, and suggested improvements.
            </p>
          )}
        </div>
        {!compact ? (
          <div className="shrink-0 self-center sm:self-auto">
            <ScoreRing score={data.score} size={96} strokeWidth={8} showBadge={false} />
          </div>
        ) : (
          <div className="shrink-0 text-left sm:text-right">
            <span className="tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {data.score != null ? data.score.toFixed(1) : "—"}
            </span>
            <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">/ 100</span>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/[0.08]">
          <div className="mb-2.5 flex items-center gap-2">
            <Flag className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">
              What was great
            </h4>
          </div>
          {strengths.length > 0 ? (
            <ul className="space-y-1.5 text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-100/85">
              {strengths.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-emerald-800/70 dark:text-emerald-200/70">No specific strengths listed.</p>
          )}
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-500/25 dark:bg-amber-500/[0.08]">
          <div className="mb-2.5 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
              Suggested improvements
            </h4>
          </div>
          {improvements.length > 0 ? (
            <ul className="space-y-1.5 text-xs leading-relaxed text-amber-950/90 dark:text-amber-100/85">
              {improvements.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-amber-900/70 dark:text-amber-200/70">No improvement tips listed.</p>
          )}
        </div>
      </div>

      {(weaknesses.length > 0 || missingConcepts.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {weaknesses.length > 0 && (
            <div className="rounded-xl border border-slate-200/90 bg-white p-4 dark:border-white/10 dark:bg-navy-900/60">
              <div className="mb-2 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-500 dark:text-rose-400" aria-hidden="true" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Weaknesses
                </h4>
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {weaknesses.map((w, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {missingConcepts.length > 0 && (
            <div className="rounded-xl border border-slate-200/90 bg-white p-4 dark:border-white/10 dark:bg-navy-900/60">
              <div className="mb-2 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-brand-500 dark:text-brand-300" aria-hidden="true" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Missing concepts
                </h4>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {missingConcepts.map((concept, idx) => (
                  <Badge key={idx} variant="primary">
                    {concept}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {data.betterExample && (
        <div className="rounded-xl border border-brand-200/80 bg-brand-50/50 p-4 dark:border-brand-400/20 dark:bg-brand-500/10">
          <div className="mb-1.5 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-500 dark:text-brand-300" aria-hidden="true" />
            <h4 className="text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-200">
              Stronger example answer
            </h4>
          </div>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {data.betterExample}
          </p>
        </div>
      )}
    </div>
  );
}

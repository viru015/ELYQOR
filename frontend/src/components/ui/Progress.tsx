import { Badge, getScoreRating } from "@/components/ui/Badge";
import { cn } from "@/components/ui/Button";

export function ProgressBar({
  value,
  max = 100,
  className,
  label,
}: {
  value: number;
  max?: number;
  className?: string;
  label?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10", className)}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full rounded-full bg-brand-500 transition-all duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function ScoreRing({
  score,
  size = 128,
  strokeWidth = 10,
  showBadge = true,
}: {
  score: number | null | undefined;
  size?: number;
  strokeWidth?: number;
  showBadge?: boolean;
}) {
  const numeric = score == null ? 0 : Math.min(100, Math.max(0, score));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (numeric / 100) * circumference;
  const rating = getScoreRating(score);

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-slate-200/80 dark:text-white/10"
          />
          {score != null && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="text-brand-500 transition-all duration-500 dark:text-brand-400"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {score == null ? "—" : Math.round(score)}
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">out of 100</span>
        </div>
      </div>
      {showBadge && <Badge variant={rating.variant}>{rating.label}</Badge>}
    </div>
  );
}

export function QuestionSegmentBar({
  scores,
}: {
  scores: Array<{ label: string; score: number | null | undefined }>;
}) {
  if (scores.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Question results</span>
        <span className="tabular-nums">{scores.length} question{scores.length === 1 ? "" : "s"}</span>
      </div>
      <div className="flex gap-1.5" role="list" aria-label="Question score distribution">
        {scores.map((item, idx) => {
          const rating = getScoreRating(item.score);
          return (
            <div
              key={idx}
              role="listitem"
              title={`${item.label}: ${item.score != null ? `${item.score.toFixed(1)}/100 (${rating.label})` : "Not evaluated"}`}
              className={cn("h-3 flex-1 rounded-sm transition-opacity hover:opacity-85", rating.barClass)}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Excellent (85+)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brand-500" /> Good (55–84)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" /> Satisfactory (40–54)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-red-400" /> Needs Work (&lt;40)
        </span>
      </div>
    </div>
  );
}

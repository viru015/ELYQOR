import type { ProgressPoint } from "@/types";

export function ScoreTrendChart({ points }: { points: ProgressPoint[] }) {
  if (!points || points.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
        No score trend data yet. Complete an interview to see progress over time.
      </div>
    );
  }

  const width = 560;
  const height = 210;
  const padX = 38;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? padX + plotW / 2
        : padX + (idx / (points.length - 1)) * plotW;
    const clamped = Math.min(100, Math.max(0, p.averageScore));
    const y = padY + plotH - (clamped / 100) * plotH;
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const firstCoord = coords[0];
  const lastCoord = coords[coords.length - 1];
  const areaPath =
    coords.length > 1 && firstCoord && lastCoord
      ? `${linePath} L ${lastCoord.x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${firstCoord.x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : "";

  return (
    <div className="space-y-3">
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full"
          role="img"
          aria-label="Average interview score trend over time"
        >
          <defs>
            <linearGradient id="mockmateScoreGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E8EE8" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#1E8EE8" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padY + plotH - (tick / 100) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="currentColor"
                  strokeDasharray="3 4"
                  className="text-black/10 dark:text-white/10"
                />
                <text
                  x={padX - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-ink-400 font-mono text-[10px] tabular-nums dark:fill-slate-500"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="url(#mockmateScoreGradient)" />}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#1E8EE8"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.map((c) => (
            <g key={c.period}>
              <circle
                cx={c.x}
                cy={c.y}
                r="5"
                className="fill-brand-500 stroke-white dark:stroke-[#13182E]"
                strokeWidth="2"
              >
                <title>
                  {c.period}: {c.averageScore.toFixed(1)} avg ({c.interviewCount} interview
                  {c.interviewCount === 1 ? "" : "s"})
                </title>
              </circle>
              <text
                x={c.x}
                y={c.y - 11}
                textAnchor="middle"
                className="fill-slate-700 text-[11px] font-semibold tabular-nums dark:fill-slate-200"
              >
                {c.averageScore.toFixed(1)}
              </text>
              <text
                x={c.x}
                y={height - 4}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] tabular-nums dark:fill-slate-400"
              >
                {c.period}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {points.map((p) => (
          <div
            key={p.period}
            className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/[0.03]"
          >
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{p.period}</p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {p.interviewCount} interview{p.interviewCount === 1 ? "" : "s"}
              </p>
            </div>
            <span className="tabular-nums text-base font-bold text-slate-900 dark:text-white">
              {p.averageScore.toFixed(1)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

import { memo } from "react";
import { cn } from "@/components/ui/Button";

const BAR_WEIGHTS = [0.35, 0.55, 0.78, 0.95, 1.0, 0.88, 0.98, 0.75, 0.58, 0.4, 0.65, 0.85, 0.6, 0.42];

export const AudioWaveform = memo(function AudioWaveform({
  level,
  active,
  variant = "ai",
  label,
}: {
  level: number;
  active: boolean;
  variant?: "ai" | "mic";
  label: string;
}) {
  const clamped = Math.min(1, Math.max(0, level));

  return (
    <div
      className="flex h-12 items-center justify-center gap-1.5"
      role="img"
      aria-label={label}
    >
      {BAR_WEIGHTS.map((weight, idx) => {
        const dynamicHeight = active
          ? Math.max(18, Math.round((0.18 + clamped * weight * 0.82) * 100))
          : 16;
        return (
          <span
            key={idx}
            className={cn(
              "w-1.5 rounded-full transition-all duration-100",
              variant === "ai"
                ? active
                  ? "bg-brand-400"
                  : "bg-slate-600/50 dark:bg-white/15"
                : active
                  ? "bg-emerald-400"
                  : "bg-slate-600/50 dark:bg-white/15",
            )}
            style={{ height: `${dynamicHeight}%` }}
          />
        );
      })}
    </div>
  );
});

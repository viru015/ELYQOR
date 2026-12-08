import { cn } from "@/components/ui/Button";

export type SpinnerSize = "xs" | "sm" | "md" | "lg";

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  xs: "h-3.5 w-3.5",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

/**
 * Shared accessible circular spinner rendered consistently across buttons,
 * page loaders, and inline async status indicators.
 */
export function Spinner({
  size = "sm",
  label,
  className,
}: {
  size?: SpinnerSize;
  label?: string;
  className?: string;
}) {
  const isStandalone = Boolean(label);

  return (
    <span
      role={isStandalone ? "status" : undefined}
      aria-live={isStandalone ? "polite" : undefined}
      aria-hidden={isStandalone ? undefined : true}
      data-testid="loading-spinner"
      className={cn("inline-flex shrink-0 items-center justify-center", className)}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={cn("elyqor-spinner", SIZE_CLASSES[size])}
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="2.75"
          strokeOpacity="0.22"
        />
        <path
          d="M12 3a9 9 0 0 1 9 9"
          stroke="currentColor"
          strokeWidth="2.75"
          strokeLinecap="round"
        />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/components/ui/Button";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        neutral:
          "bg-paper-200/80 text-ink-600 border border-black/10 dark:bg-white/10 dark:text-slate-200 dark:border-white/10",
        primary:
          "bg-brand-50 text-brand-700 border border-brand-200/90 dark:bg-brand-500/20 dark:text-brand-200 dark:border-brand-400/30",
        success:
          "bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
        warning:
          "bg-amber-50 text-amber-800 border border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
        danger:
          "bg-red-50 text-red-700 border border-red-200/80 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30",
        navy:
          "bg-navy-900 text-brand-200 border border-white/15 dark:bg-navy-950",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function getScoreRating(score: number | null | undefined): {
  label: string;
  variant: BadgeVariant;
  colorClass: string;
  barClass: string;
} {
  if (score == null) {
    return {
      label: "Pending",
      variant: "neutral",
      colorClass: "text-slate-500 dark:text-slate-400",
      barClass: "bg-slate-300 dark:bg-slate-700",
    };
  }
  if (score >= 85) {
    return {
      label: "Excellent",
      variant: "success",
      colorClass: "text-emerald-600 dark:text-emerald-400",
      barClass: "bg-emerald-500",
    };
  }
  if (score >= 70) {
    return {
      label: "Very Good",
      variant: "success",
      colorClass: "text-emerald-600 dark:text-emerald-400",
      barClass: "bg-emerald-400",
    };
  }
  if (score >= 55) {
    return {
      label: "Good",
      variant: "primary",
      colorClass: "text-brand-500 dark:text-brand-300",
      barClass: "bg-brand-500",
    };
  }
  if (score >= 40) {
    return {
      label: "Satisfactory",
      variant: "warning",
      colorClass: "text-amber-600 dark:text-amber-400",
      barClass: "bg-amber-400",
    };
  }
  return {
    label: "Needs Work",
    variant: "danger",
    colorClass: "text-red-600 dark:text-red-400",
    barClass: "bg-red-400",
  };
}

export function getStatusBadge(status: string): { label: string; variant: BadgeVariant } {
  switch (status.toUpperCase()) {
    case "COMPLETED":
      return { label: "Completed", variant: "success" };
    case "ACTIVE":
      return { label: "In Progress", variant: "primary" };
    case "CREATED":
      return { label: "Ready to Start", variant: "warning" };
    case "ABANDONED":
      return { label: "Ended", variant: "neutral" };
    default:
      return { label: status, variant: "neutral" };
  }
}

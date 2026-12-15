import * as React from "react";
import { cn } from "@/components/ui/Button";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: "none" | "sm" | "md" | "lg";
  interactive?: boolean;
}

export function Card({ className, padding = "md", interactive = false, children, ...props }: CardProps) {
  const pad = {
    none: "",
    sm: "p-4",
    md: "p-6",
    lg: "p-8",
  }[padding];
  return (
    <div
      className={cn(
        "rounded-2xl border border-black/10 bg-white/55 shadow-card backdrop-blur-md dark:border-white/15 dark:bg-navy-900/55",
        interactive &&
          "transition-all duration-150 hover:-translate-y-px hover:border-black/20 hover:shadow-elevated dark:hover:border-brand-400/35",
        pad,
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex flex-col space-y-1.5 pb-5", className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn("text-lg font-medium tracking-tight text-ink-900 dark:text-paper-100", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-sm text-ink-500 dark:text-slate-400", className)} {...props} />
  );
}

export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("pt-0", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mt-6 flex items-center gap-3 border-t border-black/10 pt-5 dark:border-white/10",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/components/ui/Button";

export function AccordionCard({
  title,
  subtitle,
  defaultOpen = true,
  rightSlot,
  children,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  defaultOpen?: boolean;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const contentId = React.useId();

  return (
    <section
      className={cn(
        "rounded-2xl border border-slate-200/90 bg-white shadow-card dark:border-brand-200/15 dark:bg-[#13182E]",
        className,
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-slate-50/60 dark:hover:bg-white/[0.02] rounded-2xl"
      >
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {rightSlot}
          <ChevronDown
            className={cn(
              "h-4 w-4 text-slate-400 transition-transform duration-200",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </div>
      </button>
      {open && (
        <div id={contentId} className="border-t border-slate-200/80 px-6 py-5 dark:border-brand-200/10">
          {children}
        </div>
      )}
    </section>
  );
}

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Spinner } from "@/components/ui/Spinner";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-navy-950 disabled:pointer-events-none disabled:opacity-50 data-[loading=true]:opacity-85 data-[loading=true]:cursor-wait select-none active:translate-y-0",
  {
    variants: {
      variant: {
        default:
          "bg-ink-900 text-white hover:bg-ink-800 hover:-translate-y-px shadow-card dark:bg-white dark:text-ink-950 dark:hover:bg-paper-100",
        accent:
          "bg-brand-500 text-white hover:bg-brand-600 hover:-translate-y-px shadow-card",
        secondary:
          "border border-black/10 bg-paper-200/80 text-ink-900 hover:bg-paper-200 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/15",
        outline:
          "border border-black/12 bg-white text-ink-900 shadow-card hover:-translate-y-px hover:border-black/25 hover:bg-paper-50 dark:border-white/15 dark:bg-navy-900 dark:text-paper-100 dark:hover:bg-navy-800",
        dangerOutline:
          "border border-red-200 bg-white text-red-600 hover:bg-red-50 hover:border-red-300 dark:border-red-500/30 dark:bg-navy-900 dark:text-red-400 dark:hover:bg-red-950/40",
        destructive:
          "bg-red-600 text-white hover:bg-red-700 shadow-card",
        ghost:
          "text-ink-500 hover:bg-black/[0.04] hover:text-ink-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white",
        link: "text-brand-600 underline-offset-4 hover:underline dark:text-brand-300 p-0 h-auto",
      },
      size: {
        sm: "h-8 px-3 text-xs rounded-lg",
        md: "h-10 px-4 text-sm",
        lg: "h-[42px] px-5 text-sm font-medium",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    if (asChild) {
      return (
        <Comp
          ref={ref}
          className={cn(buttonVariants({ variant, size, className }))}
          {...props}
        >
          {children}
        </Comp>
      );
    }
    return (
      <Comp
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading ? "true" : undefined}
        data-loading={loading ? "true" : undefined}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      >
        {loading && <Spinner size={size === "sm" ? "xs" : "sm"} />}
        {children}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };

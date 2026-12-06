import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/components/ui/Button";

interface BaseFieldProps {
  label?: string;
  error?: string;
  hint?: string;
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement>, BaseFieldProps {
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
  allowPasswordToggle?: boolean;
}

export function Input({
  label,
  error,
  hint,
  className,
  id,
  icon,
  rightElement,
  allowPasswordToggle,
  type = "text",
  ...props
}: InputProps) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;
  const [visible, setVisible] = React.useState(false);

  const effectiveType = allowPasswordToggle && type === "password" ? (visible ? "text" : "password") : type;
  const hasRightControl = Boolean(rightElement) || (allowPasswordToggle && type === "password");

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-slate-700 dark:text-slate-200">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500">
            {icon}
          </div>
        )}
        <input
          id={fieldId}
          type={effectiveType}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn(
            "flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 dark:border-brand-200/15 dark:bg-navy-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-brand-400 dark:focus:ring-brand-400/20",
            icon && "pl-10",
            hasRightControl && "pr-10",
            error && "border-red-500 focus:border-red-500 focus:ring-red-500/20 dark:border-red-500/70",
            className,
          )}
          {...props}
        />
        {allowPasswordToggle && type === "password" ? (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        ) : (
          rightElement && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightElement}</div>
          )
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={hintId} className="text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement>, BaseFieldProps {
  showCount?: boolean;
}

export function TextArea({
  label,
  error,
  hint,
  className,
  id,
  showCount,
  maxLength,
  value,
  ...props
}: TextAreaProps) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;
  const count = typeof value === "string" ? value.length : 0;

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        {label && (
          <label htmlFor={fieldId} className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            {label}
          </label>
        )}
        {showCount && (
          <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
            {count}
            {maxLength ? ` / ${maxLength}` : " characters"}
          </span>
        )}
      </div>
      <textarea
        id={fieldId}
        value={value}
        maxLength={maxLength}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          "flex w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-brand-200/15 dark:bg-navy-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-brand-400 dark:focus:ring-brand-400/20",
          error && "border-red-500 focus:border-red-500 focus:ring-red-500/20 dark:border-red-500/70",
          className,
        )}
        {...props}
      />
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement>, BaseFieldProps {
  options: Array<{ label: string; value: string } | string>;
}

export function Select({ label, error, hint, options, className, id, ...props }: SelectProps) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-slate-700 dark:text-slate-200">
          {label}
        </label>
      )}
      <select
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={cn(
          "flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-xs transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-brand-200/15 dark:bg-navy-900 dark:text-white dark:focus:border-brand-400 dark:focus:ring-brand-400/20",
          error && "border-red-500",
          className,
        )}
        {...props}
      >
        {options.map((opt) => {
          const item = typeof opt === "string" ? { label: opt, value: opt } : opt;
          return (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          );
        })}
      </select>
      {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
      {!error && hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

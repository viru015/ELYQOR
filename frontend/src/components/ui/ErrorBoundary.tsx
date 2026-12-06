import React from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type ErrorBoundaryState = {
  hasError: boolean;
  errorMessage: string;
};

/** Global React error boundary preventing blank screens on unexpected runtime or lazy-load failures. */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg = error instanceof Error ? error.message : "Unexpected application error";
    return { hasError: true, errorMessage: msg };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--mm-bg)] px-4 py-12 text-[var(--mm-text)]">
          <Card padding="lg" className="w-full max-w-md text-center">
            <div className="mx-auto mb-3 inline-flex items-center justify-center rounded-xl border border-black/10 bg-white p-1.5 dark:border-white/15">
              <img src="/icon.png" alt="Elyqor" className="h-7 w-7 object-contain" />
            </div>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Elyqor encountered an unexpected UI error. Your interview progress is saved on the server.
            </p>
            {this.state.errorMessage && (
              <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300">
                {this.state.errorMessage}
              </p>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <Button onClick={() => window.location.reload()}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Reload page
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  window.location.href = "/dashboard";
                }}
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                Back to dashboard
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

import * as React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Navbar } from "@/components/layout/Navbar";
import { PageLoader } from "@/components/ui/States";
import { cn } from "@/components/ui/Button";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, token, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader message="Verifying session..." />;
  }

  if (!user || !token) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export function AppShell({
  children,
  maxWidth = "7xl",
  className,
}: {
  children: React.ReactNode;
  maxWidth?: "2xl" | "4xl" | "5xl" | "7xl";
  className?: string;
}) {
  const widthClass = {
    "2xl": "max-w-2xl",
    "4xl": "max-w-4xl",
    "5xl": "max-w-5xl",
    "7xl": "max-w-7xl",
  }[maxWidth];

  return (
    <div className="min-h-screen bg-[var(--mm-bg)] text-[var(--mm-text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink-900 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <Navbar variant="app" />
      <main
        id="main-content"
        tabIndex={-1}
        className={cn("mx-auto px-4 py-8 sm:px-6 lg:px-8 focus:outline-none", widthClass, className)}
      >
        {children}
      </main>
    </div>
  );
}

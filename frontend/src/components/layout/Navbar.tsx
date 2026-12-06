import { Link, useLocation } from "react-router-dom";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import {
  BarChart3,
  History,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Sparkles,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button, cn } from "@/components/ui/Button";

export function BrandMark({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-xl bg-brand-500 text-white shadow-sm",
          size === "sm" ? "h-7 w-7" : "h-8 w-8",
        )}
      >
        <Sparkles className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
      </span>
      <span className="text-lg font-bold tracking-tight text-white">MockMate</span>
    </span>
  );
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { to: "/configure", label: "New Interview", icon: PlusCircle },
  { to: "/history", label: "History", icon: History },
  { to: "/profile", label: "Profile", icon: UserIcon },
];

export function Navbar({ variant = "app" }: { variant?: "landing" | "app" }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-white/10 bg-navy-900/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to={user ? "/dashboard" : "/"} className="focus-visible:rounded-lg">
            <BrandMark />
          </Link>

          {variant === "landing" ? (
            <nav aria-label="Landing sections" className="hidden items-center gap-6 lg:flex">
              <a
                href="#features"
                className="text-sm font-medium text-slate-300 transition-colors hover:text-white"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="text-sm font-medium text-slate-300 transition-colors hover:text-white"
              >
                How it works
              </a>
              <a
                href="#evaluation"
                className="text-sm font-medium text-slate-300 transition-colors hover:text-white"
              >
                AI Evaluation
              </a>
            </nav>
          ) : (
            user && (
              <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
                {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                  const active = location.pathname === to;
                  return (
                    <Link
                      key={to}
                      to={to}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-brand-500/25 text-white"
                          : "text-slate-300 hover:bg-white/10 hover:text-white",
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {label}
                    </Link>
                  );
                })}
              </nav>
            )
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />

          {user ? (
            <div className="hidden items-center gap-2.5 lg:flex">
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold text-white">
                  {(user.fullName || user.email).charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[140px] truncate">{user.fullName || user.email}</span>
              </Link>
              {variant === "landing" && (
                <Button size="sm" asChild>
                  <Link to="/dashboard">Go to Dashboard</Link>
                </Button>
              )}
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2.5 lg:flex">
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
              >
                Sign in
              </Link>
              <Button size="sm" asChild>
                <Link to="/register">Get started</Link>
              </Button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-navy-900 px-4 py-4 lg:hidden">
          {variant === "landing" && !user ? (
            <div className="flex flex-col gap-2">
              <a href="#features" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10">
                Features
              </a>
              <a href="#how-it-works" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10">
                How it works
              </a>
              <a href="#evaluation" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10">
                AI Evaluation
              </a>
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
                <Button variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10" asChild>
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild>
                  <Link to="/register">Get started</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {user ? (
                <>
                  {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                    const active = location.pathname === to;
                    return (
                      <Link
                        key={to}
                        to={to}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium",
                          active ? "bg-brand-500/25 text-white" : "text-slate-300 hover:bg-white/10",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {label}
                      </Link>
                    );
                  })}
                  <button
                    type="button"
                    onClick={logout}
                    className="mt-2 flex items-center gap-2.5 rounded-xl border border-white/10 px-3 py-2.5 text-sm font-medium text-red-300 hover:bg-white/5"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" className="border-white/20 bg-white/5 text-white" asChild>
                    <Link to="/login">Sign in</Link>
                  </Button>
                  <Button asChild>
                    <Link to="/register">Get started</Link>
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}

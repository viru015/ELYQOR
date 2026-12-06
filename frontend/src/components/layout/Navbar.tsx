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
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button, cn } from "@/components/ui/Button";

export function BrandMark({
  size = "md",
  tone = "auto",
  iconOnly = false,
}: {
  size?: "sm" | "md";
  tone?: "auto" | "light";
  iconOnly?: boolean;
}) {
  const isLightOnly = tone === "light";
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1",
          isLightOnly
            ? "border border-white/25"
            : "border border-black/10 dark:border-white/15",
          size === "sm" ? "h-7 w-7" : "h-8 w-8",
        )}
      >
        <img
          src="/icon.png"
          alt={iconOnly ? "Elyqor" : "Elyqor"}
          aria-hidden={iconOnly ? undefined : true}
          className="h-full w-full object-contain"
          loading="eager"
          decoding="sync"
        />
      </span>
      {!iconOnly && (
        <span
          className={cn(
            "text-[17px] font-semibold tracking-tight",
            isLightOnly ? "text-white" : "text-ink-900 dark:text-white",
          )}
        >
          Elyqor
        </span>
      )}
    </span>
  );
}

export function ThemeToggle({ tone = "auto" }: { tone?: "auto" | "light" }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";
  const lightGlass = tone === "light";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
        lightGlass
          ? "border-white/25 bg-white/15 text-white hover:bg-white/25"
          : "border-black/10 bg-white text-ink-600 hover:bg-paper-100 hover:text-ink-900 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/15 dark:hover:text-white",
      )}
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
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    if (variant !== "landing") return;
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [variant]);

  const overSkyHero = variant === "landing" && !scrolled;

  return (
    <header
      className={cn(
        "no-print sticky top-0 z-30 transition-colors duration-200",
        overSkyHero
          ? "border-b border-white/15 bg-[#1b86de]/90 text-white backdrop-blur-md"
          : "border-b border-black/10 bg-paper-100/90 text-ink-900 backdrop-blur-md dark:border-white/10 dark:bg-navy-900/95 dark:text-white",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to={user ? "/dashboard" : "/"} className="focus-visible:rounded-lg">
            <BrandMark tone={overSkyHero ? "light" : "auto"} />
          </Link>

          {variant === "landing" ? (
            <nav
              aria-label="Landing sections"
              className={cn(
                "hidden items-center divide-x rounded-lg border px-1 py-1 lg:flex",
                overSkyHero
                  ? "divide-white/20 border-white/25 bg-white/15 text-white backdrop-blur-md"
                  : "divide-black/10 border-black/10 bg-white/80 text-ink-600 shadow-card dark:divide-white/10 dark:border-white/10 dark:bg-white/5 dark:text-slate-300",
              )}
            >
              <a
                href="#features"
                className={cn(
                  "px-3 py-1 text-xs font-medium transition-colors",
                  overSkyHero ? "hover:text-white/80" : "hover:text-ink-900 dark:hover:text-white",
                )}
              >
                Capabilities
              </a>
              <a
                href="#how-it-works"
                className={cn(
                  "px-3 py-1 text-xs font-medium transition-colors",
                  overSkyHero ? "hover:text-white/80" : "hover:text-ink-900 dark:hover:text-white",
                )}
              >
                Workflow
              </a>
              <a
                href="#evaluation"
                className={cn(
                  "px-3 py-1 text-xs font-medium transition-colors",
                  overSkyHero ? "hover:text-white/80" : "hover:text-ink-900 dark:hover:text-white",
                )}
              >
                Scoring Rubric
              </a>
            </nav>
          ) : (
            user && (
              <nav
                aria-label="Primary navigation"
                className="hidden items-center gap-1 rounded-xl border border-black/10 bg-white/85 p-1 shadow-card dark:border-white/10 dark:bg-white/[0.04] lg:flex"
              >
                {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                  const active = location.pathname === to;
                  return (
                    <Link
                      key={to}
                      to={to}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "bg-ink-900 text-white shadow-xs dark:bg-brand-500 dark:text-white"
                          : "text-ink-600 hover:bg-paper-100 hover:text-ink-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {label}
                    </Link>
                  );
                })}
              </nav>
            )
          )}
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle tone={overSkyHero ? "light" : "auto"} />

          {user ? (
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                to="/profile"
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  overSkyHero
                    ? "border-white/25 bg-white/15 text-white hover:bg-white/25"
                    : "border-black/10 bg-white text-ink-700 hover:bg-paper-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10",
                )}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-500 text-[11px] font-semibold text-white">
                  {(user.fullName || user.email).charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[140px] truncate">{user.fullName || user.email}</span>
              </Link>
              {variant === "landing" && (
                <Button
                  size="sm"
                  asChild
                  className={overSkyHero ? "bg-white text-ink-950 hover:bg-paper-100 dark:bg-white dark:text-ink-950" : undefined}
                >
                  <Link to="/dashboard">Go to Dashboard</Link>
                </Button>
              )}
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors",
                  overSkyHero
                    ? "border-white/25 bg-white/15 text-white hover:bg-white/25"
                    : "border-black/10 bg-white text-ink-600 hover:bg-paper-100 hover:text-ink-900 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/15 dark:hover:text-white",
                )}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                to="/login"
                className={cn(
                  "rounded-lg px-3.5 py-2 text-xs font-medium transition-colors",
                  overSkyHero
                    ? "text-white hover:bg-white/15"
                    : "text-ink-600 hover:bg-black/[0.04] hover:text-ink-900 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white",
                )}
              >
                Sign in
              </Link>
              <Button
                size="sm"
                asChild
                className={overSkyHero ? "bg-white text-ink-950 hover:bg-paper-100 dark:bg-white dark:text-ink-950" : undefined}
              >
                <Link to="/register">Get started</Link>
              </Button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className={cn(
              "inline-flex h-9 w-9 items-center justify-center rounded-lg border lg:hidden",
              overSkyHero
                ? "border-white/25 bg-white/15 text-white hover:bg-white/25"
                : "border-black/10 bg-white text-ink-700 hover:bg-paper-100 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/15",
            )}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          className={cn(
            "border-t px-4 py-4 lg:hidden",
            overSkyHero
              ? "border-white/15 bg-[#1b86de] text-white"
              : "border-black/10 bg-paper-50 text-ink-900 dark:border-white/10 dark:bg-navy-900 dark:text-white",
          )}
        >
          {variant === "landing" && !user ? (
            <div className="flex flex-col gap-2">
              <a
                href="#features"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm hover:bg-black/[0.04] dark:hover:bg-white/10"
              >
                Capabilities
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm hover:bg-black/[0.04] dark:hover:bg-white/10"
              >
                Workflow
              </a>
              <a
                href="#evaluation"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm hover:bg-black/[0.04] dark:hover:bg-white/10"
              >
                Scoring Rubric
              </a>
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-black/10 pt-3 dark:border-white/10">
                <Button variant="outline" asChild>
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
                          "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium",
                          active
                            ? "bg-ink-900 text-white dark:bg-brand-500"
                            : "text-ink-700 hover:bg-black/[0.04] dark:text-slate-300 dark:hover:bg-white/10",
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
                    className="mt-2 flex items-center gap-2.5 rounded-lg border border-black/10 px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-white/10 dark:text-red-300 dark:hover:bg-white/5"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" asChild>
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

import React from "react";
import { useTheme } from "next-themes";
import { NavLink as RouterNavLink } from "react-router-dom";
import { LogOut, BarChart3, User, History, Settings } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";

const NavLink = React.forwardRef<
  HTMLAnchorElement,
  { to: string; active?: boolean } & React.ComponentPropsWithoutRef<"a">
>(({ to, active, className, children, ...props }, ref) => (
  <RouterNavLink
    to={to}
    ref={ref}
    className={({ isActive }) =>
      `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
        isActive || active
          ? "bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      } ${className ?? ""}`
    }
    {...props}
    >
      {typeof children === "function" ? (children as (isActive: boolean) => React.ReactNode)(!!active) : children}
  </RouterNavLink>
));

export function Navbar() {
  const { setTheme, theme } = useTheme() as { setTheme: (t: string) => void; theme: string };
  const { user, logout } = useAuth();

  return (
    <nav className="glass border-b border-slate-200 sticky z-20 dark:border-slate-700">
      <div className="flex items-center justify-between px-4 mx-auto max-w-7xl h-16">
        <div className="flex items-center gap-8">
          <RouterNavLink
            to="/"
            className="flex items-center gap-2"
            end
          >
            <span className="rounded-xl bg-brand-600 px-3 py-1 text-xs font-bold text-white">M</span>
            <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">MockMate</span>
          </RouterNavLink>
          <div className="hidden md:flex items-center gap-2">
            <NavLink to="/dashboard" className={user ? "" : "opacity-50"}>
              <BarChart3 className="mr-2 h-4 w-4" /> Dashboard
            </NavLink>
            <NavLink to="/history">
              <History className="mr-2 h-4 w-4" /> History
            </NavLink>
            <NavLink to="/profile">
              <User className="mr-2 h-4 w-4" /> Profile
            </NavLink>
            <NavLink to="/settings">
              <Settings className="mr-2 h-4 w-4" /> Settings
            </NavLink>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>
          {user ? (
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="mr-2 h-3.5 w-3.5" /> Sign out
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" asChild>
                <RouterNavLink to="/login">Sign in</RouterNavLink>
              </Button>
              <Button size="sm" asChild>
                <RouterNavLink to="/register">Get started</RouterNavLink>
              </Button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

const Sun = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <circle cx="12" cy="12" r="5" />
    <line x1="12" y1="1" x2="12" y2="3" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
    <line x1="1" y1="12" x2="3" y2="12" />
    <line x1="21" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
  </svg>
);

const Moon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
  </svg>
);



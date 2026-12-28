"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Code2,
  Cpu,
  FileText,
  FlaskConical,
  GitBranch,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  Sun,
  Trophy,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import CommandPalette from "@/components/CommandPalette";
import { api, clearAuth, getStoredUser, saveAuth } from "@/lib/api";
import type { UserProfile } from "@/lib/types";

interface NavEntry {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: { heading: string; items: NavEntry[] }[] = [
  {
    heading: "Workspace",
    items: [
      { href: "/", label: "Overview", icon: Home },
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/mentor", label: "QT Mentor", icon: MessageSquare },
    ],
  },
  {
    heading: "Build & Simulate",
    items: [
      { href: "/circuit-lab", label: "Circuit Lab", icon: Cpu },
      { href: "/code-lab", label: "Code Lab", icon: Code2 },
      { href: "/algorithms", label: "Algorithms", icon: GitBranch },
      { href: "/impact-lab", label: "Impact QAOA", icon: FlaskConical },
    ],
  },
  {
    heading: "Learn & Assess",
    items: [
      { href: "/learn", label: "Modules", icon: BookOpen },
      { href: "/materials", label: "Study Notes", icon: FileText },
      { href: "/animations", label: "Visual Labs", icon: Sparkles },
      { href: "/quizzes", label: "Quizzes", icon: Trophy },
    ],
  },
  {
    heading: "Platform",
    items: [
      { href: "/impact", label: "Telemetry", icon: BarChart3 },
      { href: "/instructor", label: "Faculty", icon: Users },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

function getBreadcrumb(pathname: string): string {
  if (pathname === "/") return "Overview";
  if (pathname.startsWith("/learn/")) return "Module Reader";
  if (pathname.startsWith("/algorithms/")) return "Algorithm Dossier";
  if (pathname.startsWith("/passport/")) return "Skill Passport";
  if (pathname === "/auth") return "Account";
  if (pathname === "/offline") return "Offline Guide";
  const match = ALL_NAV_ITEMS.find((i) => i.href === pathname);
  return match ? match.label : pathname.replace("/", "");
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [offline, setOffline] = useState(false);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const sync = () => setUser(getStoredUser());
    sync();
    setIsDark(!document.documentElement.classList.contains("light"));
    if (getStoredUser()) {
      api.getMe().then((res) => saveAuth(undefined, res.user)).catch(() => undefined);
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === "qlearn_user_profile") sync();
    };
    const updateOnline = () => setOffline(!navigator.onLine);
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    updateOnline();
    window.addEventListener("qlearn-auth-changed", sync);
    window.addEventListener("storage", onStorage);
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("qlearn-auth-changed", sync);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      document.documentElement.classList.toggle("light", !next);
      try {
        localStorage.setItem("qlearn-theme-v2", next ? "dark" : "light");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore expired session
    }
    clearAuth();
    setMobileOpen(false);
    router.push("/");
  };

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  const isWorkspaceRoute = pathname === "/circuit-lab" || pathname === "/code-lab";
  const crumb = getBreadcrumb(pathname);

  const renderRailContent = (isMobile = false) => {
    const compact = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col justify-between gap-4">
        <div className="space-y-4">
          {/* Brand + Collapse */}
          <div className={`flex h-12 items-center border-b border-line px-3 ${compact ? "justify-center" : "justify-between"}`}>
            <Link
              href="/"
              onClick={() => isMobile && setMobileOpen(false)}
              className="flex min-w-0 items-center gap-2 text-ink"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-[#0ea5e9] to-[#06b6d4] font-mono text-xs font-bold text-[#03131d] shadow-[0_0_12px_rgba(6,182,212,0.35)]">
                Q
              </span>
              {!compact && (
                <span className="truncate text-[13.5px] font-semibold tracking-tight">QLearn AI</span>
              )}
            </Link>
            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              !compact && (
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar"
                  className="inline-flex h-7 w-7 items-center justify-center rounded text-ink-subtle hover:bg-subtle hover:text-ink"
                >
                  <PanelLeftClose className="h-3.5 w-3.5" />
                </button>
              )
            )}
          </div>

          <div className={`space-y-4 ${compact ? "px-2" : "px-2.5"}`}>
            {compact && !isMobile && (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="flex h-8 w-full items-center justify-center rounded-md text-ink-subtle hover:bg-subtle hover:text-ink"
              >
                <PanelLeftOpen className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Command Menu Trigger */}
            <button
              type="button"
              onClick={() => {
                setCmdOpen(true);
                if (isMobile) setMobileOpen(false);
              }}
              aria-label="Open command menu"
              className={`flex w-full items-center rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-ink-subtle transition hover:border-line-strong hover:text-ink-muted ${
                compact ? "justify-center px-0" : "justify-between"
              }`}
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 shrink-0" />
                {!compact && <span>Jump to…</span>}
              </span>
              {!compact && (
                <kbd className="rounded border border-line bg-subtle px-1 py-0.5 font-mono text-[10px] leading-none text-ink-subtle">
                  ⌘K
                </kbd>
              )}
            </button>

            {/* Grouped Navigation */}
            <nav className="space-y-4" aria-label="Workspace navigation">
              {NAV_GROUPS.map((group) => (
                <div key={group.heading} className="space-y-0.5">
                  {!compact && (
                    <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-ink-subtle">
                      {group.heading}
                    </p>
                  )}
                  {group.items.map((item) => {
                    const active = isActive(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => isMobile && setMobileOpen(false)}
                        title={compact ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center rounded-md py-1.5 text-[12.5px] font-medium transition ${
                          compact ? "justify-center px-0" : "justify-between gap-2 px-2"
                        } ${
                          active
                            ? "border border-line-strong bg-accent-soft text-accent"
                            : "border border-transparent text-ink-muted hover:bg-subtle hover:text-ink"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-accent" : "text-ink-subtle"}`} />
                          {!compact && <span className="truncate">{item.label}</span>}
                        </span>
                        {active && !compact && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent shadow-[0_0_8px_#06b6d4]" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>
        </div>

        {/* Bottom Status & Account */}
        <div className={`space-y-2 border-t border-line py-3 ${compact ? "px-2" : "px-2.5"}`}>
          {!compact && (
            <div className="flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[11px] text-ink-muted">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${offline ? "bg-warn" : "bg-ok"}`} />
              <span className="truncate font-mono">{offline ? "Offline fallback" : "Qiskit Aer ready"}</span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title={isDark ? "Switch to light theme" : "Switch to dark theme"}
            className={`flex w-full items-center rounded-md px-2 py-1.5 text-xs text-ink-muted transition hover:bg-subtle hover:text-ink ${
              compact ? "justify-center" : "gap-2"
            }`}
          >
            {isDark ? <Sun className="h-3.5 w-3.5 shrink-0" /> : <Moon className="h-3.5 w-3.5 shrink-0" />}
            {!compact && <span>{isDark ? "Light mode" : "Dark mode"}</span>}
          </button>

          {user ? (
            <div className={`flex items-center gap-1.5 ${compact ? "flex-col" : ""}`}>
              <Link
                href="/dashboard"
                onClick={() => isMobile && setMobileOpen(false)}
                title={user.full_name}
                className={`flex min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-surface px-2 py-1.5 text-xs font-medium text-ink hover:bg-subtle ${
                  compact ? "w-full justify-center px-0" : ""
                }`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-[10px] font-semibold text-accent">
                  {user.full_name.slice(0, 1).toUpperCase()}
                </span>
                {!compact && <span className="truncate">{user.full_name}</span>}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line text-ink-subtle hover:bg-subtle hover:text-err"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className={`flex gap-1.5 ${compact ? "flex-col" : ""}`}>
              <Link
                href="/auth"
                onClick={() => isMobile && setMobileOpen(false)}
                className="sci-btn-secondary flex-1 py-1.5 text-xs"
              >
                {compact ? "In" : "Sign in"}
              </Link>
              {!compact && (
                <Link
                  href="/auth?mode=register"
                  onClick={() => isMobile && setMobileOpen(false)}
                  className="sci-btn-primary flex-1 py-1.5 text-xs"
                >
                  Join
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-transparent text-ink">
      {/* Persistent Desktop Sidebar Rail */}
      <aside
        className={`hidden shrink-0 border-r border-line bg-rail backdrop-blur-xl transition-[width] duration-150 lg:sticky lg:top-0 lg:block lg:h-screen print:hidden ${
          collapsed ? "w-[56px]" : "w-[228px]"
        }`}
      >
        {renderRailContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-line bg-rail shadow-2xl backdrop-blur-xl">
            {renderRailContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {offline && (
          <div className="flex items-center justify-center gap-2 border-b border-warn/20 bg-warn-soft px-4 py-1.5 text-xs font-medium text-warn print:hidden">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            Offline mode — cached pages and the ≤4-qubit local fallback stay active.
          </div>
        )}

        {/* Slim 48px Sticky Breadcrumb Bar */}
        <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-rail px-4 backdrop-blur-md sm:px-6 print:hidden">
          <div className="flex min-w-0 items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-line text-ink-muted hover:bg-subtle lg:hidden"
            >
              <Menu className="h-3.5 w-3.5" />
            </button>
            <Link href="/" className="hidden text-ink-subtle hover:text-ink sm:inline">
              QLearn AI
            </Link>
            <span className="hidden text-ink-subtle sm:inline">/</span>
            <span className="truncate font-medium text-ink">{crumb}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 text-[11px] text-ink-muted hover:border-line-strong hover:text-ink lg:hidden"
              aria-label="Search commands"
            >
              <Search className="h-3 w-3" />
              <span className="font-mono">⌘K</span>
            </button>
            {pathname !== "/mentor" && (
              <Link
                href="/mentor"
                className="hidden items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-muted transition hover:border-line-strong hover:text-ink sm:inline-flex"
              >
                <MessageSquare className="h-3 w-3 text-accent" />
                Ask QT
              </Link>
            )}
            {pathname !== "/circuit-lab" && (
              <Link
                href="/circuit-lab"
                className="sci-btn-primary px-2.5 py-1 text-xs"
              >
                Open Lab
              </Link>
            )}
          </div>
        </header>

        <main
          className={
            isWorkspaceRoute
              ? "w-full flex-1"
              : "mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:py-9"
          }
        >
          {children}
        </main>

        {!isWorkspaceRoute && (
          <footer className="border-t border-line bg-rail backdrop-blur-sm print:hidden">
            <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-[11px] text-ink-subtle sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p>
                <span className="font-medium text-ink-muted">QLearn AI</span>
                <span className="mx-2 text-line-strong">·</span>
                Interactive quantum learning &amp; Qiskit Aer workbench
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <Link href="/animations" className="hover:text-ink">Visual Labs</Link>
                <Link href="/quizzes" className="hover:text-ink">Quizzes</Link>
                <Link href="/impact-lab" className="hover:text-ink">QAOA Lab</Link>
                <Link href="/impact" className="hover:text-ink">Telemetry</Link>
                <Link href="/instructor" className="hover:text-ink">Faculty</Link>
                <Link href="/offline" className="hover:text-ink">Offline</Link>
              </div>
            </div>
          </footer>
        )}
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Code2,
  Cpu,
  FileText,
  FlaskConical,
  GitBranch,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LineChart,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Orbit,
  PanelLeft,
  Search,
  Shield,
  Sun,
  Trophy,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import AnnouncementBar from "@/components/AnnouncementBar";
import CommandPalette from "@/components/CommandPalette";
import Footer from "@/components/Footer";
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
      { href: "/overview", label: "Overview", icon: Home },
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
      { href: "/animations", label: "Visual Labs", icon: Orbit },
      { href: "/quizzes", label: "Quizzes", icon: Trophy },
    ],
  },
  {
    heading: "Platform",
    items: [
      { href: "/impact", label: "Telemetry", icon: LineChart },
      { href: "/instructor", label: "Faculty", icon: Users },
      { href: "/support", label: "Support", icon: LifeBuoy },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

function getBreadcrumb(pathname: string): string {
  if (pathname === "/" || pathname === "/overview") return "Overview";
  if (pathname.startsWith("/learn/")) return "Module Reader";
  if (pathname.startsWith("/algorithms/")) return "Algorithm Guide";
  if (pathname.startsWith("/passport/")) return "Skill Passport";
  if (pathname === "/admin/login") return "Admin Sign In";
  if (pathname.startsWith("/admin")) return "Admin Console";
  if (pathname === "/auth") return "Account";
  if (pathname === "/forgot-password") return "Password Recovery";
  if (pathname === "/reset-password") return "Reset Password";
  if (pathname === "/privacy") return "Privacy Policy";
  if (pathname === "/terms") return "Terms & Conditions";
  if (pathname === "/requests") return "Submit Request";
  if (pathname === "/offline") return "Offline Guide";
  if (pathname === "/_not-found") return "Not Found";
  const match = ALL_NAV_ITEMS.find((i) => i.href === pathname);
  return match ? match.label : "Not Found";
}

export function applyTheme(next: "dark" | "light") {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (next === "light") {
    root.classList.add("light");
    root.classList.remove("dark");
  } else {
    root.classList.add("dark");
    root.classList.remove("light");
  }
  try {
    localStorage.setItem("qlearn-theme-v2", next);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event("qlearn-theme-changed"));
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setMounted(true);
    const syncTheme = () => {
      setTheme(document.documentElement.classList.contains("light") ? "light" : "dark");
    };
    const sync = () => setUser(getStoredUser());
    syncTheme();
    sync();
    // Preserve AUD-01 fix: probe /api/v1/auth/me only when a cached profile exists
    if (getStoredUser()) {
      api.getMe().then((res) => saveAuth(undefined, res.user)).catch(() => undefined);
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === "qlearn_user_profile") sync();
      if (e.key === "qlearn-theme-v2") syncTheme();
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
    window.addEventListener("qlearn-theme-changed", syncTheme);
    window.addEventListener("storage", onStorage);
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("qlearn-auth-changed", sync);
      window.removeEventListener("qlearn-theme-changed", syncTheme);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  };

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

  const isActive = (href: string) => {
    if (pathname === href) return true;
    return mounted && href !== "/overview" && pathname.startsWith(href + "/");
  };

  const isLandingRoute = pathname === "/";
  const isWorkspaceRoute = pathname === "/circuit-lab" || pathname === "/code-lab";
  const crumb = getBreadcrumb(pathname);

  // Full-screen 100vh Landing Hero (/) matches reference with zero sidebar/header chrome
  if (isLandingRoute) {
    return (
      <>
        <AnnouncementBar />
        {children}
        <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      </>
    );
  }

  const renderRailContent = (isMobile = false) => {
    const compact = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className={`flex h-12 items-center border-b border-line px-3 ${compact ? "justify-center" : "justify-between"}`}>
            <Link
              href="/"
              onClick={() => isMobile && setMobileOpen(false)}
              className="flex min-w-0 items-center gap-2 text-ink"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-accent/40 bg-accent text-xs font-bold text-accent-fg shadow-[0_0_12px_rgba(56,189,248,0.35)]">
                Q
              </span>
              {!compact && <span className="truncate text-[14px] font-semibold tracking-tight">QLearn AI</span>}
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
                  <PanelLeft className="h-4 w-4" />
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
                className="flex h-8 w-full items-center justify-center rounded border border-line text-ink-subtle hover:bg-subtle hover:text-ink"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setCmdOpen(true);
                if (isMobile) setMobileOpen(false);
              }}
              aria-label="Open command menu"
              className={`flex w-full items-center rounded-md border border-line bg-canvas/60 px-2.5 py-1.5 text-xs text-ink-subtle transition hover:border-line-strong hover:text-ink ${
                compact ? "justify-center px-0" : "justify-between"
              }`}
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 shrink-0" />
                {!compact && <span>Jump to…</span>}
              </span>
              {!compact && (
                <kbd className="rounded border border-line bg-surface px-1 py-0.5 font-mono text-[10px] leading-none text-ink-subtle">
                  ⌘K
                </kbd>
              )}
            </button>

            <nav className="space-y-4" aria-label="Primary navigation">
              {NAV_GROUPS.map((group) => (
                <div key={group.heading} className="space-y-0.5">
                  {!compact && (
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-subtle">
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
                        className={`flex items-center rounded-md py-1.5 text-[13px] font-medium transition ${
                          compact ? "justify-center px-0" : "justify-between gap-2 px-2"
                        } ${
                          active
                            ? "border border-accent/25 bg-elevated/90 text-ink shadow-sm"
                            : "border border-transparent text-ink-muted hover:bg-subtle/70 hover:text-ink"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className={`h-4 w-4 shrink-0 ${active ? "text-accent" : ""}`} />
                          {!compact && <span className="truncate">{item.label}</span>}
                        </span>
                        {!compact && active && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent shadow-[0_0_8px_rgba(56,189,248,0.9)]" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              ))}

              {user?.role === "admin" && (
                <div className="space-y-0.5 border-t border-line pt-3">
                  {!compact && (
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-subtle">
                      Governance
                    </p>
                  )}
                  <Link
                    href="/admin"
                    title="Admin Console"
                    aria-current={isActive("/admin") ? "page" : undefined}
                    onClick={() => isMobile && setMobileOpen(false)}
                    className={`flex items-center rounded-md py-1.5 text-[13px] font-medium transition ${
                      compact ? "justify-center px-0" : "justify-between gap-2 px-2"
                    } ${
                      isActive("/admin")
                        ? "border border-accent/25 bg-elevated/90 text-ink"
                        : "border border-transparent text-ink-muted hover:bg-subtle/70 hover:text-ink"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Shield className={`h-4 w-4 shrink-0 ${isActive("/admin") ? "text-accent" : ""}`} />
                      {!compact && <span className="truncate">Admin Console</span>}
                    </span>
                    {!compact && isActive("/admin") && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    )}
                  </Link>
                </div>
              )}
            </nav>
          </div>
        </div>

        <div className={`space-y-2 border-t border-line py-3 ${compact ? "px-2" : "px-2.5"}`}>
          {!compact && (
            <div className="flex items-center gap-2 rounded-md border border-line bg-canvas/50 px-2.5 py-1.5 text-[11px] text-ink-muted">
              <span className={`h-2 w-2 shrink-0 rounded-full ${offline ? "bg-warn" : "bg-ok shadow-[0_0_8px_rgba(52,211,153,0.85)]"}`} />
              <span className="truncate font-mono">{offline ? "Offline fallback" : "Qiskit Aer ready"}</span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
            className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-ink-muted transition hover:bg-subtle/80 hover:text-ink ${
              compact ? "justify-center px-0" : ""
            }`}
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5 shrink-0" /> : <Moon className="h-3.5 w-3.5 shrink-0" />}
            {!compact && <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>}
          </button>

          {user ? (
            <div className={`flex items-center gap-1.5 ${compact ? "flex-col" : ""}`}>
              <Link
                href="/dashboard"
                aria-current={isActive("/dashboard") ? "page" : undefined}
                onClick={() => isMobile && setMobileOpen(false)}
                title={user.full_name || user.email}
                className={`flex min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-surface/80 px-2 py-1.5 text-xs font-medium text-ink hover:bg-subtle ${
                  compact ? "w-full justify-center px-0" : ""
                }`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-[10px] font-semibold text-accent">
                  {(user.full_name || user.email || "U").slice(0, 1).toUpperCase()}
                </span>
                {!compact && <span className="truncate">{user.full_name || user.email}</span>}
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
                aria-label="Sign in"
                title="Sign in"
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
    <div className="flex min-h-screen text-ink">
      <aside
        aria-label="Primary navigation"
        className={`hidden shrink-0 border-r border-line bg-rail/90 backdrop-blur-md lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto ${
          collapsed ? "w-[56px]" : "w-[228px]"
        }`}
      >
        {renderRailContent(false)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-64 overflow-y-auto border-r border-line bg-rail shadow-2xl">
            {renderRailContent(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <AnnouncementBar />

        {offline && (
          <div className="flex items-center justify-center gap-2 border-b border-warn/30 bg-warn-soft px-4 py-1.5 text-xs font-medium text-warn">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            Offline mode: cached pages and the local 4-qubit fallback remain active.
          </div>
        )}

        <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-rail/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-line text-ink-muted hover:bg-subtle lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/overview" className="hidden text-ink-subtle hover:text-accent sm:inline">
              QLearn AI
            </Link>
            <span className="hidden text-ink-subtle sm:inline">/</span>
            <span className="truncate font-semibold text-ink">{crumb}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open search palette"
              className="inline-flex h-7 items-center gap-1 rounded border border-line bg-surface/60 px-2 font-mono text-[10px] text-ink-subtle hover:border-line-strong hover:text-ink lg:hidden"
            >
              <Search className="h-3 w-3" />
              ⌘K
            </button>
            {pathname !== "/support" && (
              <Link
                href="/support"
                className="hidden rounded-md border border-line bg-surface/70 px-2.5 py-1 text-xs font-medium text-ink-muted hover:border-line-strong hover:text-ink sm:inline-flex"
              >
                Support
              </Link>
            )}
            {pathname !== "/mentor" && (
              <Link
                href="/mentor"
                className="hidden items-center gap-1.5 rounded-md border border-line bg-surface/70 px-2.5 py-1 text-xs font-medium text-ink-muted hover:border-line-strong hover:text-ink sm:inline-flex"
              >
                Ask QT
              </Link>
            )}
            {pathname !== "/circuit-lab" && (
              <Link href="/circuit-lab" className="sci-btn-primary px-3 py-1 text-xs">
                Open Lab
              </Link>
            )}
          </div>
        </header>

        <main
          className={
            isWorkspaceRoute
              ? "w-full flex-1"
              : "mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:py-10"
          }
        >
          {children}
        </main>

        {!isWorkspaceRoute && <Footer />}
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}

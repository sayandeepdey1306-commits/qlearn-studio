"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BookOpen,
  Code2,
  Cpu,
  FileText,
  FlaskConical,
  GitBranch,
  Home,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  LineChart,
  LogIn,
  MessageSquare,
  Moon,
  Orbit,
  Search,
  Shield,
  Sun,
  Trophy,
  Users,
  WifiOff,
} from "lucide-react";
import { getStoredUser } from "@/lib/api";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
}

export default function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [isLight, setIsLight] = useState(false);

  useEffect(() => {
    const syncRole = () => {
      const u = getStoredUser();
      setIsAdmin(u?.role === "admin");
      setSignedIn(Boolean(u));
      setIsLight(typeof document !== "undefined" && document.documentElement.classList.contains("light"));
    };
    syncRole();
    window.addEventListener("qlearn-auth-changed", syncRole);
    window.addEventListener("qlearn-theme-changed", syncRole);
    return () => {
      window.removeEventListener("qlearn-auth-changed", syncRole);
      window.removeEventListener("qlearn-theme-changed", syncRole);
    };
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (href: string) => () => {
      onClose();
      router.push(href);
    };
    const toggleTheme = () => {
      const root = document.documentElement;
      const nextLight = !root.classList.contains("light");
      root.classList.toggle("light", nextLight);
      root.classList.toggle("dark", !nextLight);
      try {
        localStorage.setItem("qlearn-theme-v2", nextLight ? "light" : "dark");
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new Event("qlearn-theme-changed"));
      onClose();
    };
    const base: CommandItem[] = [
      { id: "overview", label: "Overview", hint: "Workspace showcase", group: "Workspace", icon: Home, action: go("/overview") },
      { id: "home", label: "Landing Hero", hint: "Entry screen", group: "Workspace", icon: Orbit, action: go("/") },
      { id: "dash", label: "Dashboard", hint: "Progress & saved circuits", group: "Workspace", icon: LayoutDashboard, action: go("/dashboard") },
      { id: "mentor", label: "QT Mentor", hint: "Grounded tutor", group: "Workspace", icon: MessageSquare, action: go("/mentor") },
      { id: "lab", label: "Circuit Lab", hint: "1 to 8 qubits, 12 gates, noise", group: "Build & Simulate", icon: Cpu, action: go("/circuit-lab") },
      { id: "code", label: "Code Lab", hint: "AST-validated parser", group: "Build & Simulate", icon: Code2, action: go("/code-lab") },
      { id: "impact-lab", label: "Impact QAOA Lab", hint: "Weighted MaxCut", group: "Build & Simulate", icon: FlaskConical, action: go("/impact-lab") },
      { id: "learn", label: "Learning Modules", hint: "11 progressive essays", group: "Learn & Assess", icon: BookOpen, action: go("/learn") },
      { id: "materials", label: "Study Notes", hint: "39 structured sheets", group: "Learn & Assess", icon: FileText, action: go("/materials") },
      { id: "anim", label: "Visual Labs", hint: "9 concept animations", group: "Learn & Assess", icon: Orbit, action: go("/animations") },
      { id: "quizzes", label: "Quizzes & Challenges", hint: "Backend-graded", group: "Learn & Assess", icon: Trophy, action: go("/quizzes") },
      { id: "algos", label: "All Algorithms", hint: "16 domains", group: "Algorithms", icon: GitBranch, action: go("/algorithms") },
      { id: "dj", label: "Deutsch-Jozsa", hint: "Oracle", group: "Algorithms", icon: GitBranch, action: go("/algorithms/deutsch-jozsa") },
      { id: "grover", label: "Grover's Search", hint: "Search", group: "Algorithms", icon: GitBranch, action: go("/algorithms/grover-search") },
      { id: "tp", label: "Quantum Teleportation", hint: "Dynamic if_test", group: "Algorithms", icon: GitBranch, action: go("/algorithms/quantum-teleportation") },
      { id: "qaoa", label: "QAOA MaxCut", hint: "Variational", group: "Algorithms", icon: Activity, action: go("/algorithms/qaoa") },
      { id: "vqe", label: "VQE (H2 STO-3G)", hint: "Chemistry", group: "Algorithms", icon: GitBranch, action: go("/algorithms/vqe") },
      { id: "bv", label: "Bernstein-Vazirani", hint: "Hidden bitstring", group: "Algorithms", icon: GitBranch, action: go("/algorithms/bernstein-vazirani") },
      { id: "impact", label: "Live Telemetry", hint: "Database counters", group: "Platform", icon: LineChart, action: go("/impact") },
      { id: "faculty", label: "Faculty Console", hint: "Educator analytics", group: "Platform", icon: Users, action: go("/instructor") },
      { id: "support", label: "Support", hint: "Help & ticket submission", group: "Platform", icon: LifeBuoy, action: go("/support") },
      { id: "requests", label: "Submit Request", hint: "Verification & access requests", group: "Platform", icon: Inbox, action: go("/requests") },
      { id: "offline", label: "Offline Guide", hint: "Local fallback mode", group: "Platform", icon: WifiOff, action: go("/offline") },
      {
        id: "theme",
        label: isLight ? "Switch to Dark Theme" : "Switch to Light Theme",
        hint: "Toggle Cryo-Sim palette",
        group: "Actions",
        icon: isLight ? Moon : Sun,
        action: toggleTheme,
      },
    ];
    if (!signedIn) {
      base.push({
        id: "auth",
        label: "Sign In / Register",
        hint: "Student & faculty access",
        group: "Actions",
        icon: LogIn,
        action: go("/auth"),
      });
    }
    if (isAdmin) {
      base.splice(18, 0, {
        id: "admin",
        label: "Admin Console",
        hint: "Administrator governance",
        group: "Platform",
        icon: Shield,
        action: go("/admin"),
      });
    }
    return base;
  }, [isAdmin, isLight, onClose, router, signedIn]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.hint.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-20 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="QLearn AI Command"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-line-strong bg-surface/95 shadow-2xl backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-3.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
          <span>QLearn AI Command</span>
          <span className="font-mono">{filtered.length} commands</span>
        </div>
        <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-accent" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Jump to a page, algorithm, or action"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, algorithm, or action..."
            className="w-full rounded bg-transparent text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none"
          />
          <kbd className="rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-subtle">
            ESC
          </kbd>
        </div>

        <ul className="sci-scroll max-h-80 overflow-y-auto p-1.5" role="listbox">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-ink-subtle">
              No matching commands for &ldquo;{query}&rdquo;.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <li key={item.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onClick={item.action}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-xs transition ${
                      active ? "bg-elevated text-ink" : "text-ink-muted hover:bg-subtle/70 hover:text-ink"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? "text-accent" : "text-ink-subtle"}`} />
                      <span className="truncate font-medium text-ink">{item.label}</span>
                    </span>
                    <span className="shrink-0 truncate font-mono text-[10px] text-ink-subtle">{item.hint}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-line bg-rail/60 px-3.5 py-1.5 font-mono text-[10px] text-ink-subtle">
          <span>↑↓ navigate · ↵ open</span>
          <span>ESC close</span>
        </div>
      </div>
    </div>
  );
}

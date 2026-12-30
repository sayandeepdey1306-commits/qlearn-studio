"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIcon,
  AlgoIcon,
  BookIcon,
  ChartIcon,
  ChatIcon,
  CircuitIcon,
  CodeIcon,
  DashboardIcon,
  FlaskIcon,
  HomeIcon,
  InboxIcon,
  NotesIcon,
  OrbitIcon,
  SearchIcon,
  ShieldIcon,
  SupportIcon,
  TrophyIcon,
  UsersIcon,
  WifiOffIcon,
} from "@/components/Icons";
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

  useEffect(() => {
    const syncRole = () => setIsAdmin(getStoredUser()?.role === "admin");
    syncRole();
    window.addEventListener("qlearn-auth-changed", syncRole);
    return () => window.removeEventListener("qlearn-auth-changed", syncRole);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (href: string) => () => {
      onClose();
      router.push(href);
    };
    const base: CommandItem[] = [
      { id: "home", label: "Overview", hint: "Homepage", group: "Navigation", icon: HomeIcon, action: go("/") },
      { id: "dash", label: "Dashboard", hint: "Progress & saved circuits", group: "Navigation", icon: DashboardIcon, action: go("/dashboard") },
      { id: "mentor", label: "QT Mentor", hint: "Grounded tutor", group: "Navigation", icon: ChatIcon, action: go("/mentor") },
      { id: "lab", label: "Circuit Lab", hint: "1 to 8 qubits, 12 gates, noise", group: "Build & Simulate", icon: CircuitIcon, action: go("/circuit-lab") },
      { id: "code", label: "Code Lab", hint: "AST-validated parser", group: "Build & Simulate", icon: CodeIcon, action: go("/code-lab") },
      { id: "impact-lab", label: "Impact QAOA Lab", hint: "Weighted MaxCut", group: "Build & Simulate", icon: FlaskIcon, action: go("/impact-lab") },
      { id: "learn", label: "Learning Modules", hint: "11 progressive essays", group: "Learn & Assess", icon: BookIcon, action: go("/learn") },
      { id: "materials", label: "Study Notes", hint: "39 structured sheets", group: "Learn & Assess", icon: NotesIcon, action: go("/materials") },
      { id: "anim", label: "Visual Labs", hint: "9 concept animations", group: "Learn & Assess", icon: OrbitIcon, action: go("/animations") },
      { id: "quizzes", label: "Quizzes & Challenges", hint: "Backend-graded", group: "Learn & Assess", icon: TrophyIcon, action: go("/quizzes") },
      { id: "impact", label: "Live Telemetry", hint: "Database counters", group: "Platform", icon: ChartIcon, action: go("/impact") },
      { id: "faculty", label: "Faculty Console", hint: "Educator analytics", group: "Platform", icon: UsersIcon, action: go("/instructor") },
      { id: "support", label: "Support", hint: "Help & ticket submission", group: "Platform", icon: SupportIcon, action: go("/support") },
      { id: "requests", label: "Submit Request", hint: "Verification & access requests", group: "Platform", icon: InboxIcon, action: go("/requests") },
      { id: "offline", label: "Offline Guide", hint: "Local fallback mode", group: "Platform", icon: WifiOffIcon, action: go("/offline") },
      { id: "algos", label: "All Algorithms", hint: "16 domains", group: "Algorithms", icon: AlgoIcon, action: go("/algorithms") },
      { id: "dj", label: "Deutsch-Jozsa", hint: "Oracle", group: "Algorithms", icon: AlgoIcon, action: go("/algorithms/deutsch-jozsa") },
      { id: "grover", label: "Grover's Search", hint: "Search", group: "Algorithms", icon: AlgoIcon, action: go("/algorithms/grover-search") },
      { id: "tp", label: "Quantum Teleportation", hint: "Dynamic if_test", group: "Algorithms", icon: AlgoIcon, action: go("/algorithms/quantum-teleportation") },
      { id: "qaoa", label: "QAOA MaxCut", hint: "Variational", group: "Algorithms", icon: ActivityIcon, action: go("/algorithms/qaoa") },
      { id: "vqe", label: "VQE (H2)", hint: "Chemistry", group: "Algorithms", icon: AlgoIcon, action: go("/algorithms/vqe") },
      { id: "bv", label: "Bernstein-Vazirani", hint: "Hidden bitstring", group: "Algorithms", icon: AlgoIcon, action: go("/algorithms/bernstein-vazirani") },
    ];
    if (isAdmin) {
      base.splice(14, 0, {
        id: "admin",
        label: "Admin Console",
        hint: "Administrator governance",
        group: "Platform",
        icon: ShieldIcon,
        action: go("/admin"),
      });
    }
    return base;
  }, [isAdmin, onClose, router]);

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
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/45 px-4 pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Command menu"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-lg border border-line-strong bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
          <SearchIcon className="h-4 w-4 shrink-0 text-ink-subtle" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Search modules, algorithms, labs, and tools"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a module, algorithm, lab, or tool..."
            className="w-full rounded bg-transparent text-sm text-ink placeholder:text-ink-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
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
                    className={`flex w-full items-center justify-between gap-3 rounded px-2.5 py-2 text-left text-xs transition ${
                      active ? "bg-highlight text-highlight-ink" : "text-ink-muted hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-accent" />
                      <span className="truncate font-medium text-ink">{item.label}</span>
                    </span>
                    <span className="shrink-0 truncate text-[11px] text-ink-subtle">{item.hint}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}

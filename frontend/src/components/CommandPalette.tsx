"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Code2,
  Cpu,
  FileText,
  FlaskConical,
  GitBranch,
  Home,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Search,
  Sparkles,
  Sun,
  Trophy,
  Users,
  WifiOff,
} from "lucide-react";

interface CommandItem {
  id: string;
  label: string;
  group: string;
  hint: string;
  icon: React.ReactNode;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export default function CommandPalette({
  open,
  onClose,
  isDark,
  onToggleTheme,
}: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const go = (href: string) => () => {
      router.push(href);
      onClose();
    };
    return [
      { id: "home", label: "Overview", group: "Workspace", hint: "/", icon: <Home className="h-3.5 w-3.5" />, action: go("/") },
      { id: "dashboard", label: "Dashboard & Learning Map", group: "Workspace", hint: "/dashboard", icon: <LayoutDashboard className="h-3.5 w-3.5" />, action: go("/dashboard") },
      { id: "mentor", label: "Ask QT Mentor", group: "Workspace", hint: "/mentor", icon: <MessageSquare className="h-3.5 w-3.5" />, action: go("/mentor") },
      { id: "circuit-lab", label: "Circuit Lab", group: "Build & Simulate", hint: "1–8q Aer composer", icon: <Cpu className="h-3.5 w-3.5" />, action: go("/circuit-lab") },
      { id: "code-lab", label: "Code Lab", group: "Build & Simulate", hint: "AST-safe Qiskit DSL", icon: <Code2 className="h-3.5 w-3.5" />, action: go("/code-lab") },
      { id: "algorithms", label: "Algorithms Directory", group: "Build & Simulate", hint: "6 verified algos", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms") },
      { id: "impact-lab", label: "Impact QAOA Lab", group: "Build & Simulate", hint: "MaxCut graphs", icon: <FlaskConical className="h-3.5 w-3.5" />, action: go("/impact-lab") },
      { id: "learn", label: "Learning Modules", group: "Learn & Assess", hint: "11 essays", icon: <BookOpen className="h-3.5 w-3.5" />, action: go("/learn") },
      { id: "materials", label: "Course Study Notes", group: "Learn & Assess", hint: "39 revision sheets", icon: <FileText className="h-3.5 w-3.5" />, action: go("/materials") },
      { id: "animations", label: "Visual Labs & Bloch", group: "Learn & Assess", hint: "9 interactives", icon: <Sparkles className="h-3.5 w-3.5" />, action: go("/animations") },
      { id: "quizzes", label: "Quizzes & Challenges", group: "Learn & Assess", hint: "Backend-graded", icon: <Trophy className="h-3.5 w-3.5" />, action: go("/quizzes") },
      { id: "algo-dj", label: "Deutsch–Jozsa", group: "Algorithms", hint: "2q oracle", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/deutsch-jozsa") },
      { id: "algo-grover", label: "Grover's Search", group: "Algorithms", hint: "O(√N) boost", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/grover-search") },
      { id: "algo-tele", label: "Quantum Teleportation", group: "Algorithms", hint: "3q feed-forward", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/quantum-teleportation") },
      { id: "algo-qaoa", label: "QAOA MaxCut", group: "Algorithms", hint: "COBYLA loop", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/qaoa") },
      { id: "algo-vqe", label: "VQE (H₂ STO-3G)", group: "Algorithms", hint: "Ground state", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/vqe") },
      { id: "algo-bv", label: "Bernstein–Vazirani", group: "Algorithms", hint: "4q hidden string", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/bernstein-vazirani") },
      { id: "algo-qft", label: "Quantum Fourier Transform", group: "Algorithms", hint: "2q starter IR", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/qft") },
      { id: "algo-sdc", label: "Superdense Coding", group: "Algorithms", hint: "2 bits / 1 qubit", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/superdense-coding") },
      { id: "algo-bb84", label: "BB84 QKD", group: "Algorithms", hint: "Cryptography", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/bb84") },
      { id: "algo-qpe", label: "Quantum Phase Estimation", group: "Algorithms", hint: "Eigenphase", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/qpe") },
      { id: "algo-shor", label: "Shor's Algorithm", group: "Algorithms", hint: "Factoring guide", icon: <GitBranch className="h-3.5 w-3.5" />, action: go("/algorithms/shor") },
      { id: "impact", label: "Impact Telemetry", group: "Platform", hint: "Live DB counters", icon: <BarChart3 className="h-3.5 w-3.5" />, action: go("/impact") },
      { id: "instructor", label: "Faculty Console", group: "Platform", hint: "Educator RBAC", icon: <Users className="h-3.5 w-3.5" />, action: go("/instructor") },
      { id: "offline", label: "Offline Guide", group: "Platform", hint: "PWA status", icon: <WifiOff className="h-3.5 w-3.5" />, action: go("/offline") },
      { id: "theme", label: isDark ? "Switch to Light Theme" : "Switch to Dark Theme", group: "Actions", hint: "Appearance", icon: isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />, action: () => { onToggleTheme(); onClose(); } },
      { id: "auth", label: "Sign In / Register", group: "Actions", hint: "/auth", icon: <Activity className="h-3.5 w-3.5" />, action: go("/auth") },
    ];
  }, [router, onClose, isDark, onToggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.group.toLowerCase().includes(q) ||
        it.hint.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(Math.max(0, filtered.length - 1));
    }
  }, [filtered.length, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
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
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[14vh] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-line-strong bg-elevated shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-ink-subtle" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Jump to a page, algorithm, or action…"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          <kbd className="rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-subtle">
            ESC
          </kbd>
        </div>

        <div className="sci-scroll max-h-80 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-ink-subtle">
              No matching routes or actions.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.action}
                  className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-xs transition ${
                    selected ? "bg-accent-soft text-ink" : "text-ink-muted hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className={selected ? "text-accent" : "text-ink-subtle"}>{item.icon}</span>
                    <span className="truncate font-medium">{item.label}</span>
                    <span className="shrink-0 text-[10px] text-ink-subtle">{item.group}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-ink-subtle">{item.hint}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line bg-rail px-3.5 py-2 text-[10px] text-ink-subtle">
          <span>↑↓ navigate · ↵ open</span>
          <span>QLearn AI Command</span>
        </div>
      </div>
    </div>
  );
}

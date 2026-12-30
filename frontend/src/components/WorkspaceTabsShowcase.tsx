"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, BookOpen, Code2, Cpu, FlaskConical, GitBranch, MessageSquare, Trophy } from "lucide-react";

const WORKSPACES = [
  {
    id: "circuit",
    label: "Circuit Lab",
    icon: Cpu,
    badge: "1-8 Qubits · IR v1",
    title: "Drag, compose, and simulate on Qiskit Aer",
    desc: "Build multi-qubit circuits with 12 verified gates, step-by-step Bloch purity readouts, depolarizing/readout noise modeling, and automatic offline 4-qubit fallback.",
    code: `qc = QuantumCircuit(2, 2)\nqc.h(0)\nqc.cx(0, 1)\nqc.measure([0, 1], [0, 1])\n# Ideal: 50% |00⟩, 50% |11⟩`,
    href: "/circuit-lab",
    cta: "Open Circuit Lab",
    meta: "Live Aer 0.18.4 · Offline <=4q",
  },
  {
    id: "code",
    label: "Code Lab",
    icon: Code2,
    badge: "AST Sandboxed",
    title: "Write Qiskit Python without arbitrary exec",
    desc: "An AST allowlist parser validates imports, registers, finite rotation angles, and terminal measurements, then sends line-numbered QT diagnostics on errors.",
    code: `from qiskit import QuantumCircuit\nimport math\nqc = QuantumCircuit(2)\nqc.ry(math.pi / 2, 0)\nqc.cz(0, 1)`,
    href: "/code-lab",
    cta: "Open Code Lab",
    meta: "Zero eval/exec · Line errors",
  },
  {
    id: "algorithms",
    label: "Algorithms",
    icon: GitBranch,
    badge: "6 Aer + 11 Guides",
    title: "Verify canonical algorithms & chemistry",
    desc: "Run Deutsch-Jozsa, Bernstein-Vazirani, Grover, Teleportation (dynamic if_test), QAOA MaxCut, and H2 STO-3G VQE directly against exact reference outputs.",
    code: `POST /api/v1/algorithms/vqe/optimize\n{ "hamiltonian_mode": "h2_sto3g" }\n# E_total = -1.1373 Ha (exact)`,
    href: "/algorithms",
    cta: "Browse Algorithms",
    meta: "16 domains · Live COBYLA",
  },
  {
    id: "visual",
    label: "Visual Labs",
    icon: BookOpen,
    badge: "9 Interactives",
    title: "Manipulate Bloch vectors, phase & noise",
    desc: "Scrub step-by-step explanations covering superposition, entanglement, interference, phase flip dials, measurement statistics, decoherence, and teleportation.",
    code: `|ψ(θ, φ)⟩ = cos(θ/2)|0⟩ + e^{iφ}sin(θ/2)|1⟩\nr = (sinθ cosφ, sinθ sinφ, cosθ)`,
    href: "/animations",
    cta: "Open Visual Labs",
    meta: "100% client-side interactive",
  },
  {
    id: "impact",
    label: "Impact QAOA",
    icon: FlaskConical,
    badge: "Weighted MaxCut",
    title: "Optimize real-world civic routing graphs",
    desc: "Compare p=1 and p=2 QAOA MaxCut circuits against exact classical brute force for rural vaccine routing, microgrid balancing, and emergency shift scheduling.",
    code: `scenario = "rural-vaccine-routing"\noptimizer = "COBYLA"  # SciPy\napprox_ratio >= 0.85 vs brute force`,
    href: "/impact-lab",
    cta: "Open QAOA Lab",
    meta: "3 civic optimization scenarios",
  },
  {
    id: "quizzes",
    label: "Quizzes",
    icon: Trophy,
    badge: "Backend-Graded",
    title: "Test mastery with circuit challenges",
    desc: "Answer conceptual MCQs and build target quantum states verified via phase-sensitive statevector fidelity inside the backend grader.",
    code: `POST /api/v1/challenges/bell-state/attempts\n# Fidelity >= 0.99 required to pass\n# Persisted to Neon PostgreSQL`,
    href: "/quizzes",
    cta: "Start Assessment",
    meta: "MCQs + fidelity-checked labs",
  },
  {
    id: "mentor",
    label: "QT Mentor",
    icon: MessageSquare,
    badge: "Live Gemini AI",
    title: "Ask QT grounded on your actual counts",
    desc: "Switch across 5 languages and 3 learner levels. QT grounds answers in validated Circuit IR and Aer outputs with prompt-injection guardrails.",
    code: `mode: "live_llm"\nmodel: "gemini-3.5-flash-lite"\nlanguages: EN · Hinglish · हिं · বাং · த`,
    href: "/mentor",
    cta: "Ask QT Mentor",
    meta: "Grounding check · 5 languages",
  },
];

export default function WorkspaceTabsShowcase() {
  const [activeId, setActiveId] = useState("circuit");
  const current = WORKSPACES.find((w) => w.id === activeId) || WORKSPACES[0];

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">Interactive Workspace Preview</h2>
        <span className="font-mono text-[11px] text-ink-subtle">7 Integrated Modules</span>
      </div>

      <div className="cryo-glass overflow-hidden p-4 sm:p-5">
        <div className="mb-5 flex flex-wrap gap-1.5 border-b border-line pb-3">
          {WORKSPACES.map((w) => {
            const Icon = w.icon;
            const active = w.id === activeId;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setActiveId(w.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-accent/50 bg-accent/15 text-ink shadow-[0_0_16px_rgba(56,189,248,0.18)]"
                    : "border-transparent bg-surface/40 text-ink-muted hover:border-line hover:text-ink"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? "text-accent" : ""}`} />
                {w.label}
              </button>
            );
          })}
        </div>

        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <span className="inline-flex rounded border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-accent">
              {current.badge}
            </span>
            <h3 className="text-xl font-semibold tracking-tight text-ink">{current.title}</h3>
            <p className="text-sm leading-relaxed text-ink-muted">{current.desc}</p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href={current.href} className="sci-btn-primary px-4 py-2 text-xs">
                {current.cta} <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <span className="font-mono text-[11px] text-ink-subtle">{current.meta}</span>
            </div>
          </div>

          <div className="lg:col-span-6" style={{ perspective: "1200px" }}>
            <div
              className="rounded-xl border border-line-strong bg-code p-4 shadow-[0_24px_48px_-18px_rgba(0,0,0,0.75)] transition-transform duration-300 hover:scale-[1.01]"
              style={{ transform: "rotateY(-6deg) rotateX(3deg)" }}
            >
              <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#fb7185]/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#fbbf24]/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#34d399]/80" />
                </div>
                <span className="font-mono text-[10px] text-slate-400">{current.id}.workbench</span>
              </div>
              <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-code-fg">{current.code}</pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

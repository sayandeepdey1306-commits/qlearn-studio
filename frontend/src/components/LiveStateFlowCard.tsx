"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { CircuitIR } from "@/lib/types";

interface FlowPreset {
  id: "bell" | "super" | "hzh";
  label: string;
  title: string;
  equation: string;
  explanation: string;
  probs: { basis: string; pct: number; tone: "cyan" | "emerald" }[];
  ir: CircuitIR;
}

const PRESETS: FlowPreset[] = [
  {
    id: "bell",
    label: "H + CNOT",
    title: "Entanglement (Bell State)",
    equation: "|Φ⁺⟩ = (|00⟩ + |11⟩) / √2",
    explanation: "Hadamard puts q₀ in superposition, then CNOT links q₁ so both qubits collapse together.",
    probs: [
      { basis: "|00⟩", pct: 50, tone: "cyan" },
      { basis: "|01⟩", pct: 0, tone: "cyan" },
      { basis: "|10⟩", pct: 0, tone: "emerald" },
      { basis: "|11⟩", pct: 50, tone: "emerald" },
    ],
    ir: {
      schema_version: 1,
      qubits: 2,
      classical_bits: 2,
      operations: [
        { gate: "h", controls: [], targets: [0], parameters: [] },
        { gate: "cx", controls: [0], targets: [1], parameters: [] },
      ],
      measurements: [
        { qubit: 0, classical_bit: 0 },
        { qubit: 1, classical_bit: 1 },
      ],
    },
  },
  {
    id: "super",
    label: "H Gate",
    title: "Single-Qubit Superposition",
    equation: "|ψ⟩ = (|00⟩ + |10⟩) / √2",
    explanation: "Hadamard splits q₀ equally across |0⟩ and |1⟩ while q₁ remains separable in |0⟩.",
    probs: [
      { basis: "|00⟩", pct: 50, tone: "cyan" },
      { basis: "|01⟩", pct: 0, tone: "cyan" },
      { basis: "|10⟩", pct: 50, tone: "emerald" },
      { basis: "|11⟩", pct: 0, tone: "emerald" },
    ],
    ir: {
      schema_version: 1,
      qubits: 2,
      classical_bits: 2,
      operations: [{ gate: "h", controls: [], targets: [0], parameters: [] }],
      measurements: [
        { qubit: 0, classical_bit: 0 },
        { qubit: 1, classical_bit: 1 },
      ],
    },
  },
  {
    id: "hzh",
    label: "H · Z · H",
    title: "Phase Interference Flip",
    equation: "H Z H |0⟩ = X |0⟩ = |1⟩",
    explanation: "A Z-phase flip changes relative sign in superposition; the second H interferes constructively at |10⟩.",
    probs: [
      { basis: "|00⟩", pct: 0, tone: "cyan" },
      { basis: "|01⟩", pct: 0, tone: "cyan" },
      { basis: "|10⟩", pct: 100, tone: "emerald" },
      { basis: "|11⟩", pct: 0, tone: "emerald" },
    ],
    ir: {
      schema_version: 1,
      qubits: 2,
      classical_bits: 2,
      operations: [
        { gate: "h", controls: [], targets: [0], parameters: [] },
        { gate: "z", controls: [], targets: [0], parameters: [] },
        { gate: "h", controls: [], targets: [0], parameters: [] },
      ],
      measurements: [
        { qubit: 0, classical_bit: 0 },
        { qubit: 1, classical_bit: 1 },
      ],
    },
  },
];

export default function LiveStateFlowCard() {
  const [activeId, setActiveId] = useState<FlowPreset["id"]>("bell");
  const preset = PRESETS.find((p) => p.id === activeId) || PRESETS[0];

  return (
    <div className="sci-panel flex h-full min-w-0 flex-col justify-between gap-4 p-4 sm:p-5">
      {/* Header + Preset Toggle Pills */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-wider text-ink-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-ok shadow-[0_0_8px_#10b981]" />
            <span>Live Quantum State Flow</span>
          </div>
          <h2 className="text-base font-semibold tracking-tight text-ink sm:text-lg">{preset.title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-subtle p-0.5">
          {PRESETS.map((p) => {
            const selected = p.id === activeId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveId(p.id)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                  selected
                    ? "border border-accent/60 bg-accent-soft text-accent shadow-[0_0_12px_rgba(6,182,212,0.18)]"
                    : "border border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Quantum Wire Diagram */}
      <div className="overflow-x-auto rounded-lg border border-line bg-code px-4 py-5">
        <div className="relative min-w-[440px] space-y-6">
          {/* q0 wire */}
          <div className="relative flex h-9 items-center">
            <span className="w-14 shrink-0 font-mono text-xs text-cyan-400">
              q₀ <span className="text-slate-400">|0⟩</span>
            </span>
            <div className="relative flex-1">
              <div className="h-px w-full bg-accent/40" />
              <div className="pointer-events-none absolute -top-[2px] left-0 h-[5px] w-full overflow-hidden">
                <span className="qlearn-pulse-bar block h-full w-10 rounded-full bg-accent shadow-[0_0_12px_#06b6d4]" />
              </div>

              {/* Gates on q0 */}
              <div className="absolute left-[10%] top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded border border-accent/70 bg-[#082032] font-mono text-xs font-semibold text-accent shadow-[0_0_14px_rgba(6,182,212,0.28)]">
                H
              </div>

              {preset.id === "hzh" && (
                <>
                  <div className="absolute left-[34%] top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded border border-[#8b5cf6]/80 bg-[#1e153d] font-mono text-xs font-semibold text-[#c4b5fd] shadow-[0_0_14px_rgba(139,92,246,0.3)]">
                    Z
                  </div>
                  <div className="absolute left-[58%] top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded border border-accent/70 bg-[#082032] font-mono text-xs font-semibold text-accent shadow-[0_0_14px_rgba(6,182,212,0.28)]">
                    H
                  </div>
                </>
              )}

              {preset.id === "bell" && (
                <>
                  {/* Vertical connector to q1 */}
                  <div className="pointer-events-none absolute left-[46%] top-1/2 h-[60px] w-[2px] -translate-x-1/2 bg-accent/80 shadow-[0_0_10px_rgba(6,182,212,0.45)]" />
                  <div className="absolute left-[46%] top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_12px_#06b6d4]" />
                </>
              )}

              <div className="absolute right-0 top-1/2 flex h-7 w-9 -translate-y-1/2 items-center justify-center rounded border border-line-strong bg-surface font-mono text-[10px] font-medium text-ink">
                M₀
              </div>
            </div>
          </div>

          {/* q1 wire */}
          <div className="relative flex h-9 items-center">
            <span className="w-14 shrink-0 font-mono text-xs text-slate-300">
              q₁ <span className="text-slate-400">|0⟩</span>
            </span>
            <div className="relative flex-1">
              <div className="h-px w-full bg-line-strong" />
              <div className="pointer-events-none absolute -top-[2px] left-0 h-[5px] w-full overflow-hidden">
                <span className="qlearn-pulse-bar-delayed block h-full w-8 rounded-full bg-ok shadow-[0_0_12px_#10b981]" />
              </div>

              {preset.id === "bell" && (
                <div className="absolute left-[46%] top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded border border-accent/80 bg-[#082032] font-mono text-sm font-bold text-accent shadow-[0_0_14px_rgba(6,182,212,0.3)]">
                  ⊕
                </div>
              )}

              <div className="absolute right-0 top-1/2 flex h-7 w-9 -translate-y-1/2 items-center justify-center rounded border border-line-strong bg-surface font-mono text-[10px] font-medium text-ink">
                M₁
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Equation + Explanation */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-4">
        <div className="shrink-0 rounded-md border border-line-strong bg-subtle px-3 py-1.5 font-mono text-xs font-medium text-accent">
          {preset.equation}
        </div>
        <p className="text-xs leading-relaxed text-ink-muted">{preset.explanation}</p>
      </div>

      {/* 4 Basis Probability Mini-Cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {preset.probs.map((item) => (
          <div key={item.basis} className="rounded-md border border-line bg-code px-2.5 py-2">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-slate-300">{item.basis}</span>
              <span className={item.tone === "emerald" ? "text-emerald-400" : "text-cyan-400"}>{item.pct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  item.tone === "emerald" ? "bg-emerald-500 shadow-[0_0_8px_#10b981]" : "bg-cyan-500 shadow-[0_0_8px_#06b6d4]"
                }`}
                style={{ width: `${item.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[11px] text-ink-subtle">
        <span className="font-mono">Powered by Qiskit Aer 0.18.4 · Canonical Circuit IR v1</span>
        <Link
          href={`/circuit-lab?load=${encodeURIComponent(JSON.stringify(preset.ir))}`}
          className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
        >
          Build in 8-Qubit Lab <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

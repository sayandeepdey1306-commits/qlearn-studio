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
  probs: { basis: string; pct: number; tone: "accent" | "gold" }[];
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
      { basis: "|00⟩", pct: 50, tone: "accent" },
      { basis: "|01⟩", pct: 0, tone: "accent" },
      { basis: "|10⟩", pct: 0, tone: "gold" },
      { basis: "|11⟩", pct: 50, tone: "gold" },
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
      { basis: "|00⟩", pct: 50, tone: "accent" },
      { basis: "|01⟩", pct: 0, tone: "accent" },
      { basis: "|10⟩", pct: 50, tone: "gold" },
      { basis: "|11⟩", pct: 0, tone: "gold" },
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
      { basis: "|00⟩", pct: 0, tone: "accent" },
      { basis: "|01⟩", pct: 0, tone: "accent" },
      { basis: "|10⟩", pct: 100, tone: "gold" },
      { basis: "|11⟩", pct: 0, tone: "gold" },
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
    <div className="cryo-glass flex h-full min-w-0 flex-col justify-between gap-4 p-5">
      {/* Header + Separate Bordered Mode Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-wider text-ink-subtle">
            <span className="h-2 w-2 rounded-full bg-gold" />
            <span>Live Quantum State Flow</span>
          </div>
          <h2 className="text-base font-semibold text-ink">{preset.title}</h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => {
            const selected = p.id === activeId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveId(p.id)}
                className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                  selected
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line bg-subtle text-ink-muted hover:border-line-strong hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Quantum Wire Diagram */}
      <div className="overflow-x-auto rounded-lg border border-line bg-canvas/80 px-4 py-6">
        <div className="relative min-w-[440px] space-y-6">
          {/* q0 wire */}
          <div className="relative flex h-9 items-center">
            <span className="w-16 shrink-0 font-mono text-xs text-gold">q₀ |0⟩</span>
            <div className="relative flex-1">
              <div className="h-[2px] w-full bg-line-strong" />
              <div className="pointer-events-none absolute -top-2 left-0 h-4 w-full overflow-hidden">
                <span className="qlearn-pulse-bar block h-2 w-8 rounded-full bg-gold" />
              </div>

              {/* Hollow crisp 2px border H gate */}
              <div className="absolute left-[10%] top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md border-2 border-accent bg-surface font-mono text-xs font-semibold text-accent">
                H
              </div>

              {preset.id === "hzh" && (
                <>
                  <div className="absolute left-[34%] top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md border-2 border-gold bg-surface font-mono text-xs font-semibold text-gold">
                    Z
                  </div>
                  <div className="absolute left-[58%] top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md border-2 border-accent bg-surface font-mono text-xs font-semibold text-accent">
                    H
                  </div>
                </>
              )}

              {preset.id === "bell" && (
                <>
                  {/* Vertical connector to q1 */}
                  <div className="pointer-events-none absolute left-[42%] top-1/2 h-[60px] w-[2px] -translate-x-1/2 bg-accent" />
                  <div className="absolute left-[42%] top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" />
                </>
              )}

              <div className="absolute right-0 top-1/2 flex h-7 w-9 -translate-y-1/2 items-center justify-center rounded border border-line bg-elevated font-mono text-[10px] font-medium text-ink">
                M₀
              </div>
            </div>
          </div>

          {/* q1 wire */}
          <div className="relative flex h-9 items-center">
            <span className="w-16 shrink-0 font-mono text-xs text-accent">q₁ |0⟩</span>
            <div className="relative flex-1">
              <div className="h-[2px] w-full bg-line-strong" />
              <div className="pointer-events-none absolute -top-2 left-0 h-4 w-full overflow-hidden">
                <span className="qlearn-pulse-bar-delayed block h-2 w-8 rounded-full bg-accent" />
              </div>

              {preset.id === "bell" && (
                <div className="absolute left-[42%] top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md border-2 border-accent bg-surface font-mono text-sm font-bold text-accent">
                  ⊕
                </div>
              )}

              <div className="absolute right-0 top-1/2 flex h-7 w-9 -translate-y-1/2 items-center justify-center rounded border border-line bg-elevated font-mono text-[10px] font-medium text-ink">
                M₁
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Equation + Explanation */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-4">
        <div className="shrink-0 rounded-md border border-line bg-subtle px-3 py-1.5 font-mono text-xs font-medium text-accent">
          {preset.equation}
        </div>
        <p className="text-xs leading-relaxed text-ink-muted">{preset.explanation}</p>
      </div>

      {/* 4 Basis Probability Mini-Cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {preset.probs.map((item) => (
          <div key={item.basis} className="rounded-md border border-line bg-subtle/70 p-2">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-ink-muted">{item.basis}</span>
              <span className={item.tone === "gold" ? "text-gold" : "text-accent"}>{item.pct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-canvas/80">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  item.tone === "gold" ? "bg-gold" : "bg-accent"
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

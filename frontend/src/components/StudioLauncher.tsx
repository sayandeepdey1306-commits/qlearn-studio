"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";

const TABS = [
  {
    id: "circuit",
    label: "Circuit Lab",
    title: "Gate composer with live Aer noise modeling",
    desc: "Build 1–8 qubit circuits with 12 validated gates, undo/redo history, reduced Bloch vectors, depolarizing and readout noise, plus a ≤4-qubit local fallback.",
    snippet: `qc = QuantumCircuit(2)
qc.h(0)
qc.cx(0, 1)      # Bell |Φ+⟩ entanglement
qc.measure_all() # Ideal vs. noisy Aer counts`,
    specA: { k: "Simulator", v: "Qiskit Aer 0.18.4" },
    specB: { k: "Offline fallback", v: "≤4q TS Kraus" },
    href: "/circuit-lab",
    cta: "Open Circuit Lab",
  },
  {
    id: "code",
    label: "Code Lab",
    title: "AST-validated Qiskit-like code environment",
    desc: "Write constrained QuantumCircuit code parsed directly into canonical Circuit IR v1 without arbitrary Python execution, with line-level diagnostics.",
    snippet: `from qiskit import QuantumCircuit

qc = QuantumCircuit(1, 1)
qc.h(0); qc.z(0); qc.h(0)
qc.measure(0, 0)  # Interference → |1⟩`,
    specA: { k: "Safety model", v: "Strict AST allowlist" },
    specB: { k: "Max circuit", v: "8 qubits · 128 ops" },
    href: "/code-lab",
    cta: "Open Code Lab",
  },
  {
    id: "vqe",
    label: "H₂ VQE",
    title: "Molecular hydrogen ground-state optimization",
    desc: "Run SciPy COBYLA against the 2-qubit parity-reduced H₂ (STO-3G, R = 0.735 Å) Hamiltonian and inspect chemical accuracy (< 1.6 mHa).",
    snippet: `H_el = -1.05237·II + 0.39794·IZ - 0.39794·ZI
       - 0.01128·ZZ + 0.18093·XX  # Hartree
E_total = -1.1373 Ha  # chem. accuracy met`,
    specA: { k: "Bond length", v: "0.735 Å" },
    specB: { k: "Ground fidelity", v: "1.00000" },
    href: "/algorithms/vqe",
    cta: "Open VQE solver",
  },
  {
    id: "impact",
    label: "Impact QAOA",
    title: "Weighted MaxCut civic logistics optimization",
    desc: "Map cold-chain routing, solar microgrid balancing, and disaster-shift scheduling onto Ising cost Hamiltonians benchmarked against brute force.",
    snippet: `scenario = "rural-vaccine-routing"
# QAOA (p=2) vs. exact classical brute force
expected_cut = 10.05 / 11.00  # 91.3% ratio`,
    specA: { k: "Scenarios", v: "3 weighted graphs" },
    specB: { k: "Optimizer", v: "SciPy COBYLA" },
    href: "/impact-lab",
    cta: "Open Impact Lab",
  },
];

export default function StudioLauncher() {
  const [activeId, setActiveId] = useState("circuit");
  const tab = TABS.find((t) => t.id === activeId) || TABS[0];

  return (
    <div className="sci-panel flex h-full min-w-0 flex-col justify-between overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 border-b border-line bg-rail px-3 py-2">
        {TABS.map((t) => {
          const selected = t.id === activeId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveId(t.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                selected
                  ? "border border-line bg-subtle text-ink"
                  : "border border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-5 p-4 sm:p-5">
        <div className="min-w-0 space-y-3">
          <h2 className="text-lg font-semibold tracking-tight text-ink">{tab.title}</h2>
          <p className="max-w-[62ch] text-xs leading-relaxed text-ink-muted sm:text-[13px]">{tab.desc}</p>
          <pre className="w-full max-w-full overflow-x-auto rounded-md border border-line bg-code p-3.5 font-mono text-xs leading-relaxed text-code-fg">
            {tab.snippet}
          </pre>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex gap-6 text-xs">
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-ink-subtle">{tab.specA.k}</p>
              <p className="mt-0.5 font-mono font-medium text-ink">{tab.specA.v}</p>
            </div>
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-ink-subtle">{tab.specB.k}</p>
              <p className="mt-0.5 font-mono font-medium text-ink">{tab.specB.v}</p>
            </div>
          </div>
          <Link href={tab.href} className="sci-btn-primary px-3.5 py-1.5 text-xs">
            {tab.cta} <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

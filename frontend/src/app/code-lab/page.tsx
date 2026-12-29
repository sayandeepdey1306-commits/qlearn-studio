"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircleIcon as CheckCircle2, CodeIcon as Code2, CircuitIcon as Cpu, PlayIcon as Play, ResetIcon as RotateCcw, ShieldAlertIcon as ShieldAlert, ShieldIcon as ShieldCheck } from "@/components/Icons";
import { api, ApiError } from "@/lib/api";
import type { CircuitIR, SimulationResult } from "@/lib/types";
import SimulationResults from "@/components/SimulationResults";
import MentorDrawer from "@/components/MentorDrawer";

const SAMPLES: { label: string; summary: string; code: string }[] = [
  {
    label: "Bell State",
    summary: "2q maximal entanglement",
    code: `from qiskit import QuantumCircuit

qc = QuantumCircuit(2)
qc.h(0)
qc.cx(0, 1)
qc.measure_all()`,
  },
  {
    label: "Superposition",
    summary: "1q Hadamard basis",
    code: `from qiskit import QuantumCircuit

qc = QuantumCircuit(1)
qc.h(0)
qc.measure_all()`,
  },
  {
    label: "3-Qubit GHZ",
    summary: "3q tripartite state",
    code: `from qiskit import QuantumCircuit

qc = QuantumCircuit(3)
qc.h(0)
qc.cx(0, 1)
qc.cx(1, 2)
qc.measure_all()`,
  },
  {
    label: "Phase Kick (H-Z-H)",
    summary: "Interference flips |0⟩ → |1⟩",
    code: `from qiskit import QuantumCircuit

qc = QuantumCircuit(1, 1)
qc.h(0)
qc.z(0)
qc.h(0)
qc.measure(0, 0)`,
  },
  {
    label: "Custom Rotation",
    summary: "RY(π/3) → 75% |0⟩",
    code: `from qiskit import QuantumCircuit
from math import pi

qc = QuantumCircuit(1, 1)
qc.ry(pi / 3, 0)
qc.measure(0, 0)`,
  },
];

export default function CodeLabPage() {
  const [code, setCode] = useState(SAMPLES[0].code);
  const [activeSample, setActiveSample] = useState(SAMPLES[0].label);
  const [shots, setShots] = useState(1024);
  const [loading, setLoading] = useState(false);
  const [parsedIR, setParsedIR] = useState<CircuitIR | null>(null);
  const [simId, setSimId] = useState<string | undefined>(undefined);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [qtExplanation, setQtExplanation] = useState<string | null>(null);
  const [mentorSeed, setMentorSeed] = useState("Explain what my Qiskit code does gate by gate.");
  const [rightTab, setRightTab] = useState<"ir" | "results" | "tutor">("ir");

  const handleRun = async (runSim: boolean) => {
    setLoading(true);
    setError(null);
    setErrorLine(null);
    setQtExplanation(null);
    setWarnings([]);
    if (!runSim) {
      setSimResult(null);
      setSimId(undefined);
    }
    try {
      const res = await api.parseCode(code, runSim, shots, false);
      setParsedIR(res.circuit_ir);
      setWarnings(res.warnings || []);
      setSimId(res.simulation_id);
      setSimResult(res.simulation ?? null);
      setRightTab(runSim && res.simulation ? "results" : "ir");
    } catch (err) {
      setParsedIR(null);
      setSimId(undefined);
      setSimResult(null);
      setRightTab("ir");
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorLine(err.line ?? null);
        setQtExplanation(err.qtExplanation || null);
      } else {
        setError(err instanceof Error ? err.message : "Failed to parse code.");
      }
    } finally {
      setLoading(false);
    }
  };

  const lines = code.split("\n");

  return (
    <div className="flex flex-col">
      {/* Compact top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-sans text-sm font-semibold text-ink">Code Lab</h1>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ok">
            <ShieldCheck className="h-3.5 w-3.5" /> AST-parsed: never arbitrarily executed
          </span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={shots}
            onChange={(e) => setShots(Number(e.target.value))}
            aria-label="Simulation shots"
            className="sci-input h-7 px-2 font-mono text-xs"
          >
            <option value={256}>256 shots</option>
            <option value={1024}>1024 shots</option>
            <option value={4096}>4096 shots</option>
          </select>
          <button
            type="button"
            onClick={() => handleRun(false)}
            disabled={loading}
            className="sci-btn-secondary h-7 px-2.5 text-xs"
          >
            Parse only
          </button>
          <button
            type="button"
            onClick={() => handleRun(true)}
            disabled={loading}
            className="sci-btn-primary h-7 px-3 text-xs"
          >
            <Play className="h-3 w-3" />
            {loading ? "Running…" : "Run code"}
          </button>
        </div>
      </div>

      {/* Stripe-docs-inspired 3-pane workspace */}
      <div className="grid min-h-[calc(100vh-105px)] grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)_440px]">
        {/* Left: Examples & syntax guide */}
        <aside className="space-y-5 border-b border-line bg-surface p-3.5 lg:border-b-0 lg:border-r">
          <div className="space-y-1.5">
            <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
              Example programs
            </p>
            <nav aria-label="Sample circuits" className="space-y-0.5">
              {SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setCode(s.code);
                    setActiveSample(s.label);
                    setError(null);
                    setErrorLine(null);
                    setQtExplanation(null);
                  }}
                  className={`block w-full rounded px-2.5 py-2 text-left transition ${
                    activeSample === s.label
                      ? "bg-accent-soft text-accent"
                      : "text-ink-muted hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <p className="text-xs font-medium">{s.label}</p>
                  <p className="text-[11px] text-ink-subtle">{s.summary}</p>
                </button>
              ))}
            </nav>
          </div>

          <div className="space-y-2 border-t border-line pt-4 text-[11px] text-ink-muted">
            <p className="font-semibold uppercase tracking-wider text-ink-subtle">Supported DSL</p>
            <p className="font-mono leading-relaxed text-ink">
              QuantumCircuit(n[, m])
              <br />
              h, x, y, z, s, t
              <br />
              rx, ry, rz(θ, q)
              <br />
              cx, cz, swap(a, b)
              <br />
              measure(q, c)
              <br />
              measure_all()
            </p>
            <p className="text-ink-subtle">Max 8 qubits · 128 operations · finite angles within [-1e6, 1e6].</p>
          </div>
        </aside>

        {/* Center: Monospace editor */}
        <section className="flex min-w-0 flex-col bg-canvas p-4">
          <div className="flex flex-1 flex-col overflow-hidden rounded-md border border-line bg-code">
            <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-xs text-code-fg/80">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Code2 className="h-3.5 w-3.5" /> circuit.py
              </span>
              <button
                type="button"
                onClick={() => {
                  setCode(SAMPLES[0].code);
                  setActiveSample(SAMPLES[0].label);
                  setError(null);
                  setErrorLine(null);
                  setQtExplanation(null);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-code-fg/70 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
            <div className="flex flex-1 font-mono text-[13px] leading-6">
              <div className="select-none border-r border-white/10 px-3 py-4 text-right text-code-fg/40">
                {lines.map((_, i) => (
                  <div
                    key={i}
                    className={
                      errorLine === i + 1
                        ? "rounded bg-err/30 px-1 font-semibold text-highlight"
                        : ""
                    }
                  >
                    {i + 1}
                  </div>
                ))}
              </div>
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                rows={Math.max(14, lines.length + 4)}
                spellCheck={false}
                aria-label="Safe Qiskit DSL code editor"
                className="w-full flex-1 resize-none bg-transparent p-4 font-mono text-[13px] leading-6 text-code-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight"
              />
            </div>
          </div>
        </section>

        {/* Right: Tabbed IR / Results / QT Tutor pane */}
        <aside className="flex min-w-0 flex-col border-t border-line bg-surface lg:border-l lg:border-t-0">
          <div className="flex border-b border-line px-3">
            {[
              { id: "ir", label: "Circuit IR" },
              { id: "results", label: "Simulation" },
              { id: "tutor", label: "QT Tutor" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRightTab(tab.id as "ir" | "results" | "tutor")}
                className={`border-b-2 px-3 py-2.5 text-xs font-medium transition ${
                  rightTab === tab.id
                    ? "border-accent text-accent"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="sci-scroll flex-1 overflow-y-auto p-3.5">
            {rightTab === "ir" && (
              <div className="space-y-3">
                {error && (
                  <div className="space-y-2 rounded-md border border-err/30 bg-err-soft p-3 text-xs text-err">
                    <div className="flex items-start gap-2">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <strong>Refused by safe parser:</strong>
                        <p className="mt-0.5">{error}</p>
                      </div>
                    </div>
                    {qtExplanation && (
                      <p className="border-t border-err/20 pt-2 text-ink">{qtExplanation}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMentorSeed(`Why did Code Lab refuse my code with: "${error}"? How do I fix it?`);
                        setRightTab("tutor");
                      }}
                      className="font-medium text-accent hover:underline"
                    >
                      Ask QT to explain →
                    </button>
                  </div>
                )}

                {warnings.map((w, i) => (
                  <p key={i} className="rounded-md border border-warn/30 bg-warn-soft p-2.5 text-xs text-warn">
                    {w}
                  </p>
                ))}

                {parsedIR ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-ok">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Valid IR v1 ({parsedIR.qubits}q · {parsedIR.operations.length} gates)
                      </span>
                      <Link
                        href={`/circuit-lab?load=${encodeURIComponent(JSON.stringify(parsedIR))}`}
                        className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                      >
                        <Cpu className="h-3.5 w-3.5" /> Open in Lab
                      </Link>
                    </div>
                    <pre className="max-h-[460px] overflow-auto rounded-md border border-line bg-code p-3 font-mono text-[11px] leading-relaxed text-code-fg">
                      {JSON.stringify(parsedIR, null, 2)}
                    </pre>
                  </div>
                ) : (
                  !error && (
                    <div className="rounded-md border border-dashed border-line-strong bg-canvas p-6 text-center text-xs text-ink-muted">
                      Click <strong>Run code</strong> or <strong>Parse only</strong> to inspect the canonical Circuit IR v1 output.
                    </div>
                  )
                )}
              </div>
            )}

            {rightTab === "results" &&
              (simResult ? (
                <SimulationResults result={simResult} compact />
              ) : (
                <div className="rounded-md border border-dashed border-line-strong bg-canvas p-6 text-center text-xs text-ink-muted">
                  Click <strong>Run code</strong> to simulate the parsed circuit on Qiskit Aer.
                </div>
              ))}

            {rightTab === "tutor" && (
              <MentorDrawer
                circuit={parsedIR ?? undefined}
                simulationId={simId}
                compact
                defaultQuestion={mentorSeed}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

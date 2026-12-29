"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeftIcon as ArrowLeft, CheckCircleIcon as CheckCircle2, CircuitIcon as Cpu, PlayIcon as Play, SkipBackIcon as SkipBack, SkipForwardIcon as SkipForward, SlidersIcon as Sliders, XCircleIcon as XCircle } from "@/components/Icons";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/api";
import { getReferenceAlgorithm, type ReferenceAlgorithm } from "@/lib/referenceAlgorithms";
import type {
  AlgorithmDetail,
  AlgorithmVerifyResult,
  OptimizationResult,
  SimulationResult,
} from "@/lib/types";
import SimulationResults, { BlochSphereMini } from "@/components/SimulationResults";
import MentorDrawer from "@/components/MentorDrawer";

export default function AlgorithmDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const [alg, setAlg] = useState<AlgorithmDetail | null>(null);
  const [refAlg, setRefAlg] = useState<ReferenceAlgorithm | null>(null);
  const [depthTab, setDepthTab] = useState<"tldr" | "intuition" | "technical" | "math">("intuition");
  const [simId, setSimId] = useState<string | undefined>(undefined);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [verifyRes, setVerifyRes] = useState<AlgorithmVerifyResult | null>(null);
  const [optRes, setOptRes] = useState<OptimizationResult | null>(null);
  const [vqeMode, setVqeMode] = useState<"didactic" | "h2_sto3g">("h2_sto3g");
  const [running, setRunning] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setAlg(null);
    setRefAlg(null);
    setSimId(undefined);
    setSimResult(null);
    setVerifyRes(null);
    setOptRes(null);
    setStepIdx(0);
    setError(null);
    setDepthTab("intuition");
    const refMatch = getReferenceAlgorithm(slug);
    if (refMatch) {
      setRefAlg(refMatch);
      return;
    }
    api
      .getAlgorithm(slug)
      .then((res) => setAlg(res))
      .catch((err) => setError(err instanceof Error ? err.message : "Algorithm not found."));
  }, [slug]);

  const handleSimulate = async () => {
    if (!alg) return;
    setRunning(true);
    setError(null);
    try {
      const res = await api.simulate(alg.circuit_ir, 1024, undefined, true);
      setSimId(res.simulation_id);
      setSimResult(res.result);
      setStepIdx(res.result.steps ? res.result.steps.length - 1 : 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed.");
    } finally {
      setRunning(false);
    }
  };

  const handleVerifyCheckpoint = async () => {
    if (!alg) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await api.verifyAlgorithm(alg.slug, 1024, 42);
      setVerifyRes(res);
      setSimResult(res.simulation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkpoint verification failed.");
    } finally {
      setVerifying(false);
    }
  };

  const handleOptimize = async () => {
    if (!alg) return;
    setOptimizing(true);
    setError(null);
    try {
      const res = await api.optimizeAlgorithm(alg.slug, {
        max_iter: alg.slug === "vqe" ? 60 : 40,
        hamiltonian_mode: alg.slug === "vqe" ? vqeMode : undefined,
      });
      setOptRes(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Optimization failed.");
    } finally {
      setOptimizing(false);
    }
  };

  if (error && !alg && !refAlg) {
    return <p className="rounded-md border border-err/25 bg-err-soft p-3 text-sm text-err">{error}</p>;
  }

  if (refAlg) {
    const tabContent =
      depthTab === "tldr"
        ? refAlg.tldr
        : depthTab === "intuition"
        ? refAlg.intuition
        : depthTab === "technical"
        ? refAlg.technical
        : refAlg.mathematics;
    return (
      <div className="space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <Link href="/algorithms" className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-accent">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to algorithms
          </Link>
          <span className="rounded border border-line bg-subtle px-2 py-0.5 font-mono text-[10.5px] text-ink-muted">
            Reference Guide · {refAlg.starter_circuit ? "Starter IR Included" : "Conceptual"}
          </span>
        </div>

        <section className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
                {refAlg.category} · {refAlg.qubits} qubits · {refAlg.difficulty}
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-ink">{refAlg.title}</h1>
              <p className="max-w-2xl text-sm text-ink-muted">{refAlg.summary}</p>
            </div>
            {refAlg.starter_circuit && (
              <Link
                href={`/circuit-lab?load=${encodeURIComponent(JSON.stringify(refAlg.starter_circuit))}`}
                className="sci-btn-primary px-3.5 py-2 text-xs"
              >
                <Cpu className="h-3.5 w-3.5" /> Open starter circuit in Lab
              </Link>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="space-y-5">
              <div className="sci-panel overflow-hidden">
                <div className="flex flex-wrap gap-1 border-b border-line bg-rail px-3 py-2">
                  {(
                    [
                      ["tldr", "TL;DR"],
                      ["intuition", "Intuition"],
                      ["technical", "Technical"],
                      ["math", "Mathematics"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDepthTab(id)}
                      className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                        depthTab === id ? "bg-subtle text-ink border border-line" : "text-ink-muted hover:text-ink border border-transparent"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p
                  className={`p-5 text-sm leading-relaxed ${
                    depthTab === "math" ? "font-mono text-xs text-ink" : "text-ink-muted"
                  }`}
                >
                  {tabContent}
                </p>
              </div>

              <div className="grid gap-4 border-y border-line py-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <h2 className="font-mono text-[10.5px] uppercase tracking-wider text-ink-subtle">Problem solved</h2>
                  <p className="text-xs leading-relaxed text-ink-muted">{refAlg.problem_statement}</p>
                </div>
                <div className="space-y-1">
                  <h2 className="font-mono text-[10.5px] uppercase tracking-wider text-ink-subtle">Classical vs. quantum</h2>
                  <p className="text-xs leading-relaxed text-ink-muted">{refAlg.classical_vs_quantum}</p>
                </div>
              </div>

              <div className="space-y-2.5">
                <h2 className="text-sm font-semibold text-ink">Step-by-step circuit overview</h2>
                <ol className="space-y-1.5 text-xs text-ink-muted">
                  {refAlg.steps_walkthrough.map((st, idx) => (
                    <li key={idx} className="flex gap-2.5 rounded-md border border-line bg-surface px-3 py-2">
                      <span className="font-mono text-[11px] text-accent">{idx + 1}.</span>
                      <span>{st}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <p className="rounded-md border border-warn/25 bg-warn-soft px-3.5 py-2.5 text-xs text-warn">
                <strong>Limitations:</strong> {refAlg.limitations}
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <h2 className="font-mono text-[10.5px] uppercase tracking-wider text-ink-subtle">Reference Qiskit Snippet</h2>
                <pre className="overflow-x-auto rounded-md border border-line bg-code p-4 font-mono text-xs leading-relaxed text-code-fg">
                  {refAlg.code_snippet}
                </pre>
              </div>
              <MentorDrawer
                circuit={refAlg.starter_circuit}
                compact
                defaultQuestion={`Explain ${refAlg.title} step by step and how it compares classically.`}
              />
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (!alg) return <p className="text-sm text-ink-muted">Loading algorithm…</p>;

  const steps = simResult?.steps;
  const activeStep = steps && steps[stepIdx] ? steps[stepIdx] : null;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <Link href="/algorithms" className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-accent">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to algorithms
        </Link>
        <nav className="flex flex-wrap gap-4 text-xs text-ink-muted">
          <a href="#overview" className="hover:text-accent">Overview</a>
          {alg.supports_optimization && <a href="#optimizer" className="hover:text-accent">Optimizer</a>}
          <a href="#simulation" className="hover:text-accent">Simulation</a>
          <a href="#tutor" className="hover:text-accent">QT Tutor</a>
        </nav>
      </div>

      {/* Technical documentation header & actions */}
      <section id="overview" className="scroll-mt-20 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
              {alg.category} · {alg.qubits} qubits · {alg.difficulty}
            </p>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {alg.title}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/circuit-lab?load=${encodeURIComponent(JSON.stringify(alg.circuit_ir))}`}
              className="sci-btn-secondary px-3 py-2 text-xs"
            >
              <Cpu className="h-3.5 w-3.5" /> Open in Lab
            </Link>
            <button
              type="button"
              onClick={handleVerifyCheckpoint}
              disabled={verifying}
              className="sci-btn-secondary px-3 py-2 text-xs"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-ok" />
              {verifying ? "Grading…" : "Verify checkpoint"}
            </button>
            <button
              type="button"
              onClick={handleSimulate}
              disabled={running}
              className="sci-btn-primary px-4 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? "Running Aer…" : "Execute algorithm"}
            </button>
          </div>
        </div>

        {error && <p className="rounded-md border border-err/25 bg-err-soft p-3 text-xs text-err">{error}</p>}

        {verifyRes && (
          <div
            className={`rounded-md border p-4 text-xs ${
              verifyRes.passed
                ? "border-ok/30 bg-ok-soft text-ok"
                : "border-err/25 bg-err-soft text-err"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                {verifyRes.passed ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                Checkpoint {verifyRes.passed ? "passed" : "failed"}
              </span>
              <Link href="/quizzes" className="font-medium underline">
                Take algorithms quiz →
              </Link>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              {verifyRes.checks.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Two-column editorial explanation + dark matte Qiskit snippet */}
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-5">
            <div className="grid gap-4 border-y border-line py-4 sm:grid-cols-2">
              <div className="space-y-1">
                <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Problem statement
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">{alg.problem_statement}</p>
              </div>
              <div className="space-y-1">
                <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Theoretical output
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">{alg.expected_output.interpretation}</p>
              </div>
            </div>

            <div className="sci-panel overflow-hidden">
              <div className="flex flex-wrap gap-1 border-b border-line bg-rail px-3 py-2">
                {(
                  [
                    ["tldr", "TL;DR"],
                    ["intuition", "Intuition"],
                    ["technical", "Technical"],
                    ["math", "Mathematics"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDepthTab(id)}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                      depthTab === id
                        ? "border border-line bg-subtle text-ink"
                        : "border border-transparent text-ink-muted hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p
                className={`p-4 text-sm leading-relaxed ${
                  depthTab === "math" ? "font-mono text-xs text-ink" : "text-ink-muted"
                }`}
              >
                {depthTab === "tldr"
                  ? alg.summary
                  : depthTab === "intuition"
                  ? alg.beginner_explanation
                  : depthTab === "technical"
                  ? `${alg.problem_statement} Expected output: ${alg.expected_output.interpretation}`
                  : alg.math_intuition}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
              Safe Qiskit DSL
            </h2>
            <pre className="overflow-x-auto rounded-md border border-line bg-code p-4 font-mono text-xs leading-relaxed text-code-fg">
              {alg.code_snippet}
            </pre>
          </div>
        </div>
      </section>

      {/* Variational Classical Optimization Loop (QAOA & VQE) */}
      {alg.supports_optimization && (
        <section id="optimizer" className="scroll-mt-20 space-y-4 rounded-md border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-ink">
                <Sliders className="h-4 w-4 text-accent" />
                Variational Optimization Loop (SciPy COBYLA)
              </h2>
              <p className="text-xs text-ink-muted">
                Executes real statevector expectation evaluations inside SciPy COBYLA from a non-optimal initial angle.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {alg.slug === "vqe" && (
                <select
                  value={vqeMode}
                  onChange={(e) => setVqeMode(e.target.value as "didactic" | "h2_sto3g")}
                  aria-label="VQE Hamiltonian selection"
                  className="sci-input px-2.5 py-1.5 text-xs"
                >
                  <option value="h2_sto3g">Real H₂ (STO-3G, R=0.735 Å)</option>
                  <option value="didactic">Didactic (Z₀Z₁ − X₀X₁)</option>
                </select>
              )}
              <button
                type="button"
                onClick={handleOptimize}
                disabled={optimizing}
                className="sci-btn-primary px-3.5 py-1.5 text-xs"
              >
                {optimizing ? "Optimizing…" : "Run optimization"}
              </button>
            </div>
          </div>

          {optRes && (
            <div className="space-y-4 border-t border-line pt-4">
              <div className="grid gap-4 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-ink-subtle">Hamiltonian</div>
                  <div className="mt-0.5 font-mono font-semibold text-ink">{optRes.hamiltonian}</div>
                </div>
                <div>
                  <div className="text-ink-subtle">Initial → Optimal</div>
                  <div className="mt-0.5 font-mono font-semibold text-accent">
                    {optRes.initial_value.toFixed(4)} → {optRes.optimal_value.toFixed(4)}
                  </div>
                </div>
                <div>
                  <div className="text-ink-subtle">Exact optimum</div>
                  <div className="mt-0.5 font-mono font-semibold text-ink">
                    {optRes.exact_optimum.toFixed(4)}
                    {optRes.total_molecular_energy_ha !== undefined && (
                      <span className="block text-[10px] font-normal text-ok">
                        Total E: {optRes.total_molecular_energy_ha.toFixed(4)} Ha{" "}
                        {optRes.chemical_accuracy_met ? "(chem. accuracy)" : ""}
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-ink-subtle">Iterations / converged</div>
                  <div className="mt-0.5 font-mono font-semibold text-ink">
                    {optRes.iterations} · {optRes.converged ? "Yes" : "No"}
                  </div>
                </div>
              </div>

              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={optRes.history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                    <XAxis dataKey="iteration" stroke="var(--chart-axis)" fontSize={11} />
                    <YAxis stroke="var(--chart-axis)" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--surface)",
                        borderColor: "var(--line-strong)",
                        color: "var(--ink)",
                      }}
                    />
                    <Line type="monotone" dataKey="value" stroke="var(--accent)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="font-mono text-[11px] text-ink-muted">
                Optimal parameters: {JSON.stringify(optRes.optimal_parameters)}
                {optRes.ground_state_fidelity !== undefined
                  ? ` · Ground-state fidelity: ${optRes.ground_state_fidelity.toFixed(5)}`
                  : ""}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Gate-by-gate step playback */}
      {steps && steps.length > 0 && activeStep && (
        <section className="space-y-3 rounded-md border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold text-ink">
                Step {activeStep.step_index} / {steps.length - 1}: {activeStep.label}
              </h2>
              <p className="text-xs text-ink-muted">{activeStep.narration}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                disabled={stepIdx === 0}
                aria-label="Previous step"
                className="sci-btn-secondary p-1"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={steps.length - 1}
                value={stepIdx}
                onChange={(e) => setStepIdx(Number(e.target.value))}
                aria-label="Algorithm step scrubber"
                className="w-28 accent-[var(--accent)]"
              />
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                disabled={stepIdx === steps.length - 1}
                aria-label="Next step"
                className="sci-btn-secondary p-1"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {activeStep.bloch_vectors.map((vec) => (
              <BlochSphereMini key={vec.qubit} vec={vec} />
            ))}
          </div>
        </section>
      )}

      {/* Simulation output & QT Tutor */}
      <div id="simulation" className="grid scroll-mt-20 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {simResult ? (
            <SimulationResults result={simResult} />
          ) : (
            <div className="rounded-md border border-dashed border-line-strong bg-surface p-8 text-center text-sm text-ink-muted">
              Click <strong>Execute algorithm</strong> or <strong>Verify checkpoint</strong> above to run on Qiskit Aer.
            </div>
          )}
        </div>
        <div id="tutor" className="scroll-mt-20 xl:col-span-1">
          <MentorDrawer
            circuit={alg.circuit_ir}
            simulationId={simId}
            compact
            defaultQuestion={`Walk me through how ${alg.title} achieves its result.`}
          />
        </div>
      </div>
    </div>
  );
}

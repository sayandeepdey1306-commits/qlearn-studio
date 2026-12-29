"use client";

import { useEffect, useState } from "react";
import { PlayIcon as Play } from "@/components/Icons";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import type { ImpactScenario, ImpactSolveResult } from "@/lib/types";

export default function ImpactLabPage() {
  const [scenarios, setScenarios] = useState<ImpactScenario[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [depthP, setDepthP] = useState<number>(2);
  const [loading, setLoading] = useState(true);
  const [solving, setSolving] = useState(false);
  const [result, setResult] = useState<ImpactSolveResult | null>(null);
  const [solvedDepth, setSolvedDepth] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getImpactCases()
      .then((res) => {
        setScenarios(res.scenarios);
        if (res.scenarios.length > 0) {
          setSelectedSlug(res.scenarios[0].slug);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load impact scenarios."))
      .finally(() => setLoading(false));
  }, []);

  const activeScenario = scenarios.find((s) => s.slug === selectedSlug) || null;
  const activeAssignment =
    result && result.scenario.slug === selectedSlug ? result.recommended_bitstring : null;

  const handleSolve = async () => {
    if (!selectedSlug) return;
    setSolving(true);
    setError(null);
    try {
      const res = await api.solveImpactCase(selectedSlug, { depth_p: depthP, max_iter: 60 });
      setResult(res);
      setSolvedDepth(depthP);
    } catch (err) {
      setError(err instanceof Error ? err.message : "QAOA optimization failed.");
    } finally {
      setSolving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 py-4">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-2">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            Applied QAOA Sandbox
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Real-World Impact Optimization Lab
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
            Solve weighted MaxCut civic logistics problems using Qiskit{" "}
            <code className="rounded bg-subtle px-1 py-0.5 font-mono text-xs text-ink">Statevector</code>{" "}
            + SciPy COBYLA optimization, benchmarked side-by-side against exact classical brute-force optima.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={depthP}
            onChange={(e) => setDepthP(Number(e.target.value))}
            className="sci-input px-3 py-2 text-xs"
            aria-label="QAOA circuit depth p"
          >
            <option value={1}>QAOA Depth p = 1</option>
            <option value={2}>QAOA Depth p = 2</option>
          </select>
          <button
            type="button"
            disabled={solving || !selectedSlug}
            onClick={handleSolve}
            className="sci-btn-primary px-4 py-2 text-xs"
          >
            <Play className="h-3.5 w-3.5" />
            {solving ? "Optimizing QAOA..." : "Solve with Qiskit QAOA"}
          </button>
        </div>
      </header>

      {error && (
        <p className="rounded-md border border-err/30 bg-err-soft px-4 py-3 text-xs text-err" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading civic optimization scenarios...</p>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            {scenarios.map((s) => {
              const active = s.slug === selectedSlug;
              return (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => {
                    setSelectedSlug(s.slug);
                    setError(null);
                  }}
                  className={`rounded-lg border p-4 text-left transition ${
                    active
                      ? "border-accent bg-accent-soft"
                      : "border-line bg-surface hover:border-line-strong"
                  }`}
                >
                  <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-accent">
                    {s.sdg}
                  </p>
                  <h2 className="mt-1 font-serif text-base font-semibold text-ink">{s.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{s.summary}</p>
                  <p className="mt-3 font-mono text-[11px] text-ink-subtle">
                    {s.nodes.length} nodes (qubits) · {s.edges.length} weighted conflicts
                  </p>
                </button>
              );
            })}
          </div>

          {activeScenario && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="sci-panel space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-ink">
                    {activeScenario.title}: Partition Graph
                  </h2>
                  {activeAssignment && (
                    <span className="rounded border border-ok/30 bg-ok-soft px-2 py-0.5 font-mono text-[11px] font-medium text-ok">
                      Best QAOA Split: |{activeAssignment}⟩
                    </span>
                  )}
                </div>

                <div className="overflow-hidden rounded-md border border-line bg-subtle p-3">
                  <svg viewBox="0 0 360 225" className="h-60 w-full" role="img" aria-label={`MaxCut partition graph for ${activeScenario.title}`}>
                    {activeScenario.edges.map((e, i) => {
                      const nu = activeScenario.nodes.find((n) => n.id === e.u)!;
                      const nv = activeScenario.nodes.find((n) => n.id === e.v)!;
                      const isCut =
                        activeAssignment !== null && activeAssignment[e.u] !== activeAssignment[e.v];
                      const mx = (nu.x + nv.x) / 2;
                      const my = (nu.y + nv.y) / 2;
                      return (
                        <g key={i}>
                          <line
                            x1={nu.x}
                            y1={nu.y}
                            x2={nv.x}
                            y2={nv.y}
                            stroke={isCut ? "var(--ok)" : "var(--line-strong)"}
                            strokeWidth={isCut ? 2.75 : 1.5}
                            strokeDasharray={isCut ? undefined : "4 4"}
                          />
                          <rect
                            x={mx - 28}
                            y={my - 9}
                            width={56}
                            height={18}
                            rx={4}
                            fill="var(--surface)"
                            stroke={isCut ? "var(--ok)" : "var(--line-strong)"}
                            strokeWidth={0.9}
                          />
                          <text
                            x={mx}
                            y={my + 3}
                            textAnchor="middle"
                            fontSize={9}
                            fill={isCut ? "var(--ok)" : "var(--ink-muted)"}
                            className="font-mono"
                          >
                            w={e.weight}
                          </text>
                        </g>
                      );
                    })}

                    {activeScenario.nodes.map((node) => {
                      const groupBit = activeAssignment ? activeAssignment[node.id] : null;
                      const fill =
                        groupBit === "0"
                          ? "var(--accent)"
                          : groupBit === "1"
                          ? "var(--ink)"
                          : "var(--surface)";
                      const stroke =
                        groupBit === "0"
                          ? "var(--accent)"
                          : groupBit === "1"
                          ? "var(--ink)"
                          : "var(--line-strong)";
                      const textFill = groupBit === null ? "var(--ink)" : "var(--bg)";
                      return (
                        <g key={node.id}>
                          <circle cx={node.x} cy={node.y} r={20} fill={fill} stroke={stroke} strokeWidth={1.75} />
                          <text
                            x={node.x}
                            y={node.y + 4}
                            textAnchor="middle"
                            fontSize={11}
                            fontWeight="600"
                            fill={textFill}
                            className="font-mono"
                          >
                            q{node.id}
                          </text>
                          <text
                            x={node.x}
                            y={node.y + 34}
                            textAnchor="middle"
                            fontSize={10}
                            fill="var(--ink-muted)"
                          >
                            {node.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="flex flex-wrap gap-4 text-[11px] text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    Bit 0: {activeScenario.group_labels["0"]}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-ink" />
                    Bit 1: {activeScenario.group_labels["1"]}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 bg-ok" />
                    Cut edge (maximized objective)
                  </span>
                </div>
              </div>

              <div className="sci-panel space-y-4 p-5">
                <h2 className="text-sm font-semibold text-ink">
                  Qiskit QAOA vs. Exact Classical Brute-Force Optimum
                </h2>

                {!result || result.scenario.slug !== selectedSlug ? (
                  <div className="flex h-64 items-center justify-center rounded-md border border-dashed border-line-strong bg-subtle p-6 text-center text-xs leading-relaxed text-ink-muted">
                    <p className="max-w-md">
                      Select <strong className="font-medium text-ink">Solve with Qiskit QAOA</strong> to run COBYLA variational optimization over the weighted MaxCut cost Hamiltonian for{" "}
                      <strong className="font-medium text-ink">{activeScenario.title}</strong>.
                    </p>
                  </div>
                ) : (
                  <>
                    {solvedDepth !== null && solvedDepth !== depthP && (
                      <p className="rounded-md border border-warn/30 bg-warn-soft px-3 py-2 text-xs text-warn">
                        Showing previous run at <strong>p = {solvedDepth}</strong>. Click <strong>Solve with Qiskit QAOA</strong> to recompute at <strong>p = {depthP}</strong>.
                      </p>
                    )}
                    <div className="grid grid-cols-2 overflow-hidden rounded-md border border-line sm:grid-cols-4">
                      {[
                        { label: "QAOA Expected", value: result.expected_cut_value.toFixed(2), tone: "text-accent" },
                        { label: "Exact Optimum", value: result.exact_classical_optimum.toFixed(2), tone: "text-ok" },
                        { label: "Approx. Ratio", value: `${(result.approximation_ratio * 100).toFixed(1)}%`, tone: "text-ink" },
                        { label: "P(Optimal)", value: `${(result.probability_of_exact_optimum * 100).toFixed(1)}%`, tone: "text-ink" },
                      ].map((metric, idx) => (
                        <div
                          key={metric.label}
                          className={`bg-surface p-3 ${idx > 0 ? "border-l border-line" : ""}`}
                        >
                          <p className="text-[10px] uppercase tracking-wider text-ink-subtle">{metric.label}</p>
                          <p className={`mt-0.5 font-mono text-base font-semibold ${metric.tone}`}>
                            {metric.value}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={result.history}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                          <XAxis dataKey="iteration" stroke="var(--chart-axis)" fontSize={10} />
                          <YAxis stroke="var(--chart-axis)" fontSize={10} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "var(--surface)",
                              borderColor: "var(--line-strong)",
                              borderRadius: "0.375rem",
                              color: "var(--ink)",
                              fontSize: "12px",
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="value"
                            name="Expected Cut ⟨H_C⟩"
                            stroke="var(--accent)"
                            strokeWidth={2}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-ink-muted">
                        Top Bitstring Assignments ({result.optimizer}, {result.iterations} evaluations)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {result.top_states.map((st) => (
                          <span
                            key={st.bits}
                            className={`rounded border px-2 py-1 font-mono text-[11px] ${
                              st.is_optimal
                                ? "border-ok/35 bg-ok-soft text-ok"
                                : "border-line bg-subtle text-ink-muted"
                            }`}
                          >
                            |{st.bits}⟩ · {(st.probability * 100).toFixed(1)}%
                            {st.is_optimal ? " Best" : ""}
                          </span>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          <p className="rounded-md border border-line bg-subtle px-4 py-3 text-xs leading-relaxed text-ink-muted">
            <strong className="font-semibold text-ink">Educational Scope Note:</strong> These 3–4 node civic graphs are didactic scale models executed via exact Qiskit{" "}
            <code className="font-mono text-ink">Statevector</code> simulation (not quantum hardware advantage). Classical brute-force finds exact optima instantly at n ≤ 4; the goal is demonstrating how weighted logistics map onto Ising/MaxCut QAOA cost Hamiltonians.
          </p>
        </>
      )}
    </div>
  );
}

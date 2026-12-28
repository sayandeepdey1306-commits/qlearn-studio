"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BlochVector, SimulationResult } from "@/lib/types";
import BlochSphere3D from "@/components/BlochSphere3D";

export function BlochSphereMini({ vec }: { vec: BlochVector }) {
  return (
    <div className="rounded-md border border-line bg-surface p-2.5 text-center">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-mono font-semibold text-ink">q{vec.qubit}</span>
        <span
          className={`shrink-0 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
            vec.entangled
              ? "border-warn/30 bg-warn-soft text-warn"
              : "border-ok/30 bg-ok-soft text-ok"
          }`}
        >
          {vec.entangled ? "Entangled" : "Pure"}
        </span>
      </div>
      <BlochSphere3D
        x={vec.x}
        y={vec.y}
        z={vec.z}
        radius={vec.radius}
        purity={vec.purity}
        entangled={vec.entangled}
        size={124}
        interactive
        label={`Bloch sphere for qubit ${vec.qubit}`}
      />
    </div>
  );
}

function cleanNum(v: number, digits: number): string {
  const rounded = Number(v.toFixed(digits));
  return (rounded === 0 ? 0 : rounded).toFixed(digits);
}

function formatKetAmplitude(real: number, imag: number): { sign: "+" | "−"; coeff: string } {
  const r = Math.abs(real) < 0.005 ? 0 : real;
  const im = Math.abs(imag) < 0.005 ? 0 : imag;
  if (im === 0) {
    return { sign: r < 0 ? "−" : "+", coeff: Math.abs(r).toFixed(2) };
  }
  if (r === 0) {
    return { sign: im < 0 ? "−" : "+", coeff: `${Math.abs(im).toFixed(2)}i` };
  }
  const innerSign = im < 0 ? " − " : " + ";
  return { sign: "+", coeff: `(${r.toFixed(2)}${innerSign}${Math.abs(im).toFixed(2)}i)` };
}

const tooltipStyle = {
  backgroundColor: "var(--surface)",
  borderColor: "var(--line-strong)",
  borderRadius: "6px",
  color: "var(--ink)",
  fontSize: "12px",
};

export default function SimulationResults({
  result,
  compact = false,
}: {
  result: SimulationResult;
  compact?: boolean;
}) {
  const [showAllStates, setShowAllStates] = useState(false);
  const maxBars = showAllStates ? 256 : 16;
  const safeShots = result.shots > 0 ? result.shots : 1;
  const isOfflineEngine =
    result.metadata.sdk === "offline_ts" ||
    result.metadata.simulator_backend.toLowerCase().includes("offline browser");
  const isNonDefaultMapping = Boolean(
    result.partial_measurement ||
      result.classical_bits !== result.qubits ||
      (result.counts_bit_order &&
        result.counts_bit_order !== "q0_left" &&
        result.counts_bit_order !==
          `c0_left (${Array.from({ length: result.qubits }, (_, i) => `c${i}=q${i}`).join(", ")})`)
  );
  const formatCountAxis = (bits: string) => (isNonDefaultMapping ? bits : `|${bits}⟩`);

  const fullCountData = Object.entries(result.counts)
    .map(([basis, count]) => ({
      basis: formatCountAxis(basis),
      counts: count,
      shotPct: Number(((count / safeShots) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.counts - a.counts || a.basis.localeCompare(b.basis));
  const countData = fullCountData.slice(0, maxBars).sort((a, b) => a.basis.localeCompare(b.basis));

  const fullProbData = Object.entries(result.probabilities)
    .filter(([, p]) => p > 0.0001)
    .map(([basis, p]) => ({
      basis: `|${basis}⟩`,
      probability: Number((p * 100).toFixed(2)),
    }))
    .sort((a, b) => b.probability - a.probability || a.basis.localeCompare(b.basis));
  const probData = fullProbData.slice(0, maxBars).sort((a, b) => a.basis.localeCompare(b.basis));

  const allNonZeroStatevector = result.statevector
    .filter((s) => s.probability > 0.00001)
    .sort((a, b) => b.probability - a.probability || a.basis.localeCompare(b.basis));
  const svTableCap = showAllStates ? 256 : 32;
  const nonZeroStatevector = allNonZeroStatevector
    .slice(0, svTableCap)
    .sort((a, b) => a.basis.localeCompare(b.basis));

  // Phase-accurate Dirac ket formula from dominant basis states
  const significantTerms = result.statevector
    .filter((s) => s.magnitude > 0.01)
    .sort((a, b) => b.probability - a.probability || a.basis.localeCompare(b.basis));
  const ketTerms = significantTerms
    .slice(0, 6)
    .sort((a, b) => a.basis.localeCompare(b.basis))
    .map((s, idx) => {
      const { sign, coeff } = formatKetAmplitude(s.real, s.imag);
      if (idx === 0) return `${sign === "−" ? "−" : ""}${coeff}|${s.basis}⟩`;
      return ` ${sign} ${coeff}|${s.basis}⟩`;
    })
    .join("");

  const noiseCompareData = result.noise_simulation
    ? Array.from(
        new Set([
          ...Object.keys(result.shot_probabilities),
          ...Object.keys(result.noise_simulation.noisy_shot_probabilities),
        ])
      )
        .map((basis) => ({
          basis: formatCountAxis(basis),
          idealPct: Number(((result.shot_probabilities[basis] ?? 0) * 100).toFixed(1)),
          noisyPct: Number(((result.noise_simulation!.noisy_shot_probabilities[basis] ?? 0) * 100).toFixed(1)),
        }))
        .sort((a, b) => Math.max(b.idealPct, b.noisyPct) - Math.max(a.idealPct, a.noisyPct) || a.basis.localeCompare(b.basis))
        .slice(0, maxBars)
        .sort((a, b) => a.basis.localeCompare(b.basis))
    : [];

  return (
    <div className="space-y-4">
      {/* Execution metadata bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-[11px] ${
          isOfflineEngine
            ? "border-warn/30 bg-warn-soft text-warn"
            : "border-line bg-subtle text-ink-muted"
        }`}
      >
        <span>
          {isOfflineEngine ? (
            <>
              <strong className="font-semibold">Offline Browser Engine (≤4q TS · Not Qiskit Aer)</strong> ·{" "}
              {result.shots} shots · {result.metadata.runtime_ms} ms
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">Qiskit Aer Output</strong> · Qiskit{" "}
              {result.metadata.qiskit_version} / Aer {result.metadata.qiskit_aer_version} ·{" "}
              {result.shots} shots · {result.metadata.runtime_ms} ms
              {typeof result.metadata.queue_wait_ms === "number" && result.metadata.queue_wait_ms > 1
                ? ` (queue ${result.metadata.queue_wait_ms} ms)`
                : ""}
            </>
          )}
        </span>
        <span className="font-mono text-ink-subtle">
          |q0…q{result.qubits - 1}⟩ (q0-left) · ‖ψ‖={result.statevector_norm}
        </span>
      </div>

      {/* Dirac ket summary */}
      {ketTerms && (
        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-md border border-line bg-surface px-3.5 py-2.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
            Pre-measurement state
          </span>
          <span className="font-mono text-sm font-medium text-ink">
            |ψ⟩ = {ketTerms}
            {significantTerms.length > 6 ? " + …" : ""}
          </span>
        </div>
      )}

      {isNonDefaultMapping && (
        <div className="rounded-md border border-warn/30 bg-warn-soft px-3.5 py-2 text-xs text-warn">
          <strong>Custom register mapping:</strong> Statevector &amp; ideal probabilities span all {result.qubits} qubits (<span className="font-mono">q0…q{result.qubits - 1}</span>), while counts show classical bits (<span className="font-mono">{result.counts_bit_order || `c0…c${result.classical_bits - 1}`}</span>) — not ket order.
        </div>
      )}

      {(fullCountData.length > 16 || fullProbData.length > 16) && (
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>
            Showing top {Math.min(maxBars, Math.max(fullCountData.length, fullProbData.length))} of {Math.max(fullCountData.length, fullProbData.length)} non-zero states.
          </span>
          <button
            type="button"
            onClick={() => setShowAllStates(!showAllStates)}
            className="text-xs font-medium text-accent hover:underline"
          >
            {showAllStates ? "Show top 16" : "Show all non-zero"}
          </button>
        </div>
      )}

      {/* Histograms */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-md border border-line bg-surface p-3.5">
          <h3 className="text-xs font-semibold text-ink">
            Measurement counts ({result.shots} shots)
          </h3>
          <p className="mb-2.5 text-[11px] text-ink-subtle">
            {isOfflineEngine
              ? `Finite-shot offline JS sampling (${result.counts_bit_order || "q0_left"}).`
              : `Finite-shot Aer sampling (${result.counts_bit_order || "q0_left"}).`}
          </p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={countData} barCategoryGap="24%" margin={{ top: 6, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="basis" stroke="var(--chart-axis)" fontSize={11} />
                <YAxis stroke="var(--chart-axis)" fontSize={11} />
                <Tooltip cursor={{ fill: "var(--accent-soft)" }} contentStyle={tooltipStyle} />
                <Bar dataKey="counts" fill="var(--chart-bar-primary)" maxBarSize={56} radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-md border border-line bg-surface p-3.5">
          <h3 className="text-xs font-semibold text-ink">
            Ideal probabilities (|α|²)
          </h3>
          <p className="mb-2.5 text-[11px] text-ink-subtle">
            Exact pre-measurement Born-rule distribution (%).
          </p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={probData} barCategoryGap="24%" margin={{ top: 6, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="basis" stroke="var(--chart-axis)" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="var(--chart-axis)" fontSize={11} unit="%" />
                <Tooltip cursor={{ fill: "var(--surface-subtle)" }} contentStyle={tooltipStyle} />
                <Bar dataKey="probability" fill="var(--chart-bar-secondary)" maxBarSize={56} radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Noise comparison */}
      {result.noise_simulation && (
        <div className="space-y-3 rounded-md border border-line bg-surface p-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-ink">
                {isOfflineEngine
                  ? "Noise comparison (Offline Monte Carlo Kraus — not Qiskit Aer)"
                  : "Hardware noise comparison (Qiskit Aer NoiseModel)"}
              </h3>
              <p className="text-[11px] text-ink-subtle">
                1q depolarizing {(result.noise_simulation.parameters.depolarizing_1q * 100).toFixed(1)}% · 2q depolarizing {(result.noise_simulation.parameters.depolarizing_2q * 100).toFixed(1)}% · readout {(result.noise_simulation.parameters.readout_error * 100).toFixed(1)}%
                {typeof result.noise_simulation.noisy_shots === "number" &&
                result.noise_simulation.noisy_shots < result.shots
                  ? ` · ${result.noise_simulation.noisy_shots} trajectories (offline cap)`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 font-mono text-[11px]">
              <span className="text-ok">
                Fidelity {(result.noise_simulation.distribution_fidelity * 100).toFixed(1)}%
              </span>
              <span className="text-err">
                TVD {(result.noise_simulation.total_variation_distance * 100).toFixed(1)}%
              </span>
            </div>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={noiseCompareData} barCategoryGap="22%" margin={{ top: 6, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="basis" stroke="var(--chart-axis)" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="var(--chart-axis)" fontSize={11} unit="%" />
                <Tooltip cursor={{ fill: "var(--surface-subtle)" }} contentStyle={tooltipStyle} />
                <Bar name="Ideal Shot %" dataKey="idealPct" fill="var(--chart-bar-primary)" maxBarSize={38} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar
                  name={isOfflineEngine ? "Noisy Offline %" : "Noisy Aer %"}
                  dataKey="noisyPct"
                  fill="var(--chart-bar-warn)"
                  maxBarSize={38}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Reduced Bloch spheres */}
      <div className="rounded-md border border-line bg-surface p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-ink">Reduced Bloch spheres (partial trace)</h3>
          <span className="text-[11px] text-ink-subtle">Drag to rotate</span>
        </div>
        <div
          className={
            compact
              ? "grid grid-cols-1 gap-2.5"
              : "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
          }
        >
          {result.bloch_vectors.map((vec) => (
            <BlochSphereMini key={vec.qubit} vec={vec} />
          ))}
        </div>
      </div>

      {/* Statevector amplitudes table */}
      <div className="overflow-x-auto rounded-md border border-line bg-surface p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-ink">Pre-measurement statevector amplitudes</h3>
          {allNonZeroStatevector.length > nonZeroStatevector.length && (
            <span className="text-[11px] text-ink-subtle">
              Showing top {nonZeroStatevector.length} of {allNonZeroStatevector.length} non-zero states
            </span>
          )}
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line text-[11px] font-medium text-ink-subtle">
              <th className="py-1.5 pr-4">Basis (q0-left)</th>
              <th className="py-1.5 pr-4">Amplitude α</th>
              <th className="py-1.5 pr-4">|α|</th>
              <th className="py-1.5 pr-4">Phase (rad)</th>
              <th className="py-1.5">Probability |α|²</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line font-mono text-[11px]">
            {nonZeroStatevector.map((s) => (
              <tr key={s.basis} className="text-ink">
                <td className="py-1.5 pr-4 font-semibold text-accent">|{s.basis}⟩</td>
                <td className="py-1.5 pr-4">
                  {cleanNum(s.real, 4)} {s.imag >= -0.00005 ? "+" : "−"} {cleanNum(Math.abs(s.imag), 4)}i
                </td>
                <td className="py-1.5 pr-4">{cleanNum(s.magnitude, 4)}</td>
                <td className="py-1.5 pr-4">{cleanNum(s.phase_rad, 3)}</td>
                <td className="py-1.5 text-ink-muted">{(s.probability * 100).toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

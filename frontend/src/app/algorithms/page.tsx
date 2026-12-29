"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRightIcon as ArrowRight, SearchIcon as Search } from "@/components/Icons";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/api";
import {
  ALGORITHM_DOMAINS,
  EXECUTABLE_ALGO_DOMAINS,
  REFERENCE_ALGORITHMS,
} from "@/lib/referenceAlgorithms";
import type { AlgorithmSummary } from "@/lib/types";

const RACE_SIZES = [4, 16, 64, 256, 1024, 4096];

export default function AlgorithmsPage() {
  const [algorithms, setAlgorithms] = useState<AlgorithmSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [raceN, setRaceN] = useState(256);
  const [searchQuery, setSearchQuery] = useState("");
  const [domain, setDomain] = useState("all");
  const [viewMode, setViewMode] = useState<"all" | "executable" | "reference">("all");

  useEffect(() => {
    api
      .getAlgorithms()
      .then((res) => setAlgorithms(res.algorithms))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load algorithms."))
      .finally(() => setLoading(false));
  }, []);

  const combined = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const execItems = algorithms.map((a) => ({
      slug: a.slug,
      title: a.title,
      category: a.category,
      difficulty: a.difficulty,
      qubits: a.qubits,
      summary: a.summary,
      domains: EXECUTABLE_ALGO_DOMAINS[a.slug] || [],
      capability: a.supports_optimization
        ? "COBYLA loop"
        : a.supports_dynamic_feed_forward
        ? "Dynamic if_test"
        : "Aer verified",
      kind: "executable" as const,
    }));
    const refItems = REFERENCE_ALGORITHMS.map((r) => ({
      slug: r.slug,
      title: r.title,
      category: r.category,
      difficulty: r.difficulty,
      qubits: r.qubits,
      summary: r.summary,
      domains: r.domains,
      capability: r.starter_circuit ? "Starter IR" : "Concept guide",
      kind: "reference" as const,
    }));

    return [...execItems, ...refItems].filter((item) => {
      if (viewMode !== "all" && item.kind !== viewMode) return false;
      if (domain !== "all" && !item.domains.includes(domain)) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.domains.some((d) => d.includes(q))
      );
    });
  }, [algorithms, searchQuery, domain, viewMode]);

  const nQubits = Math.round(Math.log2(raceN));
  const groverQueries = Math.max(1, Math.floor((Math.PI / 4) * Math.sqrt(raceN)));
  const classicalExpectedSearch = Math.round(raceN / 2);
  const djClassicalWorst = Math.round(raceN / 2) + 1;

  const raceData = [
    { task: "Unstructured search", classical: classicalExpectedSearch, quantum: groverQueries },
    { task: "Balanced vs. constant", classical: djClassicalWorst, quantum: 1 },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-accent">
            Algorithm Hub · {algorithms.length} Verified + {REFERENCE_ALGORITHMS.length} Reference Guides
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Quantum Algorithms by Domain
          </h1>
          <p className="max-w-2xl text-xs leading-relaxed text-ink-muted sm:text-sm">
            Filter across 16 application domains, run live Qiskit Aer verification checkpoints on 6 core algorithms, or explore 11 additional quantum algorithms with starter Circuit IR templates.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search algorithms, domains…"
              aria-label="Search algorithms"
              className="sci-input w-full py-1.5 pl-8 pr-3 text-xs"
            />
          </div>
          <div className="inline-flex rounded-md border border-line bg-surface p-0.5 text-xs">
            {(["all", "executable", "reference"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`rounded px-2.5 py-1 font-medium capitalize transition ${
                  viewMode === m ? "bg-subtle text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5" aria-label="Filter algorithms by domain">
        {ALGORITHM_DOMAINS.map((d) => (
          <button
            key={d.slug}
            type="button"
            onClick={() => setDomain(d.slug)}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
              domain === d.slug
                ? "border-accent bg-accent-soft text-accent"
                : "border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink"
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-md border border-err/25 bg-err-soft p-3 text-xs text-err">
          {error} (Reference guides remain browseable below.)
        </p>
      )}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading algorithms…</p>
      ) : combined.length === 0 ? (
        <p className="rounded-md border border-dashed border-line-strong bg-surface p-8 text-center text-xs text-ink-muted">
          No algorithms match your current search and domain filter.
        </p>
      ) : (
        <section className="sci-panel overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2fr)_130px_100px_70px_140px] gap-4 border-b border-line bg-rail px-4 py-2.5 text-[10.5px] font-medium uppercase tracking-wider text-ink-subtle md:grid">
            <span>Algorithm</span>
            <span>Category</span>
            <span>Level</span>
            <span>Qubits</span>
            <span className="text-right">Status</span>
          </div>
          <div className="divide-y divide-line">
            {combined.map((alg) => (
              <Link
                key={alg.slug}
                href={`/algorithms/${alg.slug}`}
                className="group grid grid-cols-1 items-center gap-2 px-4 py-3.5 transition hover:bg-subtle/60 md:grid-cols-[minmax(0,2fr)_130px_100px_70px_140px] md:gap-4"
              >
                <div className="min-w-0">
                  <h2 className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink group-hover:text-accent">
                    {alg.title}
                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{alg.summary}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {alg.domains.slice(0, 3).map((dm) => (
                      <span
                        key={dm}
                        className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-subtle"
                      >
                        {dm}
                      </span>
                    ))}
                  </div>
                </div>
                <span className="text-xs text-ink-muted">{alg.category}</span>
                <span className="text-xs capitalize text-ink-muted">{alg.difficulty}</span>
                <span className="font-mono text-xs text-ink">{alg.qubits}q</span>
                <span className="md:text-right">
                  <span
                    className={`inline-block rounded border px-2 py-0.5 font-mono text-[10.5px] font-medium ${
                      alg.kind === "executable"
                        ? "border-ok/30 bg-ok-soft text-ok"
                        : "border-line bg-subtle text-ink-muted"
                    }`}
                  >
                    {alg.capability}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Query Complexity Reference */}
      <section className="sci-panel space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl space-y-1">
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-ink-subtle">
              Query Complexity Reference
            </p>
            <h2 className="text-lg font-semibold text-ink">
              Oracle scaling at N = {raceN.toLocaleString()} ({nQubits} qubits)
            </h2>
            <p className="text-xs leading-relaxed text-ink-muted">
              Asymptotic oracle-query count comparison (not physical wall-clock hardware runtime, which also depends on gate errors and error-correction overhead).
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {RACE_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setRaceN(sz)}
                className={`rounded border px-2.5 py-1 font-mono text-xs transition ${
                  raceN === sz
                    ? "border-accent bg-accent-soft font-medium text-accent"
                    : "border-line bg-canvas text-ink-muted hover:text-ink"
                }`}
              >
                N={sz}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 border-y border-line py-4 sm:grid-cols-3">
          <div>
            <p className="text-[11px] text-ink-subtle">Grover search (expected queries)</p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              {groverQueries}{" "}
              <span className="text-xs font-normal text-ink-subtle">
                vs {classicalExpectedSearch.toLocaleString()} classical
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-ok">
              ~{(classicalExpectedSearch / groverQueries).toFixed(1)}× fewer (⌊(π/4)√N⌋)
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-subtle">Deutsch–Jozsa (deterministic)</p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              1{" "}
              <span className="text-xs font-normal text-ink-subtle">
                vs {djClassicalWorst.toLocaleString()} classical
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-ok">
              {djClassicalWorst.toLocaleString()}× fewer worst-case queries (2ⁿ⁻¹+1)
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-subtle">State space encoded</p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              {raceN.toLocaleString()} basis states
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">Represented across {nQubits} qubits</p>
          </div>
        </div>

        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={raceData} layout="vertical" margin={{ left: 20, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" horizontal={false} />
              <XAxis type="number" stroke="var(--chart-axis)" fontSize={11} />
              <YAxis type="category" dataKey="task" stroke="var(--ink-muted)" fontSize={12} width={150} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--line-strong)",
                  borderRadius: "6px",
                  color: "var(--ink)",
                }}
              />
              <Bar name="Classical queries" dataKey="classical" fill="var(--chart-bar-secondary)" maxBarSize={20} radius={[0, 3, 3, 0]} />
              <Bar name="Quantum queries" dataKey="quantum" fill="var(--chart-bar-primary)" maxBarSize={20} radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

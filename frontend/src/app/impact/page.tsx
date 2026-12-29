"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRightIcon as ArrowRight, CheckIcon as Check, ShieldIcon as ShieldCheck } from "@/components/Icons";
import { api } from "@/lib/api";
import type { ImpactMetrics } from "@/lib/types";

export default function ImpactTelemetryPage() {
  const [data, setData] = useState<ImpactMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = () => {
    setLoading(true);
    setError(null);
    api
      .getImpactMetrics()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load live telemetry."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMetrics();
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-12 py-4">
      <header className="space-y-2 border-b border-line pb-6">
        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
          Verified Live Database Telemetry
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Impact Telemetry & Sustainability
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          Real-time counters queried directly from the active QLearn AI database alongside UN SDG alignment and our cross-subsidized access model.
        </p>
      </header>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-err/30 bg-err-soft px-4 py-3 text-xs text-err" role="alert">
          <span>{error}</span>
          <button type="button" onClick={loadMetrics} className="sci-btn-secondary px-3 py-1.5 text-xs text-ink">
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <p className="text-sm text-ink-muted">Querying live database telemetry...</p>
      ) : !data ? null : (
        <>
          <section className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-xl font-semibold text-ink">Live Platform Counters</h2>
              <span className="font-mono text-[11px] text-ink-subtle">
                source: {data.data_source} · measured {new Date(data.measured_at).toLocaleTimeString()}
              </span>
            </div>

            <div className="grid grid-cols-2 border border-line bg-surface rounded-lg overflow-hidden sm:grid-cols-4">
              {[
                { label: "Registered Learners", val: data.metrics.learners },
                { label: "Qiskit Simulations Run", val: data.metrics.simulations_run },
                { label: "Lessons Completed", val: data.metrics.lessons_completed },
                { label: "Challenges Passed", val: data.metrics.challenges_passed },
                { label: "Saved Circuits (IR v1)", val: data.metrics.saved_circuits },
                { label: "Quiz Attempts Graded", val: data.metrics.quiz_attempts },
                {
                  label: "Cohort Avg Quiz Score",
                  val: data.metrics.average_quiz_score !== null ? `${data.metrics.average_quiz_score}%` : " - ",
                },
                { label: "Active Educators", val: data.metrics.educators },
              ].map((kpi, idx) => (
                <div
                  key={kpi.label}
                  className={`p-5 ${idx >= 4 ? "border-t border-line" : ""} ${
                    idx % 4 !== 0 ? "sm:border-l sm:border-line" : ""
                  } ${idx % 2 === 1 ? "border-l border-line sm:border-l" : ""}`}
                >
                  <p className="text-xs text-ink-subtle">{kpi.label}</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-ink">{kpi.val}</p>
                </div>
              ))}
            </div>

            <p className="flex items-start gap-2.5 rounded-md border border-ok/25 bg-ok-soft px-4 py-2.5 text-xs leading-relaxed text-ok">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{data.transparency_note}</span>
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-xl font-semibold text-ink">UN SDG Alignment</h2>
            <div className="divide-y divide-line border-t border-b border-line">
              {data.sdg_alignment.map((item) => (
                <div key={item.sdg} className="grid gap-2 py-4 sm:grid-cols-[120px_220px_1fr] sm:items-baseline">
                  <span className="font-mono text-xs font-medium text-accent">{item.sdg}</span>
                  <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-ink-muted">{item.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Cross-Subsidized Social Enterprise Model
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {data.social_enterprise_model.map((tier, idx) => (
                <div
                  key={tier.tier}
                  className={`sci-panel flex flex-col p-6 ${
                    idx === 1 ? "border-accent/60 bg-accent-soft/40" : ""
                  }`}
                >
                  <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-subtle">
                    {tier.subsidy_role}
                  </span>
                  <h3 className="mt-1.5 font-serif text-lg font-semibold text-ink">{tier.tier}</h3>
                  <p className="mt-1 font-mono text-xl font-semibold text-accent">{tier.price_label}</p>
                  <ul className="mt-4 space-y-2 border-t border-line pt-4 text-xs text-ink-muted">
                    {tier.includes.map((inc) => (
                      <li key={inc} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap gap-3 border-t border-line pt-6">
            <Link href="/impact-lab" className="sci-btn-primary px-4 py-2 text-xs">
              Launch Applied QAOA Impact Lab
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/instructor" className="sci-btn-secondary px-4 py-2 text-xs">
              Open Faculty Console
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

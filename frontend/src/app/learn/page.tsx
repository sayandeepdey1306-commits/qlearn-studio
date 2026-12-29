"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRightIcon as ArrowRight, CheckCircleIcon as CheckCircle2, ClockIcon as Clock } from "@/components/Icons";
import { api } from "@/lib/api";
import type { LessonSummary } from "@/lib/types";
import MentorDrawer from "@/components/MentorDrawer";

const QUICK_TOPICS = ["What is a qubit?", "Superposition", "Entanglement", "H Gate", "Bloch Sphere", "Measurement"];

export default function LearnPage() {
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qtPrompt, setQtPrompt] = useState("");
  const [showQt, setShowQt] = useState(false);

  useEffect(() => {
    api
      .getLessons()
      .then((res) => setLessons(res.lessons))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load lessons."))
      .finally(() => setLoading(false));
  }, []);

  const completed = lessons.filter((l) => l.status === "completed").length;
  const total = lessons.length || 11;
  const pct = lessons.length > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Editorial header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            Curriculum · {total} Modules
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Quantum Computing Curriculum
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            Structured essays pairing Dirac notation, physical intuition, common misconceptions, backend-graded knowledge checks, and runnable Circuit IR starters.
          </p>
        </div>

        <div className="min-w-[180px] space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted">
            <span>Progress</span>
            <span>
              {completed} / {total} ({pct}%)
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
            <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </header>

      {/* Compact inline QT inquiry bar */}
      <section className="space-y-3 rounded-md border border-line bg-surface p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (qtPrompt.trim()) setShowQt(true);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={qtPrompt}
            onChange={(e) => setQtPrompt(e.target.value)}
            placeholder="Ask QT Tutor a quick question before starting a module…"
            aria-label="Ask QT Tutor"
            className="sci-input flex-1 px-3 py-2 text-sm"
          />
          <button type="submit" className="sci-btn-primary px-4 py-2 text-sm">
            Ask QT <ArrowRight className="h-4 w-4" />
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-subtle">
          <span>Topics:</span>
          {QUICK_TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setQtPrompt(t);
                setShowQt(true);
              }}
              className="text-ink-muted underline-offset-4 hover:text-accent hover:underline"
            >
              {t}
            </button>
          ))}
        </div>
        {showQt && (
          <div className="pt-2">
            <MentorDrawer defaultQuestion={qtPrompt} compact />
          </div>
        )}
      </section>

      {loading && <p className="text-sm text-ink-muted">Loading curriculum modules…</p>}
      {error && (
        <p className="rounded-md border border-err/25 bg-err-soft p-3 text-sm text-err">{error}</p>
      )}

      {/* Structured directory list (PennyLane / IBM table-like rhythm) */}
      <div className="overflow-hidden rounded-md border border-line bg-surface">
        <div className="hidden grid-cols-[64px_minmax(0,1fr)_120px_96px_110px] gap-4 border-b border-line bg-subtle px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-subtle sm:grid">
          <span>No.</span>
          <span>Module &amp; objective</span>
          <span>Level</span>
          <span>Duration</span>
          <span className="text-right">Status</span>
        </div>
        <div className="divide-y divide-line">
          {lessons.map((l) => (
            <Link
              key={l.slug}
              href={`/learn/${l.slug}`}
              className="group grid grid-cols-1 items-center gap-2 px-4 py-4 transition hover:bg-subtle/60 sm:grid-cols-[64px_minmax(0,1fr)_120px_96px_110px] sm:gap-4"
            >
              <span className="font-mono text-xs text-ink-subtle">
                {String(l.order_index).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-ink group-hover:text-accent">
                  {l.title}
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{l.objective}</p>
              </div>
              <span className="text-xs capitalize text-ink-muted">{l.difficulty}</span>
              <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-subtle">
                <Clock className="h-3 w-3" /> {l.duration_minutes}m
              </span>
              <span className="flex items-center gap-1 text-xs sm:justify-end">
                {l.status === "completed" ? (
                  <span className="inline-flex items-center gap-1 font-medium text-ok">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Done
                  </span>
                ) : (
                  <span className="font-medium text-accent group-hover:underline">Read →</span>
                )}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

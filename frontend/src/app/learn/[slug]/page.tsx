"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeftIcon as ArrowLeft, ArrowRightIcon as ArrowRight, CheckCircleIcon as CheckCircle2, CircuitIcon as Cpu } from "@/components/Icons";
import { api, getStoredUser } from "@/lib/api";
import type { LessonDetail, LessonSummary } from "@/lib/types";
import MentorDrawer from "@/components/MentorDrawer";

export default function LessonDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [checkResult, setCheckResult] = useState<{ correct: boolean; explanation: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getLessons()
      .then((res) => setLessons(res.lessons))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!slug) return;
    setSelectedOption(null);
    setCheckResult(null);
    setStatusMsg(null);
    setError(null);
    api
      .getLesson(slug)
      .then((res) => setLesson(res))
      .catch((err) => setError(err instanceof Error ? err.message : "Lesson not found."));
  }, [slug]);

  const handleCheckAnswer = async () => {
    if (!lesson || selectedOption === null) return;
    setChecking(true);
    setStatusMsg(null);
    try {
      const res = await api.submitKnowledgeCheck(lesson.slug, selectedOption);
      setCheckResult({ correct: res.correct, explanation: res.explanation });
      if (res.correct && getStoredUser()) {
        setLesson({ ...lesson, knowledge_check_passed: true });
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not grade knowledge check.");
    } finally {
      setChecking(false);
    }
  };

  const handleMarkComplete = async () => {
    if (!lesson) return;
    if (!getStoredUser()) {
      setStatusMsg("Sign in to save your lesson progress.");
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateProgress({ lesson_slug: lesson.slug, status: "completed" });
      setLesson({ ...lesson, status: res.status, knowledge_check_passed: res.knowledge_check_passed });
      setLessons((prev) =>
        prev.map((item) => (item.slug === lesson.slug ? { ...item, status: res.status } : item))
      );
      setStatusMsg("Lesson marked complete.");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not save progress.");
    } finally {
      setSaving(false);
    }
  };

  if (error) return <p className="rounded-md border border-err/25 bg-err-soft p-3 text-sm text-err">{error}</p>;
  if (!lesson) return <p className="text-sm text-ink-muted">Loading lesson…</p>;

  const idx = lessons.findIndex((l) => l.slug === lesson.slug);
  const prevLesson = idx > 0 ? lessons[idx - 1] : null;
  const nextLesson = idx >= 0 && idx < lessons.length - 1 ? lessons[idx + 1] : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[210px_minmax(0,1fr)_310px]">
      {/* Left compact lesson outline */}
      <aside className="hidden lg:block">
        <div className="sticky top-20 space-y-2">
          <Link href="/learn" className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-accent">
            <ArrowLeft className="h-3.5 w-3.5" /> All modules
          </Link>
          <nav aria-label="Curriculum lessons" className="mt-3 space-y-0.5 border-l border-line pl-2.5">
            {lessons.map((l) => {
              const active = l.slug === lesson.slug;
              return (
                <Link
                  key={l.slug}
                  href={`/learn/${l.slug}`}
                  className={`flex items-center justify-between gap-2 rounded px-2 py-1.5 text-xs transition ${
                    active
                      ? "bg-accent-soft font-medium text-accent"
                      : "text-ink-muted hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <span className="truncate">
                    {String(l.order_index).padStart(2, "0")}. {l.title}
                  </span>
                  {l.status === "completed" && <CheckCircle2 className="h-3 w-3 shrink-0 text-ok" />}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Center Quantum Country-inspired editorial essay column */}
      <article className="mx-auto w-full max-w-[68ch] space-y-7">
        <Link href="/learn" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline lg:hidden">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to curriculum
        </Link>

        <header className="space-y-3 border-b border-line pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider text-ink-subtle">
            <span>
              Lesson {String(lesson.order_index).padStart(2, "0")} · {lesson.difficulty}
            </span>
            {lesson.status === "completed" && (
              <span className="inline-flex items-center gap-1 font-sans text-xs font-medium normal-case text-ok">
                <CheckCircle2 className="h-3.5 w-3.5" /> Completed
              </span>
            )}
          </div>
          <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
            {lesson.title}
          </h1>
          <p className="border-l-2 border-accent pl-3.5 text-sm leading-relaxed text-ink-muted">
            <strong className="font-medium text-ink">Objective:</strong> {lesson.objective}
          </p>
        </header>

        <p className="text-[15.5px] leading-[1.72] text-ink">{lesson.intro}</p>

        <section className="space-y-2.5">
          <h2 className="font-serif text-xl font-semibold text-ink">Conceptual foundation</h2>
          <p className="text-[15.5px] leading-[1.72] text-ink-muted">{lesson.concept_explanation}</p>
        </section>

        <section className="space-y-2 border-y border-line bg-subtle/50 px-5 py-4">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
            Mathematical formulation
          </h2>
          <p className="font-mono text-sm leading-relaxed text-ink">{lesson.math_explanation}</p>
          <p className="text-xs leading-relaxed text-ink-muted">{lesson.analogy_vs_math_note}</p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-xl font-semibold text-ink">Worked example</h2>
          <p className="text-[15.5px] leading-[1.72] text-ink-muted">{lesson.practical_example}</p>
          {lesson.starter_circuit && (
            <Link
              href={`/circuit-lab?load=${encodeURIComponent(JSON.stringify(lesson.starter_circuit))}`}
              className="sci-btn-secondary px-3.5 py-2 text-xs"
            >
              <Cpu className="h-3.5 w-3.5 text-accent" />
              Open starter circuit in Circuit Lab
            </Link>
          )}
        </section>

        <section className="space-y-2.5 border-t border-line pt-6">
          <h2 className="font-serif text-lg font-semibold text-ink">Common misconceptions</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] leading-relaxed text-ink-muted">
            {lesson.misconceptions.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </section>

        {/* Inline memory / knowledge check */}
        {lesson.knowledge_check && (
          <section className="space-y-4 rounded-md border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
                Inline Memory Check
              </h2>
              {lesson.knowledge_check_passed && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-ok">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                </span>
              )}
            </div>
            <p className="text-[15px] font-medium leading-snug text-ink">{lesson.knowledge_check.question}</p>
            <div className="space-y-2">
              {lesson.knowledge_check.options.map((opt, optIdx) => (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => {
                    setSelectedOption(optIdx);
                    setCheckResult(null);
                  }}
                  className={`w-full rounded-md border px-3.5 py-2.5 text-left text-sm transition ${
                    selectedOption === optIdx
                      ? "border-accent bg-accent-soft font-medium text-ink"
                      : "border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={selectedOption === null || checking}
                onClick={handleCheckAnswer}
                className="sci-btn-primary px-4 py-2 text-xs"
              >
                {checking ? "Checking…" : "Check answer"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleMarkComplete}
                className="sci-btn-secondary px-4 py-2 text-xs"
              >
                {saving ? "Saving…" : "Mark lesson complete"}
              </button>
            </div>
            {checkResult && (
              <p
                className={`rounded-md border px-3.5 py-2.5 text-xs leading-relaxed ${
                  checkResult.correct
                    ? "border-ok/30 bg-ok-soft text-ok"
                    : "border-err/25 bg-err-soft text-err"
                }`}
              >
                <strong>{checkResult.correct ? "Correct. " : "Not quite. "}</strong>
                {checkResult.explanation}
              </p>
            )}
            {statusMsg && <p className="text-xs text-ink-muted">{statusMsg}</p>}
          </section>
        )}

        {/* Prev / Next navigation */}
        <nav className="flex items-center justify-between gap-4 border-t border-line pt-5 text-xs">
          {prevLesson ? (
            <Link href={`/learn/${prevLesson.slug}`} className="inline-flex items-center gap-1.5 text-ink-muted hover:text-accent">
              <ArrowLeft className="h-3.5 w-3.5" /> {prevLesson.title}
            </Link>
          ) : (
            <span />
          )}
          {nextLesson && (
            <Link href={`/learn/${nextLesson.slug}`} className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline">
              {nextLesson.title} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </nav>
      </article>

      {/* Right sticky QT tutor helper */}
      <aside className="lg:block">
        <div className="sticky top-20">
          <MentorDrawer
            lessonSlug={lesson.slug}
            circuit={lesson.starter_circuit || undefined}
            compact
            defaultQuestion={`Explain the key idea behind ${lesson.title}`}
          />
        </div>
      </aside>
    </div>
  );
}

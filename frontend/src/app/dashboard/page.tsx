"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AwardIcon as Award, CheckCircleIcon as CheckCircle2, ExternalLinkIcon as ExternalLink, EditIcon as Pencil, TrashIcon as Trash2 } from "@/components/Icons";
import { api, ApiError, saveAuth } from "@/lib/api";
import type { LessonSummary, SavedCircuit } from "@/lib/types";

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [progress, setProgress] = useState<Awaited<ReturnType<typeof api.getProgress>> | null>(null);
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [circuits, setCircuits] = useState<SavedCircuit[]>([]);
  const [myRequestsCount, setMyRequestsCount] = useState<number>(0);
  const [myTicketsCount, setMyTicketsCount] = useState<number>(0);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      // AUD-01: Probe /api/v1/progress directly so OAuth HttpOnly cookie sessions work before localStorage is populated
      const progRes = await api.getProgress();
      saveAuth(undefined, progRes.user);
      const [circRes, lessonRes, reqRes, tickRes] = await Promise.all([
        api.getCircuits(),
        api.getLessons(),
        api.getMyRequests().catch(() => ({ requests: [] })),
        api.getMySupportTickets().catch(() => ({ tickets: [] })),
      ]);
      setProgress(progRes);
      setCircuits(circRes.circuits);
      setLessons(lessonRes.lessons);
      setMyRequestsCount(reqRes.requests.length);
      setMyTicketsCount(tickRes.tickets.length);
      setAuthed(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthed(false);
      } else {
        setError(err instanceof Error ? err.message : "Could not load progress.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async (id: string) => {
    try {
      await api.deleteCircuit(id);
      setCircuits((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete circuit.");
    }
  };

  const handleRenameSubmit = async (id: string) => {
    if (!renameText.trim()) return;
    try {
      const updated = await api.updateCircuit(id, { name: renameText.trim() });
      setCircuits((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setRenamingId(null);
      setRenameText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename circuit.");
    }
  };

  const handleLevelChange = async (level: "beginner" | "intermediate" | "advanced") => {
    try {
      const res = await api.updateMe({ learner_level: level });
      saveAuth(undefined, res.user);
      if (progress) setProgress({ ...progress, user: res.user });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update learner level.");
    }
  };

  const handleTogglePassport = async (enabled: boolean) => {
    try {
      const res = await api.updateMe({ public_passport_enabled: enabled });
      saveAuth(undefined, res.user);
      if (progress) setProgress({ ...progress, user: res.user });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update Skill Passport setting.");
    }
  };

  if (loading) return <p className="text-sm text-ink-muted">Loading progress…</p>;

  if (!authed) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-md border border-line bg-surface p-8 text-center">
        <h1 className="font-serif text-2xl font-semibold text-ink">Sign in to track progress</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          Persist completed curriculum modules, saved Circuit IR v1 experiments, backend-graded quizzes, and personalized recommendations.
        </p>
        <Link href="/auth" className="sci-btn-primary inline-flex px-5 py-2 text-sm">
          Sign in or register
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            Learner Progress
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            {progress?.user.full_name}
          </h1>
          <p className="text-xs text-ink-muted">
            All metrics and recommendations come directly from your persisted database records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {progress && (
            <select
              value={progress.user.learner_level}
              onChange={(e) =>
                handleLevelChange(e.target.value as "beginner" | "intermediate" | "advanced")
              }
              aria-label="Learner level preference"
              className="sci-input px-2.5 py-1.5 text-xs"
            >
              <option value="beginner">Level: Beginner</option>
              <option value="intermediate">Level: Intermediate</option>
              <option value="advanced">Level: Advanced</option>
            </select>
          )}
          <Link href="/circuit-lab" className="sci-btn-primary px-3.5 py-1.5 text-xs">
            Open Circuit Lab
          </Link>
        </div>
      </header>

      {error && (
        <p className="rounded-md border border-err/25 bg-err-soft p-3 text-xs text-err">{error}</p>
      )}

      {progress && (
        <dl className="grid divide-y divide-line overflow-hidden rounded-md border border-line bg-surface sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="p-4">
            <dt className="text-xs text-ink-subtle">Lessons completed</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold text-ink">
              {progress.summary.lessons_completed} / {progress.summary.total_lessons}
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {progress.summary.completion_percentage}% complete
            </p>
          </div>
          <div className="p-4">
            <dt className="text-xs text-ink-subtle">Saved circuits</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold text-ink">{circuits.length}</dd>
            <p className="mt-0.5 text-[11px] text-ink-muted">Canonical Circuit IR v1</p>
          </div>
          <div className="p-4">
            <dt className="text-xs text-ink-subtle">Average quiz score</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold text-ink">
              {progress.summary.average_quiz_score !== null ? `${progress.summary.average_quiz_score}%` : " - "}
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {progress.summary.quizzes_taken} attempt(s)
            </p>
          </div>
          <div className="p-4">
            <dt className="text-xs text-ink-subtle">Challenges passed</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold text-ink">
              {progress.summary.challenges_passed} / {progress.summary.total_challenges}
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-muted">Verified on Qiskit Aer</p>
          </div>
        </dl>
      )}

      {/* PennyLane-inspired visual curriculum topic map */}
      {lessons.length > 0 && (
        <section className="space-y-3 rounded-md border border-line bg-surface p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-ink">Learning map</h2>
            <Link href="/learn" className="text-xs font-medium text-accent hover:underline">
              Open curriculum →
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lessons.map((l) => {
              const done = l.status === "completed";
              return (
                <Link
                  key={l.slug}
                  href={`/learn/${l.slug}`}
                  className={`flex items-center justify-between gap-2 rounded border px-3 py-2 text-xs transition ${
                    done
                      ? "border-ok/30 bg-ok-soft text-ok"
                      : "border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink"
                  }`}
                >
                  <span className="truncate">
                    <span className="mr-1.5 font-mono opacity-70">{String(l.order_index).padStart(2, "0")}</span>
                    {l.title}
                  </span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Opt-in Skill Passport control */}
      {progress && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-line bg-surface p-5">
          <div className="space-y-1">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Award className="h-4 w-4 text-accent" />
              Verified Skill Passport (HMAC-SHA256)
            </h2>
            <p className="text-xs text-ink-muted">
              Privacy-first credential: private by default. Enable public sharing only if you want to share a link.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={Boolean(progress.user.public_passport_enabled)}
                onChange={(e) => handleTogglePassport(e.target.checked)}
              />
              Public sharing {progress.user.public_passport_enabled ? "on" : "off"}
            </label>
            <Link href={`/passport/${progress.user.id}`} className="sci-btn-secondary px-3 py-1.5 text-xs">
              View passport <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* Saved Circuits & Recent Quizzes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-md border border-line bg-surface p-5">
          <h2 className="font-serif text-lg font-semibold text-ink">Saved circuits</h2>
          {circuits.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No saved circuits yet. Build and save one in{" "}
              <Link href="/circuit-lab" className="text-accent underline">
                Circuit Lab
              </Link>
              .
            </p>
          ) : (
            <div className="divide-y divide-line">
              {circuits.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  {renamingId === c.id ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        aria-label="New circuit name"
                        className="sci-input flex-1 px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameSubmit(c.id)}
                        className="sci-btn-primary px-2.5 py-1 text-xs"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        className="text-xs text-ink-subtle hover:text-ink"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="text-sm font-medium text-ink">{c.name}</p>
                        <p className="font-mono text-[11px] text-ink-subtle">
                          {c.qubits} qubits · {c.gate_count} gates
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/circuit-lab?circuit_id=${encodeURIComponent(c.id)}`}
                          className="sci-btn-secondary px-2.5 py-1 text-xs"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(c.id);
                            setRenameText(c.name);
                          }}
                          aria-label={`Rename ${c.name}`}
                          className="rounded p-1.5 text-ink-subtle hover:bg-subtle hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          aria-label={`Delete ${c.name}`}
                          className="rounded p-1.5 text-ink-subtle hover:bg-err-soft hover:text-err"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-md border border-line bg-surface p-5">
          <h2 className="font-serif text-lg font-semibold text-ink">Recent quiz attempts</h2>
          {!progress || progress.recent_quiz_attempts.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No quiz attempts yet. Start a checkpoint in{" "}
              <Link href="/quizzes" className="text-accent underline">
                Quizzes &amp; Challenges
              </Link>
              .
            </p>
          ) : (
            <div className="divide-y divide-line">
              {progress.recent_quiz_attempts.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="font-medium capitalize text-ink">
                    {a.quiz_slug.replace(/-/g, " ")}
                  </span>
                  <span className="font-mono text-ink-muted">
                    {a.score}/{a.total_questions} ({a.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          )}

          {progress && progress.recommendations.length > 0 && (
            <div className="space-y-2 border-t border-line pt-4">
              <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-subtle">
                Recommended next
              </p>
              {progress.recommendations.slice(0, 3).map((rec, i) => (
                <Link key={i} href={rec.href} className="block text-xs hover:text-accent">
                  <span className="font-medium text-ink hover:text-accent">{rec.title} →</span>
                  <span className="block text-ink-muted">{rec.reason}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Cross-module status summary for user's own requests and support tickets */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-line bg-surface p-5">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-ink">My Requests &amp; Support Status</h2>
          <p className="text-xs text-ink-muted">
            {myRequestsCount} platform request(s) · {myTicketsCount} support ticket(s) linked to your account.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/requests" className="sci-btn-secondary px-3 py-1.5 text-xs">
            View Requests
          </Link>
          <Link href="/support" className="sci-btn-secondary px-3 py-1.5 text-xs">
            View Support Tickets
          </Link>
        </div>
      </section>
    </div>
  );
}

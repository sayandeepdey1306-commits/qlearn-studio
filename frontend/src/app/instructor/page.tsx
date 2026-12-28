"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Lock } from "lucide-react";
import { api, ApiError, clearAuth } from "@/lib/api";
import type { InstructorAnalytics } from "@/lib/types";

function heatColor(pct: number, attempts: number): string {
  if (attempts === 0) return "bg-subtle text-ink-subtle";
  if (pct >= 60) return "bg-err-soft text-err border border-err/25";
  if (pct >= 30) return "bg-warn-soft text-warn border border-warn/25";
  return "bg-ok-soft text-ok border border-ok/25";
}

export default function InstructorConsolePage() {
  const [data, setData] = useState<InstructorAnalytics | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadAnalytics = () => {
    setLoading(true);
    setStatusMsg(null);
    setErrorCode(null);
    api
      .getInstructorAnalytics()
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError) {
          setErrorCode(err.status);
          setStatusMsg(err.message);
        } else {
          setStatusMsg(err instanceof Error ? err.message : "Failed to load faculty console.");
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const handleExportCsv = async () => {
    setExporting(true);
    setStatusMsg(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const resp = await fetch(api.getInstructorExportCsvUrl(), {
        credentials: "include",
        signal: controller.signal,
      });
      if (!resp.ok) {
        if (resp.status === 401) {
          clearAuth();
          setErrorCode(401);
        }
        let msg = `Export failed (${resp.status})`;
        try {
          const errJson = await resp.json();
          if (errJson?.detail) msg = String(errJson.detail);
        } catch {
          // non-JSON response
        }
        throw new Error(msg);
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "qlearn-cohort-report.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStatusMsg("CSV export timed out after 25s. Please try again.");
      } else {
        setStatusMsg(err instanceof Error ? err.message : "CSV export failed.");
      }
    } finally {
      clearTimeout(timer);
      setExporting(false);
    }
  };

  if (loading) {
    return <p className="py-6 text-sm text-ink-muted">Checking educator authorization...</p>;
  }

  if (errorCode === 401 || errorCode === 403) {
    return (
      <div className="sci-panel mx-auto my-8 max-w-lg space-y-4 p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-warn" />
        <h1 className="font-serif text-2xl font-semibold text-ink">Faculty Classroom Console</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          {statusMsg || "This view is restricted to authorized instructor or admin accounts (RBAC enforced on FastAPI)."}
        </p>
        {process.env.NODE_ENV === "development" && (
          <p className="rounded-md border border-line bg-subtle p-3 text-xs leading-relaxed text-ink-muted">
            In local development/demo environments, a seeded faculty account (
            <code className="font-mono text-ink">instructor@qlearn.ai</code>) is available via{" "}
            <code className="font-mono text-ink">DEMO_INSTRUCTOR_PASSWORD</code>. Students cannot self-elevate to instructor role.
          </p>
        )}
        <Link href="/auth" className="sci-btn-primary px-5 py-2 text-xs">
          Sign In with Faculty Account
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="sci-panel mx-auto my-8 max-w-lg space-y-4 border-err/30 bg-err-soft p-8 text-center" role="alert">
        <h1 className="font-serif text-2xl font-semibold text-ink">Faculty Classroom Console</h1>
        <p className="text-sm leading-relaxed text-err">
          {statusMsg || "Unable to reach the QLearn AI backend right now. Please try again."}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={loadAnalytics} className="sci-btn-primary px-5 py-2 text-xs">
            Retry
          </button>
          <Link href="/auth" className="sci-btn-secondary px-5 py-2 text-xs">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const cs = data.cohort_summary;

  return (
    <div className="mx-auto max-w-6xl space-y-8 py-4">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            Educator RBAC · Live Cohort Aggregations
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            Faculty Classroom Console
          </h1>
          <p className="text-sm text-ink-muted">
            Identify quantum misconceptions from graded quiz attempts, inspect challenge pass-rate bottlenecks, and export formula-safe CSV reports.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={exporting}
          className="sci-btn-primary px-4 py-2 text-xs"
        >
          <Download className="h-3.5 w-3.5" />
          {exporting ? "Exporting..." : "Export Cohort CSV"}
        </button>
      </header>

      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface lg:grid-cols-4">
        <div className="p-5">
          <p className="text-xs text-ink-subtle">Enrolled Students</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {cs.total_students}{" "}
            <span className="text-xs font-normal text-ink-subtle">({cs.active_students} active)</span>
          </p>
        </div>
        <div className="border-l border-line p-5">
          <p className="text-xs text-ink-subtle">Cohort Avg Quiz Score</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {cs.average_quiz_score !== null ? `${cs.average_quiz_score}%` : "—"}
          </p>
        </div>
        <div className="border-t border-line p-5 lg:border-l lg:border-t-0">
          <p className="text-xs text-ink-subtle">Total Quiz Attempts</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">{cs.total_quiz_attempts}</p>
        </div>
        <div className="border-l border-t border-line p-5 lg:border-t-0">
          <p className="text-xs text-ink-subtle">Total Simulations Run</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">{cs.total_simulations_run}</p>
        </div>
      </div>

      <section className="sci-panel space-y-4 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Live Per-Question Misconception Heatmap
          </h2>
          <span className="text-[11px] text-ink-subtle">Sorted highest miss rate first</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-[11px] uppercase tracking-wider text-ink-subtle">
                <th className="py-2 pr-3 font-medium">Topic</th>
                <th className="py-2 pr-3 font-medium">Question</th>
                <th className="py-2 pr-3 font-medium">Attempts</th>
                <th className="py-2 pr-3 font-medium">Missed</th>
                <th className="py-2 font-medium">Miss Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.misconception_heatmap.map((row) => (
                <tr key={`${row.quiz_slug}-${row.question_id}`}>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-accent">{row.topic}</td>
                  <td className="max-w-md py-2.5 pr-3 text-ink">{row.prompt}</td>
                  <td className="py-2.5 pr-3 font-mono text-ink-muted">{row.attempts}</td>
                  <td className="py-2.5 pr-3 font-mono text-err">{row.missed}</td>
                  <td className="py-2.5">
                    <span className={`inline-block rounded px-2 py-0.5 font-mono text-[11px] font-medium ${heatColor(row.miss_rate_pct, row.attempts)}`}>
                      {row.attempts === 0 ? "No data" : `${row.miss_rate_pct}%`}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sci-panel space-y-4 p-5">
        <h2 className="font-serif text-lg font-semibold text-ink">Hands-On Challenge Pass Rates</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {data.challenge_pass_rates.map((ch) => (
            <div key={ch.slug} className="space-y-2 rounded-md border border-line bg-subtle p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-ink">{ch.title}</span>
                <span className="font-mono font-medium text-ok">{ch.pass_rate_pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${Math.min(100, Math.max(0, ch.pass_rate_pct))}%` }}
                />
              </div>
              <p className="text-[11px] text-ink-subtle">
                {ch.passed}/{ch.attempts} attempts passed · {ch.unique_students_passed} unique learner(s)
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="sci-panel overflow-x-auto p-5">
        <h2 className="mb-3 font-serif text-lg font-semibold text-ink">Student Cohort Roster</h2>
        {data.students.length === 0 ? (
          <p className="text-xs text-ink-muted">No students enrolled yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-[11px] uppercase tracking-wider text-ink-subtle">
                <th className="py-2 pr-3 font-medium">Name</th>
                <th className="py-2 pr-3 font-medium">Email</th>
                <th className="py-2 pr-3 font-medium">Level</th>
                <th className="py-2 pr-3 font-medium">Lessons</th>
                <th className="py-2 pr-3 font-medium">Avg Quiz</th>
                <th className="py-2 pr-3 font-medium">Challenges</th>
                <th className="py-2 font-medium">Passport</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.students.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-3 font-medium text-ink">{s.full_name}</td>
                  <td className="py-2.5 pr-3 text-ink-muted">{s.email}</td>
                  <td className="py-2.5 pr-3 capitalize text-ink-muted">{s.learner_level}</td>
                  <td className="py-2.5 pr-3 font-mono text-ink">{s.lessons_completed}</td>
                  <td className="py-2.5 pr-3 font-mono text-ink">
                    {s.average_quiz_score !== null ? `${s.average_quiz_score}%` : "—"}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-ink">{s.challenges_passed}</td>
                  <td className="py-2.5">
                    {s.public_passport_enabled ? (
                      <Link href={`/passport/${s.id}`} className="text-accent hover:underline">
                        View
                      </Link>
                    ) : (
                      <span className="text-ink-subtle">Private</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

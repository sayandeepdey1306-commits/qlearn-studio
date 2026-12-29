"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AwardIcon as Award, CheckCircleIcon as CheckCircle2, CopyIcon as Copy, ShieldAlertIcon as ShieldAlert, ShieldIcon as ShieldCheck } from "@/components/Icons";
import { api, ApiError } from "@/lib/api";
import type { PassportData } from "@/lib/types";

export default function SkillPassportPage() {
  const params = useParams();
  const userId = String(params?.userId || "");
  const [data, setData] = useState<PassportData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean;
    verified_at: string;
    algorithm: string;
  } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!userId) return;
    api
      .getPassport(userId)
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
          setError(
            "This learner's Quantum Skill Passport was not found or is currently set to private. The owner can enable public sharing from their Dashboard."
          );
        } else {
          setError(err instanceof Error ? err.message : "Could not load Skill Passport.");
        }
      });
  }, [userId]);

  const handleVerify = async () => {
    if (!data) return;
    setVerifying(true);
    try {
      const res = await api.verifyPassport(userId, data.integrity.digest);
      setVerifyResult({
        valid: res.valid,
        verified_at: res.verified_at,
        algorithm: res.algorithm,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification check failed.");
    } finally {
      setVerifying(false);
    }
  };

  const handleCopy = () => {
    if (typeof window === "undefined") return;
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (error) {
    return (
      <div className="sci-panel mx-auto my-8 max-w-lg space-y-4 p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-warn" />
        <h1 className="font-serif text-xl font-semibold text-ink">Skill Passport Unavailable</h1>
        <p className="text-sm leading-relaxed text-ink-muted">{error}</p>
        <Link href="/dashboard" className="sci-btn-primary px-4 py-2 text-xs">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  if (!data) {
    return <p className="py-6 text-sm text-ink-muted">Loading verified Skill Passport...</p>;
  }

  const p = data.passport;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard" className="text-xs font-medium text-accent hover:underline">
          Back to Dashboard
        </Link>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleCopy} className="sci-btn-secondary px-3 py-1.5 text-xs">
            <Copy className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy Share Link"}
          </button>
          <button
            type="button"
            disabled={verifying}
            onClick={handleVerify}
            className="sci-btn-primary px-3.5 py-1.5 text-xs"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {verifying ? "Verifying..." : "Verify Integrity"}
          </button>
        </div>
      </div>

      {/* Verified Academic Certificate */}
      <article className="sci-panel space-y-7 border-line-strong bg-surface p-8 sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
              <Award className="h-3.5 w-3.5" /> QLearn AI · Proof-of-Work Skill Passport
            </span>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">{p.full_name}</h1>
            <p className="text-xs text-ink-muted">
              Level: <span className="capitalize text-ink">{p.learner_level}</span> · Member since{" "}
              {p.member_since || " - "} · Sharing:{" "}
              <span className={data.public_sharing_enabled ? "text-ok" : "text-warn"}>
                {data.public_sharing_enabled ? "Public (Opt-in)" : "Private (Owner View)"}
              </span>
            </p>
          </div>
          <div className="rounded-md border border-line bg-subtle px-3.5 py-2 text-right font-mono text-[11px]">
            <div className="font-medium text-ink">QLEARN AI</div>
            <div className="text-ink-subtle">ID: {p.user_id.slice(0, 13)}…</div>
          </div>
        </div>

        <div className="grid grid-cols-2 overflow-hidden rounded-md border border-line sm:grid-cols-4">
          <div className="p-4">
            <p className="text-[11px] text-ink-subtle">Lessons Completed</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-ink">
              {p.lessons_completed}/{p.total_lessons}
            </p>
          </div>
          <div className="border-l border-line p-4">
            <p className="text-[11px] text-ink-subtle">Challenges Passed</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-ok">
              {p.challenges_passed}/{p.total_challenges}
            </p>
          </div>
          <div className="border-t border-line p-4 sm:border-l sm:border-t-0">
            <p className="text-[11px] text-ink-subtle">Avg Quiz Score</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-ink">
              {p.average_quiz_score !== null ? `${p.average_quiz_score}%` : " - "}
            </p>
          </div>
          <div className="border-l border-t border-line p-4 sm:border-t-0">
            <p className="text-[11px] text-ink-subtle">Saved Circuits</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-ink">{p.saved_circuits_count}</p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2.5">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
              Verified Qiskit Challenges
            </h2>
            {p.passed_challenge_slugs.length === 0 ? (
              <p className="text-xs text-ink-subtle">No verified challenges passed yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {p.passed_challenge_slugs.map((slug) => (
                  <li
                    key={slug}
                    className="flex items-center gap-2 rounded-md border border-ok/25 bg-ok-soft px-3 py-1.5 text-ok"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="capitalize">{slug.replace("challenge-", "").replace(/-/g, " ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2.5">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
              Best Quiz Scores (Backend-Graded)
            </h2>
            {Object.keys(p.best_quiz_scores).length === 0 ? (
              <p className="text-xs text-ink-subtle">No graded quizzes recorded yet.</p>
            ) : (
              <ul className="divide-y divide-line rounded-md border border-line bg-surface text-xs">
                {Object.entries(p.best_quiz_scores).map(([slug, score]) => (
                  <li key={slug} className="flex items-center justify-between px-3 py-2">
                    <span className="capitalize text-ink">{slug.replace(/-/g, " ")}</span>
                    <span className="font-mono font-semibold text-accent">{score}%</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-2 rounded-md border border-line bg-subtle p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-ink">
              Server Integrity Digest ({data.integrity.algorithm})
            </span>
            {verifyResult && (
              <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${
                  verifyResult.valid
                    ? "border-ok/30 bg-ok-soft text-ok"
                    : "border-err/30 bg-err-soft text-err"
                }`}
              >
                {verifyResult.valid ? "Verified match" : "Digest mismatch"}
              </span>
            )}
          </div>
          <code className="block break-all rounded border border-line bg-surface p-2 font-mono text-[11px] text-ink">
            {data.integrity.digest}
          </code>
          <p className="text-[11px] leading-relaxed text-ink-subtle">{data.integrity.disclaimer}</p>
        </div>
      </article>
    </div>
  );
}

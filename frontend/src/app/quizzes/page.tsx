"use client";

import { useEffect, useState } from "react";
import { ArrowLeftIcon as ArrowLeft, ArrowRightIcon as ArrowRight, CheckCircleIcon as CheckCircle2, PlusIcon as Plus, ResetIcon as RotateCcw, XCircleIcon as XCircle } from "@/components/Icons";
import { api, getStoredUser } from "@/lib/api";
import type { CircuitIR, GateName, GateOperation } from "@/lib/types";

type QuizItem = Awaited<ReturnType<typeof api.getQuizzes>>["quizzes"][number];
type ChallengeItem = Awaited<ReturnType<typeof api.getChallenges>>["challenges"][number];

const ALL_GATES: { label: string; gate: GateName; kind: "single" | "rotation" | "controlled" | "swap" }[] = [
  { label: "H", gate: "h", kind: "single" },
  { label: "X", gate: "x", kind: "single" },
  { label: "Y", gate: "y", kind: "single" },
  { label: "Z", gate: "z", kind: "single" },
  { label: "S", gate: "s", kind: "single" },
  { label: "T", gate: "t", kind: "single" },
  { label: "RX(θ)", gate: "rx", kind: "rotation" },
  { label: "RY(θ)", gate: "ry", kind: "rotation" },
  { label: "RZ(θ)", gate: "rz", kind: "rotation" },
  { label: "CNOT", gate: "cx", kind: "controlled" },
  { label: "CZ", gate: "cz", kind: "controlled" },
  { label: "SWAP", gate: "swap", kind: "swap" },
];

export default function QuizzesPage() {
  const [mode, setMode] = useState<"quizzes" | "challenges">("quizzes");
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<QuizItem | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<Awaited<ReturnType<typeof api.submitQuiz>> | null>(null);
  const [quizSubmitting, setQuizSubmitting] = useState(false);

  const [challengeOps, setChallengeOps] = useState<Record<string, GateOperation[]>>({});
  const [gateChoice, setGateChoice] = useState<
    Record<string, { gate: GateName; ctrl: number; tgt: number; tgt2: number; theta: string }>
  >({});
  const [challengeFeedback, setChallengeFeedback] = useState<
    Record<string, { passed: boolean; feedback: string }>
  >({});
  const [challengeErrors, setChallengeErrors] = useState<Record<string, string | null>>({});
  const [verifyingSlug, setVerifyingSlug] = useState<string | null>(null);
  const [showHint, setShowHint] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [quizzesError, setQuizzesError] = useState<string | null>(null);
  const [challengesError, setChallengesError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAssessments = async () => {
    setLoading(true);
    setQuizzesError(null);
    setChallengesError(null);
    const [qRes, cRes] = await Promise.allSettled([api.getQuizzes(), api.getChallenges()]);
    if (qRes.status === "fulfilled") {
      setQuizzes(qRes.value.quizzes);
      setSelectedQuiz((prev) =>
        prev ? qRes.value.quizzes.find((q) => q.slug === prev.slug) || qRes.value.quizzes[0] || null : qRes.value.quizzes[0] || null
      );
    } else {
      setQuizzesError(qRes.reason instanceof Error ? qRes.reason.message : "Failed to load quizzes.");
    }
    if (cRes.status === "fulfilled") {
      setChallenges(cRes.value.challenges);
    } else {
      setChallengesError(cRes.reason instanceof Error ? cRes.reason.message : "Failed to load challenges.");
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadAssessments();
  }, []);

  const handleSubmitQuiz = async () => {
    if (!selectedQuiz) return;
    if (!getStoredUser()) {
      setError("Please sign in first so the backend can grade and persist your quiz attempt.");
      return;
    }
    const answered = selectedQuiz.questions.filter((q) => answers[q.id] !== undefined).length;
    if (answered === 0) {
      setError("Select an answer for at least one question before submitting.");
      return;
    }
    setQuizSubmitting(true);
    setError(null);
    try {
      const res = await api.submitQuiz(selectedQuiz.slug, answers);
      setQuizResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quiz submission failed.");
    } finally {
      setQuizSubmitting(false);
    }
  };

  const getChoice = (slug: string) =>
    gateChoice[slug] || { gate: "h" as GateName, ctrl: 0, tgt: 0, tgt2: 1, theta: "1.5708" };

  const addChallengeGate = (ch: ChallengeItem) => {
    const choice = getChoice(ch.slug);
    const meta = ALL_GATES.find((g) => g.gate === choice.gate) || ALL_GATES[0];
    setChallengeErrors((prev) => ({ ...prev, [ch.slug]: null }));

    let op: GateOperation;
    if (meta.kind === "single") {
      op = { gate: choice.gate, controls: [], targets: [choice.tgt], parameters: [] };
    } else if (meta.kind === "rotation") {
      const val = Number(choice.theta.trim());
      if (choice.theta.trim() === "" || !Number.isFinite(val) || Math.abs(val) > 1e6) {
        setChallengeErrors((prev) => ({
          ...prev,
          [ch.slug]: "Angle θ must be a finite number within [-1e6, 1e6] radians.",
        }));
        return;
      }
      op = { gate: choice.gate, controls: [], targets: [choice.tgt], parameters: [val] };
    } else if (meta.kind === "controlled") {
      if (choice.ctrl === choice.tgt) {
        setChallengeErrors((prev) => ({ ...prev, [ch.slug]: "Control and target qubits must be distinct." }));
        return;
      }
      op = { gate: choice.gate, controls: [choice.ctrl], targets: [choice.tgt], parameters: [] };
    } else {
      if (choice.tgt === choice.tgt2) {
        setChallengeErrors((prev) => ({ ...prev, [ch.slug]: "SWAP requires two distinct qubits." }));
        return;
      }
      op = { gate: "swap", controls: [], targets: [choice.tgt, choice.tgt2], parameters: [] };
    }
    setChallengeOps((prev) => ({ ...prev, [ch.slug]: [...(prev[ch.slug] || []), op] }));
  };

  const handleVerifyChallenge = async (ch: ChallengeItem) => {
    if (!getStoredUser()) {
      setChallengeErrors((prev) => ({
        ...prev,
        [ch.slug]: "Please sign in first to submit circuit challenges.",
      }));
      return;
    }
    const circuit: CircuitIR = {
      schema_version: 1,
      qubits: ch.required_qubits,
      classical_bits: ch.required_qubits,
      operations: challengeOps[ch.slug] || [],
      measurements: Array.from({ length: ch.required_qubits }, (_, i) => ({
        qubit: i,
        classical_bit: i,
      })),
    };
    setChallengeErrors((prev) => ({ ...prev, [ch.slug]: null }));
    setVerifyingSlug(ch.slug);
    try {
      const res = await api.submitChallenge(ch.slug, circuit);
      setChallengeFeedback((prev) => ({
        ...prev,
        [ch.slug]: { passed: res.passed, feedback: res.feedback },
      }));
    } catch (err) {
      setChallengeErrors((prev) => ({
        ...prev,
        [ch.slug]: err instanceof Error ? err.message : "Challenge verification failed.",
      }));
    } finally {
      setVerifyingSlug(null);
    }
  };

  const activeQuestion = selectedQuiz?.questions[qIndex] || null;
  const answeredCount = selectedQuiz
    ? selectedQuiz.questions.filter((q) => answers[q.id] !== undefined).length
    : 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="space-y-1">
          <p className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-accent">
            Assessment Workbench
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Quizzes &amp; Circuit Challenges
          </h1>
          <p className="text-xs text-ink-muted sm:text-sm">
            Backend-graded conceptual checks and phase-sensitive Qiskit Aer statevector challenges.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-line bg-surface p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("quizzes")}
            className={`rounded px-3 py-1.5 font-medium transition ${
              mode === "quizzes"
                ? "bg-subtle text-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Quizzes <span className="ml-1 font-mono text-[10px] text-ink-subtle">{quizzes.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("challenges")}
            className={`rounded px-3 py-1.5 font-medium transition ${
              mode === "challenges"
                ? "bg-subtle text-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Challenges <span className="ml-1 font-mono text-[10px] text-ink-subtle">{challenges.length}</span>
          </button>
        </div>
      </header>

      {error && (
        <p className="rounded-md border border-err/30 bg-err-soft p-3 text-xs text-err" role="alert">
          {error}
        </p>
      )}

      {/* Linear split: compact topic list on left + focused question panel on right */}
      {mode === "quizzes" && (
        quizzesError && quizzes.length === 0 ? (
          <div className="sci-panel flex flex-wrap items-center justify-between gap-3 border-err/30 bg-err-soft p-5 text-xs text-err" role="alert">
            <span>{quizzesError}</span>
            <button type="button" onClick={() => void loadAssessments()} className="sci-btn-secondary px-3 py-1.5 text-xs text-ink">
              Retry
            </button>
          </div>
        ) : loading && quizzes.length === 0 ? (
          <p className="py-6 text-sm text-ink-muted">Loading quizzes…</p>
        ) : quizzes.length === 0 ? (
          <div className="sci-panel p-6 text-center text-xs text-ink-muted">
            No quizzes are available right now.
          </div>
        ) : (
        <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
          <aside className="space-y-1">
            <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-ink-subtle">
              Topics
            </p>
            {quizzes.map((q, idx) => {
              const active = selectedQuiz?.slug === q.slug;
              return (
                <button
                  key={q.slug}
                  type="button"
                  onClick={() => {
                    setSelectedQuiz(q);
                    setQIndex(0);
                    setAnswers({});
                    setQuizResult(null);
                    setError(null);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition ${
                    active
                      ? "border-line-strong bg-subtle font-medium text-ink"
                      : "border-transparent text-ink-muted hover:bg-subtle/60 hover:text-ink"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="font-mono text-[10px] text-ink-subtle">
                      Q{String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate">{q.title}</span>
                  </span>
                  {active && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
                </button>
              );
            })}
          </aside>

          {selectedQuiz && activeQuestion && (
            <div className="sci-panel flex flex-col justify-between overflow-hidden">
              {/* Top progress bar & step indicators */}
              <div className="space-y-3 border-b border-line bg-rail px-5 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded border border-accent/30 bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                      {selectedQuiz.title}
                    </span>
                    <span className="font-mono text-[11px] text-ink-subtle">
                      {qIndex + 1} / {selectedQuiz.questions.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5" aria-label="Question steps">
                    {selectedQuiz.questions.map((q, i) => {
                      const done = answers[q.id] !== undefined;
                      const current = i === qIndex;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setQIndex(i)}
                          aria-label={`Jump to question ${i + 1}`}
                          className={`h-1.5 rounded-full transition-all ${
                            current
                              ? "w-6 bg-accent"
                              : done
                              ? "w-2.5 bg-ok"
                              : "w-2.5 bg-line-strong hover:bg-ink-subtle"
                          }`}
                        />
                      );
                    })}
                    <span className="ml-2 font-mono text-[11px] text-ink-subtle">
                      {answeredCount} answered
                    </span>
                  </div>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-subtle">
                  <div
                    className="h-full bg-accent transition-all duration-200"
                    style={{ width: `${((qIndex + 1) / selectedQuiz.questions.length) * 100}%` }}
                  />
                </div>
              </div>

              {/* Active Question Stage */}
              <div className="space-y-5 p-6">
                <h2 className="text-lg font-semibold leading-snug tracking-tight text-ink sm:text-xl">
                  {activeQuestion.prompt}
                </h2>

                <div className="space-y-2">
                  {activeQuestion.options.map((opt, optIdx) => {
                    const chosen = answers[activeQuestion.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [activeQuestion.id]: optIdx }))}
                        className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-xs leading-relaxed transition sm:text-sm ${
                          chosen
                            ? "border-accent bg-accent-soft text-ink"
                            : "border-line bg-canvas text-ink-muted hover:border-line-strong hover:bg-subtle/60 hover:text-ink"
                        }`}
                      >
                        <kbd
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-[11px] font-semibold ${
                            chosen
                              ? "bg-accent text-accent-fg"
                              : "border border-line-strong bg-surface text-ink-subtle"
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </kbd>
                        <span className="flex-1">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {quizResult && (
                  <div className="space-y-2.5 border-t border-line pt-5">
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-sm font-semibold text-ink">
                        Score: {quizResult.score} / {quizResult.total_questions} ({quizResult.percentage}%)
                      </p>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${
                          quizResult.percentage >= 70
                            ? "border-ok/30 bg-ok-soft text-ok"
                            : "border-warn/30 bg-warn-soft text-warn"
                        }`}
                      >
                        {quizResult.percentage >= 70 ? "PASSED" : "REVIEW"}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {quizResult.feedback.map((f, idx) => {
                        const matchedQ = selectedQuiz.questions.find((q) => q.id === f.question_id);
                        return (
                          <div
                            key={f.question_id}
                            className={`flex items-start gap-2 rounded-md border p-2.5 text-xs leading-relaxed ${
                              f.correct
                                ? "border-ok/30 bg-ok-soft text-ok"
                                : "border-err/30 bg-err-soft text-err"
                            }`}
                          >
                            {f.correct ? (
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            )}
                            <div className="space-y-0.5">
                              {matchedQ && (
                                <p className="font-medium text-ink">
                                  Q{idx + 1}: {matchedQ.prompt}
                                </p>
                              )}
                              <p>{f.explanation}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-rail px-5 py-3">
                <button
                  type="button"
                  disabled={qIndex === 0}
                  onClick={() => setQIndex((i) => Math.max(0, i - 1))}
                  className="sci-btn-secondary px-3 py-1.5 text-xs"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Previous
                </button>
                {qIndex < selectedQuiz.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setQIndex((i) => Math.min(selectedQuiz.questions.length - 1, i + 1))}
                    className="sci-btn-primary px-4 py-1.5 text-xs"
                  >
                    Next <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmitQuiz}
                    disabled={quizSubmitting}
                    className="sci-btn-primary px-4 py-1.5 text-xs"
                  >
                    {quizSubmitting ? "Grading…" : "Submit for grading"}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        )
      )}

      {/* Hands-on circuit challenges */}
      {mode === "challenges" && (
        challengesError && challenges.length === 0 ? (
          <div className="sci-panel flex flex-wrap items-center justify-between gap-3 border-err/30 bg-err-soft p-5 text-xs text-err" role="alert">
            <span>{challengesError}</span>
            <button type="button" onClick={() => void loadAssessments()} className="sci-btn-secondary px-3 py-1.5 text-xs text-ink">
              Retry
            </button>
          </div>
        ) : loading && challenges.length === 0 ? (
          <p className="py-6 text-sm text-ink-muted">Loading challenges…</p>
        ) : challenges.length === 0 ? (
          <div className="sci-panel p-6 text-center text-xs text-ink-muted">
            No circuit challenges are available right now.
          </div>
        ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {challenges.map((ch) => {
            const fb = challengeFeedback[ch.slug];
            const chErr = challengeErrors[ch.slug];
            const ops = challengeOps[ch.slug] || [];
            const choice = getChoice(ch.slug);
            const meta = ALL_GATES.find((g) => g.gate === choice.gate) || ALL_GATES[0];

            return (
              <div key={ch.slug} className="sci-panel flex flex-col justify-between gap-4 p-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between font-mono text-[10.5px] text-ink-subtle">
                    <span className="rounded border border-line bg-subtle px-1.5 py-0.5 capitalize text-ink-muted">
                      {ch.difficulty}
                    </span>
                    <span>{ch.required_qubits} qubit(s)</span>
                  </div>
                  <h3 className="text-base font-semibold text-ink">{ch.title}</h3>
                  <p className="text-xs leading-relaxed text-ink-muted">{ch.description}</p>

                  <button
                    type="button"
                    onClick={() => setShowHint((prev) => ({ ...prev, [ch.slug]: !prev[ch.slug] }))}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    {showHint[ch.slug] ? "Hide hint" : "Show hint"}
                  </button>
                  {showHint[ch.slug] && (
                    <p className="border-l-2 border-accent pl-3 text-xs text-ink-muted">{ch.hint}</p>
                  )}

                  <div className="space-y-2 rounded-md border border-line bg-canvas p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={choice.gate}
                        onChange={(e) => {
                          const nextGate = e.target.value as GateName;
                          const nextMeta = ALL_GATES.find((g) => g.gate === nextGate);
                          let nextCtrl = choice.ctrl;
                          let nextTgt = choice.tgt;
                          let nextTgt2 = choice.tgt2;
                          if (ch.required_qubits >= 2) {
                            if (nextMeta?.kind === "controlled" && nextCtrl === nextTgt) {
                              nextTgt = nextCtrl === 0 ? 1 : 0;
                            } else if (nextMeta?.kind === "swap" && nextTgt === nextTgt2) {
                              nextTgt2 = nextTgt === 0 ? 1 : 0;
                            }
                          }
                          setGateChoice((prev) => ({
                            ...prev,
                            [ch.slug]: {
                              ...choice,
                              gate: nextGate,
                              ctrl: nextCtrl,
                              tgt: nextTgt,
                              tgt2: nextTgt2,
                            },
                          }));
                        }}
                        aria-label={`Gate for ${ch.title}`}
                        className="sci-input px-2 py-1 text-xs"
                      >
                        {ALL_GATES.filter(
                          (g) => (g.kind !== "controlled" && g.kind !== "swap") || ch.required_qubits >= 2
                        ).map((g) => (
                          <option key={g.gate} value={g.gate}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                      {meta.kind === "controlled" && (
                        <select
                          value={choice.ctrl}
                          onChange={(e) =>
                            setGateChoice((prev) => ({
                              ...prev,
                              [ch.slug]: { ...choice, ctrl: Number(e.target.value) },
                            }))
                          }
                          aria-label="Control qubit"
                          className="sci-input px-2 py-1 font-mono text-xs"
                        >
                          {Array.from({ length: ch.required_qubits }, (_, i) => (
                            <option key={i} value={i}>
                              ctrl q{i}
                            </option>
                          ))}
                        </select>
                      )}
                      <select
                        value={choice.tgt}
                        onChange={(e) =>
                          setGateChoice((prev) => ({
                            ...prev,
                            [ch.slug]: { ...choice, tgt: Number(e.target.value) },
                          }))
                        }
                        aria-label="Target qubit"
                        className="sci-input px-2 py-1 font-mono text-xs"
                      >
                        {Array.from({ length: ch.required_qubits }, (_, i) => (
                          <option key={i} value={i}>
                            tgt q{i}
                          </option>
                        ))}
                      </select>
                      {meta.kind === "swap" && (
                        <select
                          value={choice.tgt2}
                          onChange={(e) =>
                            setGateChoice((prev) => ({
                              ...prev,
                              [ch.slug]: { ...choice, tgt2: Number(e.target.value) },
                            }))
                          }
                          aria-label="Second SWAP qubit"
                          className="sci-input px-2 py-1 font-mono text-xs"
                        >
                          {Array.from({ length: ch.required_qubits }, (_, i) => (
                            <option key={i} value={i}>
                              with q{i}
                            </option>
                          ))}
                        </select>
                      )}
                      {meta.kind === "rotation" && (
                        <input
                          type="number"
                          step="0.1"
                          value={choice.theta}
                          onChange={(e) =>
                            setGateChoice((prev) => ({
                              ...prev,
                              [ch.slug]: { ...choice, theta: e.target.value },
                            }))
                          }
                          aria-label="Rotation angle radians"
                          className="sci-input w-20 px-2 py-1 font-mono text-xs"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => addChallengeGate(ch)}
                        className="sci-btn-secondary px-2 py-1 text-xs"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setChallengeOps((prev) => ({ ...prev, [ch.slug]: [] }))}
                        className="sci-btn-secondary px-2 py-1 text-xs"
                      >
                        <RotateCcw className="h-3 w-3" /> Reset
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1 font-mono text-[11px]">
                      {ops.length === 0 ? (
                        <span className="text-ink-subtle">
                          No gates yet (initial |{"0".repeat(ch.required_qubits)}⟩)
                        </span>
                      ) : (
                        ops.map((op, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() =>
                              setChallengeOps((prev) => ({
                                ...prev,
                                [ch.slug]: (prev[ch.slug] || []).filter((_, idx) => idx !== i),
                              }))
                            }
                            className="rounded border border-line bg-subtle px-2 py-0.5 text-ink hover:border-err hover:text-err"
                          >
                            {op.gate.toUpperCase()}({[...op.controls, ...op.targets].join(",")}
                            {op.parameters.length > 0 ? `, θ=${op.parameters[0].toFixed(2)}` : ""}) ×
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 border-t border-line pt-3">
                  <button
                    type="button"
                    onClick={() => handleVerifyChallenge(ch)}
                    disabled={verifyingSlug === ch.slug}
                    className="sci-btn-primary px-3.5 py-1.5 text-xs"
                  >
                    {verifyingSlug === ch.slug ? "Simulating…" : "Simulate & verify"}
                  </button>
                  {chErr && (
                    <p className="rounded border border-err/30 bg-err-soft p-2 text-xs text-err">
                      {chErr}
                    </p>
                  )}
                  {fb && (
                    <p
                      className={`rounded border p-2 text-xs ${
                        fb.passed
                          ? "border-ok/30 bg-ok-soft text-ok"
                          : "border-warn/30 bg-warn-soft text-warn"
                      }`}
                    >
                      {fb.feedback}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        )
      )}
    </div>
  );
}

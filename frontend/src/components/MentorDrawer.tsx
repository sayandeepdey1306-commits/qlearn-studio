"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ChatIcon as Bot, PlayIcon as Play, SendIcon as Send, ShieldAlertIcon as ShieldAlert, ShieldIcon as ShieldCheck, OrbitIcon, TrashIcon as Trash2 } from "@/components/Icons";
import { ApiError, api, getStoredUser } from "@/lib/api";
import type { CircuitIR, MentorLanguage, MentorResponse, SimulationResult } from "@/lib/types";

const MAX_QUESTION_CHARS = 2000;

interface MentorDrawerProps {
  circuit?: CircuitIR;
  simulationId?: string;
  lessonSlug?: string;
  defaultQuestion?: string;
  staleCircuit?: boolean;
  compact?: boolean;
}

/** Convert residual simple LaTeX math tokens to crisp Unicode without innerHTML. */
function cleanResidualLatex(text: string): string {
  return text
    .replace(/\$\$([^$]+)\$\$/g, (_, inner: string) => inner.trim())
    .replace(/\$([^$\n]+)\$/g, (_, inner: string) => inner.trim())
    .replace(/\\ket\{([^{}]+)\}/g, "|$1⟩")
    .replace(/\\bra\{([^{}]+)\}/g, "⟨$1|")
    .replace(/\\sqrt\{([^{}]+)\}/g, "√$1")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)")
    .replaceAll("\\langle", "⟨")
    .replaceAll("\\rangle", "⟩")
    .replaceAll("\\otimes", "⊗")
    .replaceAll("\\oplus", "⊕")
    .replaceAll("\\pi", "π")
    .replaceAll("\\theta", "θ")
    .replaceAll("\\phi", "φ")
    .replaceAll("\\psi", "ψ")
    .replaceAll("\\Phi", "Φ")
    .replaceAll("\\Psi", "Ψ")
    .replaceAll("\\approx", "≈")
    .replaceAll("\\times", "×")
    .replaceAll("\\cdot", "·")
    .replaceAll("\\pm", "±")
    .replaceAll("\\rightarrow", "→")
    .replaceAll("\\to", "→");
}

function precleanResponse(res: MentorResponse): MentorResponse {
  return {
    ...res,
    answer: cleanResidualLatex(res.answer),
    learning_steps: (res.learning_steps || []).map((s) => cleanResidualLatex(s)),
  };
}

/** Safe minimal inline markdown renderer (no dangerouslySetInnerHTML). Input is pre-cleaned once. */
function renderSafeInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={idx} className="rounded bg-subtle px-1 py-0.5 font-mono text-[11px] text-ink">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic text-ink">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function ModeLine({ mode, label }: { mode: string; label: string }) {
  if (mode === "security_guardrail") {
    return (
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-warn">
        <ShieldAlert className="h-3.5 w-3.5" />
        <span>{label}</span>
      </div>
    );
  }
  if (mode === "live_llm") {
    return (
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-ok">
        <OrbitIcon className="h-3.5 w-3.5" />
        <span>{label}</span>
      </div>
    );
  }
  return (
    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-accent">
      <ShieldCheck className="h-3.5 w-3.5" />
      <span>{label}</span>
    </div>
  );
}

interface MentorMessageItemProps {
  idx: number;
  q: string;
  res: MentorResponse;
  inlineResult?: SimulationResult;
  isRunning: boolean;
  onRunSuggested: (idx: number, ir: CircuitIR) => void;
}

/** Memoized message row so typing in the composer never re-renders past long replies. */
const MentorMessageItem = memo(function MentorMessageItem({
  idx,
  q,
  res,
  inlineResult,
  isRunning,
  onRunSuggested,
}: MentorMessageItemProps) {
  return (
    <div className="space-y-2 border-b border-line pb-3 last:border-b-0 last:pb-0">
      <p className="rounded bg-subtle px-3 py-1.5 text-xs font-medium text-ink break-words">
        {q}
      </p>
      <div className="space-y-1.5 text-xs leading-relaxed text-ink-muted">
        <ModeLine mode={res.mode} label={res.mode_label} />
        {res.grounding_verified === false && (
          <p className="rounded border border-warn/30 bg-warn-soft px-2 py-1 text-[11px] text-warn" role="status">
            Automated grounding check flagged a possible count or unrun-circuit mismatch in this reply. Cross-check against the Qiskit Aer simulator output.
          </p>
        )}
        <div className="space-y-1 whitespace-pre-line break-words">
          {res.answer.split("\n").map((line, i) => {
            const trimmed = line.trim();
            if (/^[-*]\s+/.test(trimmed)) {
              return (
                <p key={i} className="pl-3 -indent-2">
                  • {renderSafeInline(trimmed.replace(/^[-*]\s+/, ""))}
                </p>
              );
            }
            return <p key={i}>{renderSafeInline(line)}</p>;
          })}
        </div>
        {res.learning_steps.length > 0 && (
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] text-ink">
            {res.learning_steps.map((s, i) => (
              <li key={i}>{renderSafeInline(s)}</li>
            ))}
          </ol>
        )}
        {res.suggested_circuit && (
          <div className="mt-2 rounded border border-line bg-subtle p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-ink">
                Suggested: {res.suggested_circuit.title}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => onRunSuggested(idx, res.suggested_circuit!.circuit_ir)}
                  className="sci-btn-primary px-2 py-1 text-[10px]"
                >
                  <Play className="h-3 w-3" />
                  {isRunning ? "Running..." : "Run"}
                </button>
                <Link
                  href={`/circuit-lab?load=${encodeURIComponent(JSON.stringify(res.suggested_circuit.circuit_ir))}`}
                  className="sci-btn-secondary px-2 py-1 text-[10px]"
                >
                  Open in Lab
                </Link>
              </div>
            </div>
            {inlineResult && (
              <div className="mt-2 rounded bg-code px-2 py-1.5 font-mono text-[10px] text-code-fg">
                Aer 512 shots:{" "}
                {Object.entries(inlineResult.counts)
                  .map(([k, v]) => `|${k}⟩=${v}`)
                  .join(" · ")}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

export default function MentorDrawer({
  circuit,
  simulationId,
  lessonSlug,
  defaultQuestion = "",
  staleCircuit = false,
  compact = false,
}: MentorDrawerProps) {
  const [question, setQuestion] = useState(defaultQuestion);
  const [level, setLevel] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [language, setLanguage] = useState<MentorLanguage>("en");
  const [loading, setLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [streamMeta, setStreamMeta] = useState<{ mode: string; mode_label: string } | null>(null);
  const [streamText, setStreamText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<{ q: string; res: MentorResponse }[]>([]);
  const [inlineSim, setInlineSim] = useState<{ idx: number; result: SimulationResult } | null>(null);
  const [inlineRunningIdx, setInlineRunningIdx] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (defaultQuestion) {
      setQuestion(defaultQuestion.slice(0, MAX_QUESTION_CHARS));
    }
  }, [defaultQuestion]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!loading) {
      setElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec((Date.now() - startedAt) / 1000);
    }, 200);
    return () => window.clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [history.length, loading, streamText]);

  useEffect(() => {
    let cancelled = false;
    const user = getStoredUser();
    if (user?.learner_level) {
      setLevel(user.learner_level);
    }
    if (user) {
      api
        .getMentorHistory(8)
        .then((res) => {
          if (cancelled || res.history.length === 0) return;
          const mapped = [...res.history].reverse().map((h) => ({
            q: h.question,
            res: precleanResponse({
              answer: h.response,
              learning_steps: [],
              mode: h.mode,
              mode_label:
                h.mode === "live_llm"
                  ? "Saved Live AI Reply"
                  : h.mode === "security_guardrail"
                  ? "QT Safety Guardrail"
                  : "Saved Grounded Reply",
              grounded_on_simulation: false,
              injection_blocked: h.mode === "security_guardrail",
            }),
          }));
          setHistory((prev) => (prev.length === 0 ? mapped : prev));
        })
        .catch(() => {
          // silently ignore if guest/expired
        });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const qText = question.trim();
    if (loading || !qText) return;
    if (qText.length > MAX_QUESTION_CHARS) {
      setError(`Please keep questions under ${MAX_QUESTION_CHARS} characters.`);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setPendingQuestion(qText);
    setStreamMeta(null);
    setStreamText("");
    setQuestion("");

    const payload = {
      question: qText,
      learner_level: level,
      lesson_slug: lessonSlug,
      circuit_ir: circuit,
      simulation_id: staleCircuit ? undefined : simulationId,
      language,
    };

    let receivedFinal = false;
    let streamedAnyDelta = false;
    let acc = "";

    try {
      await api.streamMentor(payload, {
        signal: controller.signal,
        onMeta: (meta) => setStreamMeta(meta),
        onDelta: (chunk) => {
          streamedAnyDelta = true;
          acc += chunk;
          setStreamText(cleanResidualLatex(acc));
        },
        onDone: (finalRes) => {
          receivedFinal = true;
          setHistory((prev) => [...prev, { q: qText, res: precleanResponse(finalRes) }]);
        },
      });
    } catch (err) {
      if (err instanceof ApiError && err.errorCode === "USER_ABORTED") {
        setQuestion((prev) => prev || qText);
      } else if (!receivedFinal && !streamedAnyDelta && !(err instanceof ApiError && err.status === 422)) {
        // Fallback transparently to non-streaming /mentor/chat if SSE is unavailable or interrupted before first token
        try {
          const res = await api.askMentor(payload, controller.signal);
          setHistory((prev) => [...prev, { q: qText, res: precleanResponse(res) }]);
        } catch (fallbackErr) {
          if (fallbackErr instanceof ApiError && fallbackErr.errorCode === "USER_ABORTED") {
            setQuestion((prev) => prev || qText);
          } else {
            setError(fallbackErr instanceof Error ? fallbackErr.message : "Failed to reach QT Mentor.");
            setQuestion((prev) => prev || qText);
          }
        }
      } else if (!receivedFinal) {
        setError(err instanceof Error ? err.message : "Failed to reach QT Mentor.");
        setQuestion((prev) => prev || qText);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
      setPendingQuestion(null);
      setStreamMeta(null);
      setStreamText("");
    }
  };

  const handleRunSuggested = useCallback(async (idx: number, ir: CircuitIR) => {
    setInlineRunningIdx(idx);
    try {
      const out = await api.simulate(ir, 512, 42);
      setInlineSim({ idx, result: out.result });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run suggested circuit.");
    } finally {
      setInlineRunningIdx(null);
    }
  }, []);

  const handleClearHistory = async () => {
    handleCancel();
    setHistory([]);
    setInlineSim(null);
    setError(null);
    if (getStoredUser()) {
      await api.clearMentorHistory().catch(() => undefined);
    }
  };

  return (
    <div className="flex flex-col rounded-md border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Bot className="h-4 w-4 shrink-0 text-accent" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-ink">QT Tutor</h3>
            <p className="truncate text-[11px] text-ink-subtle">
              {simulationId && !staleCircuit
                ? "Grounded on latest Aer output"
                : staleCircuit
                ? "Re-run simulation to refresh grounding"
                : circuit
                ? "Connected to active Circuit IR"
                : "Step-by-step quantum guidance"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as MentorLanguage)}
            className="sci-input px-1.5 py-1 text-[11px]"
            aria-label="QT mentor language"
          >
            <option value="en">EN</option>
            <option value="hinglish">Hinglish</option>
            <option value="hi">हिन्दी</option>
            <option value="bn">বাংলা</option>
            <option value="ta">தமிழ்</option>
          </select>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value as "beginner" | "intermediate" | "advanced")}
            className="sci-input px-1.5 py-1 text-[11px]"
            aria-label="Learner level"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              title="Clear conversation history"
              aria-label="Clear conversation history"
              className="rounded border border-line p-1 text-ink-subtle hover:bg-subtle hover:text-err"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div
        ref={scrollRef}
        className={`sci-scroll space-y-3 overflow-y-auto px-3.5 py-3 ${
          compact ? "max-h-72" : "max-h-[420px]"
        }`}
      >
        {history.length === 0 && !loading && (
          <div className="space-y-2 border-l-2 border-line pl-3 text-xs leading-relaxed text-ink-muted">
            <p>Ask QT to check your intuition, derive a state transition, or inspect your actual counts.</p>
            <div className="flex flex-wrap gap-1.5">
              {[
                "Why 00 and 11 in Bell?",
                "Explain superposition",
                "Show Grover's search",
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setQuestion(prompt)}
                  className="rounded border border-line bg-subtle px-2 py-1 text-[11px] text-ink hover:border-accent hover:text-accent"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {history.map((item, idx) => (
          <MentorMessageItem
            key={idx}
            idx={idx}
            q={item.q}
            res={item.res}
            inlineResult={inlineSim?.idx === idx ? inlineSim.result : undefined}
            isRunning={inlineRunningIdx === idx}
            onRunSuggested={handleRunSuggested}
          />
        ))}

        {loading && pendingQuestion && (
          <div className="space-y-2 border-t border-line pt-3" role="status" aria-live="polite">
            <p className="rounded bg-subtle px-3 py-1.5 text-xs font-medium text-ink break-words">
              {pendingQuestion}
            </p>
            <div className="space-y-1.5 text-xs leading-relaxed text-ink-muted">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-accent">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent motion-safe:animate-pulse" />
                  {streamMeta ? streamMeta.mode_label : "QT is thinking..."}
                </span>
                <span className="font-mono text-[10px] text-ink-subtle">
                  {elapsedSec.toFixed(1)}s
                </span>
              </div>
              {streamText ? (
                <p className="whitespace-pre-line break-words text-ink-muted">{streamText}</p>
              ) : (
                <p className="text-[11px] text-ink-subtle">
                  Generating grounded explanation... you can press Stop anytime.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="mx-3.5 mb-2 rounded border border-err/25 bg-err-soft px-2.5 py-1.5 text-xs text-err" role="alert">
          {error}
        </p>
      )}

      <form onSubmit={handleAsk} className="space-y-1.5 border-t border-line p-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={question}
            maxLength={MAX_QUESTION_CHARS}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask QT about your circuit..."
            aria-label="Ask QT Tutor"
            className="sci-input min-w-0 flex-1 px-2.5 py-1.5 text-xs"
          />
          {loading ? (
            <button
              type="button"
              onClick={handleCancel}
              className="sci-btn-secondary shrink-0 whitespace-nowrap border-err/40 px-3 py-1.5 text-xs text-err hover:bg-err-soft"
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!question.trim()}
              className="sci-btn-primary shrink-0 whitespace-nowrap px-3 py-1.5 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Ask QT</span>
            </button>
          )}
        </div>
        {question.length >= 1500 && (
          <p className="text-right font-mono text-[10px] text-ink-subtle">
            {question.length} / {MAX_QUESTION_CHARS}
          </p>
        )}
      </form>
    </div>
  );
}

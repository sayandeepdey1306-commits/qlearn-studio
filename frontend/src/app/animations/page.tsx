"use client";

import { useEffect, useState } from "react";
import { PauseIcon as Pause, PlayIcon as Play, ResetIcon as RotateCcw, SkipForwardIcon as SkipForward } from "@/components/Icons";
import BlochSphere3D from "@/components/BlochSphere3D";

interface AnimationStep {
  label: string;
  description: string;
  stateText: string;
  probs: { basis: string; pct: number }[];
  blochX: number;
  blochY: number;
  blochZ: number;
  blochNote: string;
  phaseDeg?: number;
}

interface AnimationItem {
  id: string;
  title: string;
  tagline: string;
  steps: AnimationStep[];
}

const ANIMATIONS: AnimationItem[] = [
  {
    id: "what-is-qubit",
    title: "What is a Qubit?",
    tagline: "A switch versus a direction",
    steps: [
      { label: "North Pole |0⟩", description: "Like a classical bit 0, a qubit initialized in |0⟩ always measures 0.", stateText: "|ψ⟩ = 1|0⟩ + 0|1⟩", probs: [{ basis: "|0⟩", pct: 100 }, { basis: "|1⟩", pct: 0 }], blochX: 0, blochY: 0, blochZ: 1, blochNote: "Pure |0⟩ at +Z" },
      { label: "Bit Flip X", description: "Applying Pauli-X rotates the state by π around the X-axis to the south pole |1⟩.", stateText: "|ψ⟩ = 0|0⟩ + 1|1⟩", probs: [{ basis: "|0⟩", pct: 0 }, { basis: "|1⟩", pct: 100 }], blochX: 0, blochY: 0, blochZ: -1, blochNote: "Pure |1⟩ at −Z" },
      { label: "Tilted State", description: "Unlike a classical switch, a qubit can occupy any point (x, y, z) on the unit sphere.", stateText: "|ψ⟩ = cos(π/6)|0⟩ + sin(π/6)|1⟩", probs: [{ basis: "|0⟩", pct: 75 }, { basis: "|1⟩", pct: 25 }], blochX: 0.866, blochY: 0, blochZ: 0.5, blochNote: "Tilt θ = π/3" },
    ],
  },
  {
    id: "superposition",
    title: "Superposition",
    tagline: "One state becomes two",
    steps: [
      { label: "Definite |0⟩", description: "Qubit starts at the north pole (z = +1). 100% probability of measuring 0.", stateText: "|ψ⟩ = |0⟩", probs: [{ basis: "|0⟩", pct: 100 }, { basis: "|1⟩", pct: 0 }], blochX: 0, blochY: 0, blochZ: 1, blochNote: "North pole |0⟩" },
      { label: "Mid-Rotation", description: "Intuitive meridian tilt toward the equator (exact H rotates π around (X+Z)/√2).", stateText: "|ψ⟩ ≈ 0.92|0⟩ + 0.38|1⟩", probs: [{ basis: "|0⟩", pct: 85 }, { basis: "|1⟩", pct: 15 }], blochX: 0.71, blochY: 0, blochZ: 0.71, blochNote: "Interpolated path" },
      { label: "Superposed |+⟩", description: "After H, amplitudes are equal (+1/√2, +1/√2): 50% |0⟩ and 50% |1⟩.", stateText: "|ψ⟩ = (|0⟩ + |1⟩)/√2", probs: [{ basis: "|0⟩", pct: 50 }, { basis: "|1⟩", pct: 50 }], blochX: 1, blochY: 0, blochZ: 0, blochNote: "Equator |+⟩ (+X)" },
    ],
  },
  {
    id: "entanglement",
    title: "Entanglement",
    tagline: "Two qubits, one state",
    steps: [
      { label: "Initial |00⟩", description: "Both qubits are separable pure states sitting at |0⟩.", stateText: "|ψ⟩ = |00⟩", probs: [{ basis: "|00⟩", pct: 100 }, { basis: "|11⟩", pct: 0 }], blochX: 0, blochY: 0, blochZ: 1, blochNote: "q0 pure (|r| = 1.0)" },
      { label: "Apply H(0)", description: "q0 moves to |+⟩ while q1 stays |0⟩: still completely separable.", stateText: "|ψ⟩ = (|00⟩ + |10⟩)/√2", probs: [{ basis: "|00⟩", pct: 50 }, { basis: "|10⟩", pct: 50 }], blochX: 1, blochY: 0, blochZ: 0, blochNote: "q0 pure at +X (|r| = 1.0)" },
      { label: "Apply CNOT(0,1)", description: "q0 and q1 become entangled; each reduced Bloch vector collapses to the origin (|r| = 0.0).", stateText: "|Φ⁺⟩ = (|00⟩ + |11⟩)/√2", probs: [{ basis: "|00⟩", pct: 50 }, { basis: "|11⟩", pct: 50 }], blochX: 0, blochY: 0, blochZ: 0, blochNote: "q0 reduced state (|r| = 0.0)" },
    ],
  },
  {
    id: "interference",
    title: "Interference",
    tagline: "Paths that cancel",
    steps: [
      { label: "Start |0⟩", description: "Single path at |0⟩ with amplitude +1.", stateText: "|ψ⟩ = |0⟩", probs: [{ basis: "|0⟩", pct: 100 }, { basis: "|1⟩", pct: 0 }], blochX: 0, blochY: 0, blochZ: 1, blochNote: "|0⟩" },
      { label: "First H", description: "Splits into two equal positive-phase paths |0⟩ and |1⟩.", stateText: "|+⟩ = (|0⟩ + |1⟩)/√2", probs: [{ basis: "|0⟩", pct: 50 }, { basis: "|1⟩", pct: 50 }], blochX: 1, blochY: 0, blochZ: 0, blochNote: "|+⟩" },
      { label: "Second H", description: "The |1⟩ amplitudes (+1/2 and −1/2) cancel destructively while |0⟩ reinforces constructively.", stateText: "H|+⟩ = |0⟩", probs: [{ basis: "|0⟩", pct: 100 }, { basis: "|1⟩", pct: 0 }], blochX: 0, blochY: 0, blochZ: 1, blochNote: "Restored |0⟩" },
    ],
  },
  {
    id: "phase-flip",
    title: "Phase",
    tagline: "The invisible angle",
    steps: [
      { label: "Build |+⟩ (φ = 0)", description: "Equal Z-basis probabilities (50/50) with relative phase φ = 0.", stateText: "|ψ⟩ = (|0⟩ + e^(i0)|1⟩)/√2", probs: [{ basis: "|0⟩", pct: 50 }, { basis: "|1⟩", pct: 50 }], blochX: 1, blochY: 0, blochZ: 0, blochNote: "+X equator", phaseDeg: 0 },
      { label: "Apply Z (φ = π)", description: "Z-basis probabilities look identical (50/50), yet the hidden relative phase flipped by 180°.", stateText: "|ψ⟩ = (|0⟩ + e^(iπ)|1⟩)/√2", probs: [{ basis: "|0⟩", pct: 50 }, { basis: "|1⟩", pct: 50 }], blochX: -1, blochY: 0, blochZ: 0, blochNote: "−X equator", phaseDeg: 180 },
      { label: "Reveal with H → |1⟩", description: "Applying Hadamard converts the hidden phase directly into a deterministic |1⟩ outcome.", stateText: "H|−⟩ = |1⟩", probs: [{ basis: "|0⟩", pct: 0 }, { basis: "|1⟩", pct: 100 }], blochX: 0, blochY: 0, blochZ: -1, blochNote: "South pole |1⟩", phaseDeg: 180 },
    ],
  },
  {
    id: "measurement-stats",
    title: "Measurement Statistics",
    tagline: "Why we run 1000 shots",
    steps: [
      { label: "10 Shots", description: "With few shots, a 50/50 |+⟩ state easily fluctuates (e.g. 70% / 30%).", stateText: "N = 10 shots (high variance)", probs: [{ basis: "|0⟩", pct: 70 }, { basis: "|1⟩", pct: 30 }], blochX: 1, blochY: 0, blochZ: 0, blochNote: "Ideal state is still |+⟩" },
      { label: "100 Shots", description: "Standard error shrinks as 1/√N: counts cluster closer to 50/50.", stateText: "N = 100 shots (σ ≈ 5%)", probs: [{ basis: "|0⟩", pct: 54 }, { basis: "|1⟩", pct: 46 }], blochX: 1, blochY: 0, blochZ: 0, blochNote: "Ideal state is still |+⟩" },
      { label: "10,000 Shots", description: "Sample frequencies closely match the exact Born-rule probabilities |α|².", stateText: "N = 10,000 shots (σ ≈ 0.5%)", probs: [{ basis: "|0⟩", pct: 50.2 }, { basis: "|1⟩", pct: 49.8 }], blochX: 1, blochY: 0, blochZ: 0, blochNote: "Ideal state is still |+⟩" },
    ],
  },
  {
    id: "decoherence",
    title: "Decoherence",
    tagline: "Losing the quantum",
    steps: [
      { label: "Coherent |+⟩ (t = 0)", description: "No environmental loss yet: purity is 1.0 on the sphere surface.", stateText: "|r| = 1.00 (pure state)", probs: [{ basis: "|0⟩", pct: 50 }, { basis: "|1⟩", pct: 50 }], blochX: 1, blochY: 0, blochZ: 0, blochNote: "Surface (+X, purity 1.0)" },
      { label: "Partial Dephasing", description: "Under exponential T₂ decay |r(t)| = e⁻ᵗ/ᵀ², coherence halves at t = T₂ ln 2 ≈ 0.69 T₂.", stateText: "|r| = 0.50 (mixed state)", probs: [{ basis: "|0⟩", pct: 50 }, { basis: "|1⟩", pct: 50 }], blochX: 0.5, blochY: 0, blochZ: 0, blochNote: "Inside sphere (purity 0.625)" },
      { label: "Fully Dephased", description: "Relative phase information is lost; H can no longer interfere back to |0⟩.", stateText: "|r| = 0.00 (classical 50/50 coin)", probs: [{ basis: "|0⟩", pct: 50 }, { basis: "|1⟩", pct: 50 }], blochX: 0, blochY: 0, blochZ: 0, blochNote: "Origin (purity 0.5)" },
    ],
  },
  {
    id: "oracles",
    title: "Amplitude Amplification",
    tagline: "How Grover marks & boosts",
    steps: [
      { label: "Uniform Superposition", description: "Prepare inputs in |+⟩|+⟩ so all 4 candidates share equal +0.5 amplitude.", stateText: "0.5(|00⟩+|01⟩+|10⟩+|11⟩)", probs: [{ basis: "|00⟩", pct: 25 }, { basis: "|01⟩", pct: 25 }, { basis: "|10⟩", pct: 25 }, { basis: "|11⟩", pct: 25 }], blochX: 1, blochY: 0, blochZ: 0, blochNote: "Input qubits at |+⟩" },
      { label: "Oracle Marks |11⟩", description: "CZ flips the phase of |11⟩ from +0.5 to −0.5 without changing Z-basis probabilities yet.", stateText: "0.5(|00⟩+|01⟩+|10⟩−|11⟩)", probs: [{ basis: "|00⟩", pct: 25 }, { basis: "|01⟩", pct: 25 }, { basis: "|10⟩", pct: 25 }, { basis: "|11⟩", pct: 25 }], blochX: 0, blochY: 0, blochZ: 0, blochNote: "Phase-entangled oracle output" },
      { label: "Diffusion Amplifies |11⟩", description: "Inversion about the mean boosts |11⟩ from 25% directly to 100%.", stateText: "|ψ⟩ = |11⟩ (up to global phase)", probs: [{ basis: "|00⟩", pct: 0 }, { basis: "|01⟩", pct: 0 }, { basis: "|10⟩", pct: 0 }, { basis: "|11⟩", pct: 100 }], blochX: 0, blochY: 0, blochZ: -1, blochNote: "Solution |11⟩ found" },
    ],
  },
  {
    id: "teleportation",
    title: "No-Cloning & Teleportation",
    tagline: "Move a state, never copy it",
    steps: [
      { label: "State Prepared on q0", description: "Alice prepares |ψ⟩ = RY(π/3)|0⟩ (75% |0⟩, 25% |1⟩) on q0 and shares Bell pair (q1, q2).", stateText: "q0 = |ψ⟩, (q1,q2) = |Φ⁺⟩", probs: [{ basis: "q2=|0⟩", pct: 50 }, { basis: "q2=|1⟩", pct: 50 }], blochX: 0.866, blochY: 0, blochZ: 0.5, blochNote: "Alice's q0 state" },
      { label: "Alice Measures (q0, q1)", description: "Bell-basis measurement destroys the original state on q0 and yields 2 classical bits.", stateText: "2 classical bits sent to Bob", probs: [{ basis: "q2=|0⟩", pct: 50 }, { basis: "q2=|1⟩", pct: 50 }], blochX: 0, blochY: 0, blochZ: 0, blochNote: "Bob looks random until msg arrives" },
      { label: "Bob Applies X/Z Fix", description: "Using Alice's 2 classical bits, Bob recovers the exact pure state |ψ⟩ on q2.", stateText: "q2 = |ψ⟩ (P0=75%, P1=25%)", probs: [{ basis: "q2=|0⟩", pct: 75 }, { basis: "q2=|1⟩", pct: 25 }], blochX: 0.866, blochY: 0, blochZ: 0.5, blochNote: "Exact state on Bob's q2" },
    ],
  },
];

function PhaseDial({ degrees }: { degrees: number }) {
  const rad = (degrees * Math.PI) / 180;
  const x2 = 42 + Math.cos(rad) * 28;
  const y2 = 42 - Math.sin(rad) * 28;
  return (
    <div className="flex flex-col items-center rounded-md border border-line bg-canvas p-3">
      <svg width="84" height="84" viewBox="0 0 84 84" aria-label={`Phase dial at ${degrees} degrees`}>
        <circle cx="42" cy="42" r="32" fill="var(--accent-soft)" stroke="var(--line-strong)" strokeWidth="1.2" />
        <line x1="42" y1="42" x2={x2} y2={y2} stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" className="transition-all duration-300" />
        <circle cx={x2} cy={y2} r="3.5" fill="var(--accent)" className="transition-all duration-300" />
        <circle cx="42" cy="42" r="2" fill="var(--ink)" />
      </svg>
      <span className="mt-1 font-mono text-[11px] text-ink-muted">φ = {degrees}°</span>
    </div>
  );
}

export default function AnimationsPage() {
  const [activeId, setActiveId] = useState(ANIMATIONS[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const anim = ANIMATIONS.find((a) => a.id === activeId) || ANIMATIONS[0];
  const step = anim.steps[stepIdx] || anim.steps[0];
  const mag = Math.sqrt(step.blochX ** 2 + step.blochY ** 2 + step.blochZ ** 2);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => {
        if (prev + 1 >= anim.steps.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1800);
    return () => clearInterval(timer);
  }, [playing, anim.steps.length]);

  return (
    <div className="space-y-8">
      <header className="space-y-2 border-b border-line pb-6">
        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
          Interactive Explanations
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Manipulable Quantum Concepts
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          Nine step-through demonstrations connecting Bloch geometry, relative phase, and measurement probability distributions.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Left topic index */}
        <nav aria-label="Explanation topics" className="space-y-0.5 lg:border-r lg:border-line lg:pr-4">
          {ANIMATIONS.map((a, i) => {
            const active = a.id === activeId;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  setActiveId(a.id);
                  setStepIdx(0);
                  setPlaying(false);
                }}
                className={`block w-full rounded px-3 py-2 text-left transition ${
                  active ? "bg-accent-soft text-accent" : "text-ink-muted hover:bg-subtle hover:text-ink"
                }`}
              >
                <span className="font-mono text-[10px] opacity-70">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-xs font-medium">{a.title}</p>
              </button>
            );
          })}
        </nav>

        {/* Ciechanowski-inspired editorial stage */}
        <article className="space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-ink">{anim.title}</h2>
              <p className="text-sm text-ink-muted">{anim.tagline}</p>
            </div>
            <span className="font-mono text-xs text-ink-subtle">
              Step {stepIdx + 1} / {anim.steps.length}
            </span>
          </div>

          <p className="max-w-[65ch] text-[15.5px] leading-[1.7] text-ink">{step.description}</p>

          {/* Interactive figure */}
          <div className="grid items-center gap-6 rounded-md border border-line bg-surface p-6 md:grid-cols-2">
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-4">
                <BlochSphere3D
                  x={step.blochX}
                  y={step.blochY}
                  z={step.blochZ}
                  radius={mag}
                  size={210}
                  interactive
                  showReset
                  label={`Bloch sphere illustration: ${step.blochNote}`}
                />
                {step.phaseDeg !== undefined && <PhaseDial degrees={step.phaseDeg} />}
              </div>
              <p className="font-mono text-xs font-medium text-ink">{step.stateText}</p>
              <p className="font-mono text-[11px] text-ink-subtle">
                {step.blochNote} · |r| = {mag.toFixed(2)}
              </p>
            </div>

            <div className="space-y-5">
              <div className="space-y-2.5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-ink-subtle">
                  Basis probabilities
                </p>
                {step.probs.map((p) => (
                  <div key={p.basis} className="space-y-1">
                    <div className="flex justify-between font-mono text-xs text-ink">
                      <span>{p.basis}</span>
                      <span>{p.pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-sm bg-subtle">
                      <div
                        className="h-full bg-accent transition-all duration-300"
                        style={{ width: `${p.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Direct step scrubber & playback controls */}
              <div className="space-y-3 border-t border-line pt-4">
                <input
                  type="range"
                  min={0}
                  max={anim.steps.length - 1}
                  step={1}
                  value={stepIdx}
                  onChange={(e) => {
                    setPlaying(false);
                    setStepIdx(Number(e.target.value));
                  }}
                  aria-label="Explanation step scrubber"
                  className="w-full accent-[var(--accent)]"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (stepIdx >= anim.steps.length - 1) setStepIdx(0);
                      setPlaying(!playing);
                    }}
                    className="sci-btn-primary px-3.5 py-1.5 text-xs"
                  >
                    {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {playing ? "Pause" : "Play"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setStepIdx((prev) => (prev + 1) % anim.steps.length);
                    }}
                    className="sci-btn-secondary px-3 py-1.5 text-xs"
                  >
                    <SkipForward className="h-3.5 w-3.5" /> Next
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setStepIdx(0);
                    }}
                    className="sci-btn-secondary px-3 py-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </button>
                </div>
              </div>
            </div>
          </div>

          <figcaption className="flex flex-wrap gap-2 text-xs text-ink-muted">
            {anim.steps.map((s, idx) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(idx);
                }}
                className={`rounded border px-2.5 py-1 transition ${
                  idx === stepIdx
                    ? "border-accent bg-accent-soft font-medium text-accent"
                    : "border-line bg-surface hover:text-ink"
                }`}
              >
                {idx + 1}. {s.label}
              </button>
            ))}
          </figcaption>
        </article>
      </div>
    </div>
  );
}

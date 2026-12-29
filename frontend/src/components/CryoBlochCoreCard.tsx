"use client";

import { useState } from "react";
import BlochSphere3D from "@/components/BlochSphere3D";

interface C {
  re: number;
  im: number;
}

const SQRT2_INV = 1 / Math.sqrt(2);

function cMul(a: C, b: C): C {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function applySingleGate(state: [C, C], gate: "I" | "H" | "X" | "S" | "Z"): [C, C] {
  const [a, b] = state;
  switch (gate) {
    case "I":
      return [a, b];
    case "H":
      return [
        { re: (a.re + b.re) * SQRT2_INV, im: (a.im + b.im) * SQRT2_INV },
        { re: (a.re - b.re) * SQRT2_INV, im: (a.im - b.im) * SQRT2_INV },
      ];
    case "X":
      return [b, a];
    case "Z":
      return [a, { re: -b.re, im: -b.im }];
    case "S":
      return [a, cMul({ re: 0, im: 1 }, b)];
  }
}

function blochFromState([a, b]: [C, C]): { x: number; y: number; z: number; p0: number; p1: number } {
  const p0 = a.re * a.re + a.im * a.im;
  const p1 = b.re * b.re + b.im * b.im;
  const prodRe = a.re * b.re + a.im * b.im;
  const prodIm = a.re * b.im - a.im * b.re;
  return { x: 2 * prodRe, y: 2 * prodIm, z: p0 - p1, p0, p1 };
}

function formatKet([a, b]: [C, C]): string {
  const { x, y, z } = blochFromState([a, b]);
  if (z > 0.99) return "|0⟩";
  if (z < -0.99) return "|1⟩";
  if (x > 0.99) return "(|0⟩+|1⟩)/√2";
  if (x < -0.99) return "(|0⟩−|1⟩)/√2";
  if (y > 0.99) return "(|0⟩+i|1⟩)/√2";
  if (y < -0.99) return "(|0⟩−i|1⟩)/√2";
  const ar = Math.sqrt(a.re * a.re + a.im * a.im).toFixed(2);
  const br = Math.sqrt(b.re * b.re + b.im * b.im).toFixed(2);
  return `${ar}|0⟩ + ${br}|1⟩`;
}

export default function CryoBlochCoreCard() {
  const [state, setState] = useState<[C, C]>([
    { re: SQRT2_INV, im: 0 },
    { re: SQRT2_INV, im: 0 },
  ]);
  const [lastGate, setLastGate] = useState<"I" | "H" | "X" | "S" | "Z">("H");

  const b = blochFromState(state);
  const p0Pct = Math.round(b.p0 * 100);
  const p1Pct = 100 - p0Pct;

  return (
    <div className="sci-panel flex h-full min-w-0 flex-col justify-between gap-3 p-5">
      <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
        <div>
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-accent">
            Single-Qubit State
          </p>
          <h2 className="font-serif text-lg font-semibold text-ink">Interactive Bloch Sphere</h2>
        </div>
        <span className="rounded border border-highlight-line bg-highlight px-2 py-0.5 font-mono text-[11px] font-semibold text-highlight-ink">
          {formatKet(state)}
        </span>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center py-2">
        <BlochSphere3D
          x={b.x}
          y={b.y}
          z={b.z}
          purity={1}
          size={215}
          interactive
          showReset
          label="Interactive single-qubit Bloch sphere"
        />
        <p className="mt-1 text-center text-[11px] text-ink-subtle">
          Drag to rotate viewpoint. Select a gate below to apply a unitary transformation.
        </p>
      </div>

      <div className="space-y-2.5 border-t border-line pt-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="font-semibold text-accent">P(|0⟩) {p0Pct}%</span>
            <span className="font-semibold text-ink-muted">P(|1⟩) {p1Pct}%</span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full bg-accent transition-all duration-200" style={{ width: `${p0Pct}%` }} />
            <div className="h-full bg-highlight-line transition-all duration-200" style={{ width: `${p1Pct}%` }} />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["I", "H", "X", "S", "Z"] as const).map((g) => {
            const active = lastGate === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setLastGate(g);
                  if (g === "I") {
                    setState([
                      { re: 1, im: 0 },
                      { re: 0, im: 0 },
                    ]);
                  } else {
                    setState((prev) => applySingleGate(prev, g));
                  }
                }}
                aria-label={g === "I" ? "Reset state to |0⟩" : `Apply ${g} gate`}
                title={g === "I" ? "Reset state to |0⟩" : `Apply ${g} gate`}
                className={`rounded border px-3 py-1 font-mono text-xs font-semibold transition ${
                  active
                    ? "border-accent bg-accent text-accent-fg"
                    : "border-line-strong bg-subtle text-ink hover:border-accent hover:text-accent"
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

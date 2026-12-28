"use client";

import { useEffect, useRef, useState } from "react";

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
  // 2 * a* * b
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
  // Start at |+⟩ = (|0⟩ + |1⟩)/√2 so the card always mounts populated and vibrant
  const [state, setState] = useState<[C, C]>([
    { re: SQRT2_INV, im: 0 },
    { re: SQRT2_INV, im: 0 },
  ]);
  const [lastGate, setLastGate] = useState<"I" | "H" | "X" | "S" | "Z">("H");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetVecRef = useRef({ x: 1, y: 0, z: 0 });
  const currVecRef = useRef({ x: 1, y: 0, z: 0 });
  const orbitRef = useRef({ yaw: 0.58, pitch: 0.34, targetYaw: 0.58, targetPitch: 0.34 });

  const b = blochFromState(state);
  const p0Pct = Math.round(b.p0 * 100);
  const p1Pct = 100 - p0Pct;
  targetVecRef.current = { x: b.x, y: b.y, z: b.z };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const size = 250;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.33;

    const dots = Array.from({ length: 56 }, (_, i) => ({
      angle: (i / 56) * Math.PI * 2,
      rad: r * (1.06 + (i % 5) * 0.08),
      yOff: (((i * 29) % 100) / 100 - 0.5) * r * 1.4,
      speed: 0.004 + (i % 4) * 0.0018,
      color: i % 3 === 0 ? "#10b981" : i % 3 === 1 ? "#22d3ee" : "#a78bfa",
    }));

    let rafId = 0;
    let phase = 0;

    const project = (vx: number, vy: number, vz: number, yaw: number, pitch: number): [number, number] => {
      const cyw = Math.cos(yaw);
      const syw = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const x1 = vy * cyw - vx * syw;
      const y1 = vx * cyw + vy * syw;
      return [cx + x1 * r, cy - (vz * cp - y1 * sp) * r];
    };

    const draw = () => {
      const light = document.documentElement.classList.contains("light");
      phase += prefersReduced ? 0 : 0.015;

      // Smooth vector & camera damping
      const cv = currVecRef.current;
      const tv = targetVecRef.current;
      cv.x += (tv.x - cv.x) * 0.16;
      cv.y += (tv.y - cv.y) * 0.16;
      cv.z += (tv.z - cv.z) * 0.16;

      const orb = orbitRef.current;
      orb.yaw += (orb.targetYaw - orb.yaw) * 0.12;
      orb.pitch += (orb.targetPitch - orb.pitch) * 0.12;
      const yaw = orb.yaw + (prefersReduced ? 0 : phase * 0.12);
      const pitch = orb.pitch;

      ctx.clearRect(0, 0, size, size);

      // Ambient glow under sphere
      const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.45);
      halo.addColorStop(0, light ? "rgba(6,182,212,0.12)" : "rgba(6,182,212,0.16)");
      halo.addColorStop(0.55, light ? "rgba(124,58,237,0.06)" : "rgba(124,58,237,0.1)");
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);

      // Outer orbit halo particles
      for (const d of dots) {
        const ang = d.angle + phase * d.speed * 14;
        const px = cx + Math.cos(ang) * d.rad;
        const py = cy + Math.sin(ang) * (d.rad * 0.34) + d.yOff * 0.55;
        ctx.beginPath();
        ctx.arc(px, py, 1.05, 0, Math.PI * 2);
        ctx.globalAlpha = light ? 0.3 : 0.45;
        ctx.fillStyle = d.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Wireframe sphere latitudes & longitudes
      ctx.strokeStyle = light ? "rgba(2,132,199,0.18)" : "rgba(56,189,248,0.2)";
      ctx.lineWidth = 0.85;
      for (const lat of [-0.6, -0.3, 0, 0.3, 0.6]) {
        const rad = Math.sqrt(1 - lat * lat);
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * Math.PI * 2;
          const [px, py] = project(Math.cos(a) * rad, Math.sin(a) * rad, lat, yaw, pitch);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      for (let m = 0; m < 6; m++) {
        const phi = (m / 6) * Math.PI;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const th = (i / 40) * Math.PI * 2;
          const [px, py] = project(
            Math.sin(th) * Math.cos(phi),
            Math.sin(th) * Math.sin(phi),
            Math.cos(th),
            yaw,
            pitch
          );
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Highlighted equator ring
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const [px, py] = project(Math.cos(a), Math.sin(a), 0, yaw, pitch);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = light ? "rgba(2,132,199,0.65)" : "rgba(6,182,212,0.75)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Tilted violet phase ring
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const [px, py] = project(Math.cos(a) * 1.18, Math.sin(a) * 0.45, Math.sin(a) * 0.85, yaw, pitch);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = light ? "rgba(109,40,217,0.45)" : "rgba(167,139,250,0.85)";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Statevector arrow
      const [tipX, tipY] = project(cv.x, cv.y, cv.z, yaw, pitch);
      ctx.save();
      ctx.strokeStyle = light ? "#059669" : "#10b981";
      ctx.shadowColor = "#10b981";
      ctx.shadowBlur = light ? 0 : 12;
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tipX, tipY, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = light ? "#059669" : "#34d399";
      ctx.fill();
      ctx.restore();

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    const observer = new MutationObserver(() => {
      if (prefersReduced) draw();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    orbitRef.current.targetYaw = 0.58 + nx * 1.4;
    orbitRef.current.targetPitch = 0.34 - ny * 0.9;
  };

  return (
    <div className="sci-panel flex h-full min-w-0 flex-col justify-between gap-3 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-wider text-ink-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_#06b6d4]" />
          <span>3D Cryo Bloch Core</span>
        </div>
        <span className="rounded-md border border-line-strong bg-subtle px-2 py-0.5 font-mono text-[10.5px] font-medium text-ok">
          {formatKet(state)}
        </span>
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center rounded-lg border border-line bg-canvas py-2">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => {
            orbitRef.current.targetYaw = 0.58;
            orbitRef.current.targetPitch = 0.34;
          }}
          className="h-[220px] w-[220px] cursor-grab sm:h-[240px] sm:w-[240px]"
          aria-label="Interactive 3D Bloch sphere core"
        />
        <p className="px-3 pb-1 text-center font-mono text-[10px] text-ink-subtle">
          Move cursor to orbit · Click gate to rotate state
        </p>
      </div>

      {/* Split probability bar + gate controls */}
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="text-accent">P(|0⟩) {p0Pct}%</span>
            <span className="text-ok">P(|1⟩) {p1Pct}%</span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-subtle">
            <div className="h-full bg-accent transition-all duration-300" style={{ width: `${p0Pct}%` }} />
            <div className="h-full bg-ok transition-all duration-300" style={{ width: `${p1Pct}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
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
                className={`rounded-md border py-1.5 font-mono text-xs font-semibold transition ${
                  active
                    ? "border-accent bg-accent-soft text-accent shadow-[0_0_10px_rgba(6,182,212,0.18)]"
                    : "border-line bg-subtle text-ink-muted hover:border-line-strong hover:text-ink"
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

"use client";

import { useId, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

interface BlochSphere3DProps {
  x: number;
  y: number;
  z: number;
  radius?: number;
  purity?: number;
  entangled?: boolean;
  label?: string;
  size?: number;
  interactive?: boolean;
  showReset?: boolean;
}

const DEFAULT_YAW = 0.62;
const DEFAULT_PITCH = 0.34;

export default function BlochSphere3D({
  x,
  y,
  z,
  radius,
  purity,
  entangled,
  label,
  size = 200,
  interactive = true,
  showReset = false,
}: BlochSphere3DProps) {
  const gradientId = useId();
  const [yaw, setYaw] = useState(DEFAULT_YAW);
  const [pitch, setPitch] = useState(DEFAULT_PITCH);
  const dragRef = useRef<{ active: boolean; lx: number; ly: number }>({ active: false, lx: 0, ly: 0 });

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.36;

  // Right-handed SO(3) projection: x=front, y=right, z=up
  const project = (bx: number, by: number, bz: number): [number, number, number] => {
    const cyaw = Math.cos(yaw);
    const syaw = Math.sin(yaw);
    const cpitch = Math.cos(pitch);
    const spitch = Math.sin(pitch);

    const x1 = by * cyaw - bx * syaw;
    const y1 = bx * cyaw + by * syaw;
    const z1 = bz;

    const sx = x1;
    const sy = -(z1 * cpitch - y1 * spitch);
    const depth = z1 * spitch + y1 * cpitch;
    return [cx + sx * r, cy + sy * r, depth];
  };

  const buildRing = (fn: (t: number) => [number, number, number], steps = 40) => {
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const [px, py] = project(...fn(t));
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const equator = buildRing((t) => [Math.cos(t), Math.sin(t), 0]);
  const meridianXZ = buildRing((t) => [Math.cos(t), 0, Math.sin(t)]);
  const meridianYZ = buildRing((t) => [0, Math.cos(t), Math.sin(t)]);

  const [tipX, tipY] = project(x, y, z);
  const [xpX, xpY] = project(1.18, 0, 0);
  const [ypX, ypY] = project(0, 1.18, 0);
  const [zpX, zpY] = project(0, 0, 1.18);
  const [zmX, zmY] = project(0, 0, -1.2);
  const [axX1, axY1] = project(-1, 0, 0);
  const [axX2, axY2] = project(1, 0, 0);
  const [ayX1, ayY1] = project(0, -1, 0);
  const [ayX2, ayY2] = project(0, 1, 0);
  const [azX1, azY1] = project(0, 0, -1);
  const [azX2, azY2] = project(0, 0, 1);

  const computedR = radius !== undefined ? radius : Math.sqrt(x * x + y * y + z * z);
  const isCollapsed = Boolean(entangled && computedR < 0.05);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    dragRef.current = { active: true, lx: e.clientX, ly: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive || !dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lx;
    const dy = e.clientY - dragRef.current.ly;
    dragRef.current.lx = e.clientX;
    dragRef.current.ly = e.clientY;
    setYaw((prev) => prev - dx * 0.012);
    setPitch((prev) => Math.max(-1.25, Math.min(1.25, prev + dy * 0.012)));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex w-full items-center justify-center">
        {showReset && (
          <button
            type="button"
            onClick={() => {
              setYaw(DEFAULT_YAW);
              setPitch(DEFAULT_PITCH);
            }}
            title="Reset viewpoint"
            aria-label="Reset Bloch sphere viewpoint"
            className="absolute right-0 top-0 rounded border border-line bg-surface p-1 text-ink-subtle hover:bg-subtle hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={interactive ? "cursor-grab touch-none select-none active:cursor-grabbing" : "select-none"}
          aria-label={label || "Interactive 3D Bloch sphere"}
        >
          <defs>
            <radialGradient id={gradientId} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="var(--bloch-fill-a)" />
              <stop offset="100%" stopColor="var(--bloch-fill-b)" />
            </radialGradient>
          </defs>
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill={`url(#${gradientId})`}
            stroke="var(--bloch-stroke)"
            strokeWidth="1"
          />
          <polyline points={meridianXZ} fill="none" stroke="var(--bloch-meridian)" strokeWidth="0.9" />
          <polyline points={meridianYZ} fill="none" stroke="var(--bloch-meridian)" strokeWidth="0.9" />
          <polyline
            points={equator}
            fill="none"
            stroke="var(--bloch-equator)"
            strokeWidth="1.05"
            strokeDasharray="3 2"
          />

          {/* Orthogonal axes */}
          <line x1={axX1} y1={axY1} x2={axX2} y2={axY2} stroke="var(--bloch-stroke)" strokeWidth="0.9" />
          <line x1={ayX1} y1={ayY1} x2={ayX2} y2={ayY2} stroke="var(--bloch-stroke)" strokeWidth="0.9" />
          <line x1={azX1} y1={azY1} x2={azX2} y2={azY2} stroke="var(--bloch-stroke)" strokeWidth="0.9" />

          {/* Axis labels */}
          <text
            x={zpX}
            y={zpY}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--ink)"
            fontSize={size < 160 ? 9 : 11}
            fontFamily="var(--font-plex-mono), monospace"
          >
            |0⟩
          </text>
          <text
            x={zmX}
            y={zmY}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--ink-muted)"
            fontSize={size < 160 ? 9 : 11}
            fontFamily="var(--font-plex-mono), monospace"
          >
            |1⟩
          </text>
          <text
            x={xpX}
            y={xpY}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--ink-muted)"
            fontSize={size < 160 ? 8 : 10}
            fontFamily="var(--font-plex-mono), monospace"
          >
            X
          </text>
          <text
            x={ypX}
            y={ypY}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--ink-muted)"
            fontSize={size < 160 ? 8 : 10}
            fontFamily="var(--font-plex-mono), monospace"
          >
            Y
          </text>

          {/* Reduced Bloch vector */}
          {computedR > 0.03 ? (
            <>
              <line
                x1={cx}
                y1={cy}
                x2={tipX}
                y2={tipY}
                stroke="var(--bloch-vec)"
                strokeWidth={size < 160 ? 2.4 : 2.8}
                strokeLinecap="round"
                style={{ filter: "drop-shadow(0 0 6px rgba(52, 211, 153, 0.5))" }}
              />
              <circle
                cx={tipX}
                cy={tipY}
                r={size < 160 ? 3.8 : 4.8}
                fill="var(--bloch-vec)"
                style={{ filter: "drop-shadow(0 0 6px rgba(52, 211, 153, 0.65))" }}
              />
            </>
          ) : (
            <circle cx={cx} cy={cy} r={size < 160 ? 4.5 : 5.5} fill="var(--warn)" />
          )}
        </svg>
      </div>
      {isCollapsed && (
        <p className="mt-1.5 rounded border border-warn/25 bg-warn-soft px-2 py-1 text-center text-[10px] leading-snug text-warn">
          Maximally entangled — reduced vector at origin (|r| = {computedR.toFixed(2)}).
        </p>
      )}
      {purity !== undefined && (
        <p className="mt-1 font-mono text-[10px] text-ink-subtle">
          ({(Math.abs(x) < 0.005 ? 0 : x).toFixed(2)}, {(Math.abs(y) < 0.005 ? 0 : y).toFixed(2)},{" "}
          {(Math.abs(z) < 0.005 ? 0 : z).toFixed(2)}) · |r|={computedR.toFixed(2)} · P={purity.toFixed(2)}
        </p>
      )}
    </div>
  );
}

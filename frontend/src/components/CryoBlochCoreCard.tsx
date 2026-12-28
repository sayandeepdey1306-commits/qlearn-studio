"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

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
  const mountRef = useRef<HTMLDivElement | null>(null);
  const targetVecRef = useRef(new THREE.Vector3(1, 0, 0));
  const orbitRef = useRef({ tx: 0, ty: 0 });
  const redrawRef = useRef<(() => void) | null>(null);

  const b = blochFromState(state);
  const p0Pct = Math.round(b.p0 * 100);
  const p1Pct = 100 - p0Pct;
  // Map Bloch (x=front, y=right, z=up) to Three.js (x=right, y=up, z=front)
  targetVecRef.current.set(b.y, b.z, b.x).normalize();

  useEffect(() => {
    redrawRef.current?.();
  }, [state]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const width = Math.max(240, container.clientWidth || 320);
    const height = 250;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = "block h-[250px] w-full cursor-grab active:cursor-grabbing";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.25, 4.35);

    const root = new THREE.Group();
    scene.add(root);

    // Dense sky-blue wireframe Bloch sphere
    const sphereGeo = new THREE.SphereGeometry(1.06, 22, 16);
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    root.add(sphere);

    // Inner subtle translucent fill
    const coreGeo = new THREE.SphereGeometry(1.03, 28, 20);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x0c4a6e,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    root.add(new THREE.Mesh(coreGeo, coreMat));

    // Bright cyan equator ring
    const eqGeo = new THREE.TorusGeometry(1.07, 0.014, 12, 80);
    const eqMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    const eqRing = new THREE.Mesh(eqGeo, eqMat);
    eqRing.rotation.x = Math.PI / 2;
    root.add(eqRing);

    // Tilted purple/magenta orbital ring
    const purpleGeo = new THREE.TorusGeometry(1.36, 0.022, 12, 90);
    const purpleMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.9,
    });
    const purpleRing = new THREE.Mesh(purpleGeo, purpleMat);
    purpleRing.rotation.set(Math.PI * 0.36, -0.22, Math.PI * 0.18);
    root.add(purpleRing);

    // Bright emerald outer halo ring
    const greenGeo = new THREE.TorusGeometry(1.42, 0.012, 10, 96);
    const greenMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.72,
    });
    const greenRing = new THREE.Mesh(greenGeo, greenMat);
    greenRing.rotation.set(0.18, 0.42, 0);
    root.add(greenRing);

    // Orthogonal thin axis lines
    const axisMat = new THREE.LineBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.38,
    });
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1.2, 0, 0),
      new THREE.Vector3(1.2, 0, 0),
      new THREE.Vector3(0, -1.2, 0),
      new THREE.Vector3(0, 1.2, 0),
      new THREE.Vector3(0, 0, -1.2),
      new THREE.Vector3(0, 0, 1.2),
    ]);
    root.add(new THREE.LineSegments(axisGeo, axisMat));

    // Statevector arrow (emerald shaft + cone)
    const vecGroup = new THREE.Group();
    const shaftGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.9, 12);
    shaftGeo.translate(0, 0.45, 0);
    const tipGeo = new THREE.ConeGeometry(0.068, 0.18, 16);
    tipGeo.translate(0, 0.96, 0);
    const vecMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    vecGroup.add(new THREE.Mesh(shaftGeo, vecMat));
    vecGroup.add(new THREE.Mesh(tipGeo, vecMat));
    root.add(vecGroup);

    // Floating micro-particle cloud around the sphere
    const pCount = 120;
    const pPos = new Float32Array(pCount * 3);
    const pColors = new Float32Array(pCount * 3);
    const cList = [
      new THREE.Color("#38bdf8"),
      new THREE.Color("#34d399"),
      new THREE.Color("#a855f7"),
    ];
    for (let i = 0; i < pCount; i++) {
      const a = Math.sin(i * 19.7) * 43758.5;
      const r1 = a - Math.floor(a);
      const b2 = Math.sin(i * 47.3 + 2.1) * 19453.2;
      const r2 = b2 - Math.floor(b2);
      const c3 = Math.sin(i * 81.9 + 5.7) * 28419.4;
      const r3 = c3 - Math.floor(c3);
      const rad = 1.25 + r1 * 0.72;
      const theta = r2 * Math.PI * 2;
      const phi = Math.acos(2 * r3 - 1);
      pPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      pPos[i * 3 + 1] = rad * Math.cos(phi) * 0.85;
      pPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
      const col = cList[i % 3];
      pColors[i * 3] = col.r;
      pColors[i * 3 + 1] = col.g;
      pColors[i * 3 + 2] = col.b;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(pColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.048,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
    });
    const points = new THREE.Points(pGeo, pMat);
    root.add(points);

    const applyTheme = () => {
      const light = document.documentElement.classList.contains("light");
      sphereMat.color.setHex(light ? 0x0284c7 : 0x38bdf8);
      sphereMat.opacity = light ? 0.24 : 0.28;
      coreMat.opacity = light ? 0.06 : 0.14;
      eqMat.color.setHex(light ? 0x0284c7 : 0x38bdf8);
      purpleMat.color.setHex(light ? 0x7c3aed : 0xa855f7);
      greenMat.color.setHex(light ? 0x059669 : 0x34d399);
      vecMat.color.setHex(light ? 0x059669 : 0x34d399);
      pMat.opacity = light ? 0.55 : 0.78;
    };
    applyTheme();

    const currentVec = targetVecRef.current.clone();
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion();
    let rafId = 0;
    const clock = new THREE.Clock();

    const drawFrame = (t: number) => {
      currentVec.lerp(targetVecRef.current, prefersReduced ? 1 : 0.14);
      if (currentVec.lengthSq() > 0.0001) {
        quat.setFromUnitVectors(up, currentVec.clone().normalize());
        vecGroup.quaternion.copy(quat);
      }

      root.rotation.y += ((0.45 + orbitRef.current.tx * 0.9 + (prefersReduced ? 0 : t * 0.18)) - root.rotation.y) * 0.1;
      root.rotation.x += ((0.22 + orbitRef.current.ty * 0.55) - root.rotation.x) * 0.1;

      purpleRing.rotation.z = Math.PI * 0.18 + (prefersReduced ? 0 : t * 0.26);
      greenRing.rotation.y = 0.42 - (prefersReduced ? 0 : t * 0.14);
      points.rotation.y = prefersReduced ? 0 : -t * 0.09;

      renderer.render(scene, camera);
    };

    redrawRef.current = () => {
      if (prefersReduced) drawFrame(0);
    };

    const animate = () => {
      drawFrame(clock.getElapsedTime());
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const onResize = () => {
      const w = Math.max(240, container.clientWidth || 320);
      renderer.setSize(w, height);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      if (prefersReduced) drawFrame(0);
    };
    window.addEventListener("resize", onResize);

    const observer = new MutationObserver(() => {
      applyTheme();
      if (prefersReduced) drawFrame(0);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    animate();

    return () => {
      redrawRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      observer.disconnect();
      sphereGeo.dispose();
      sphereMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      eqGeo.dispose();
      eqMat.dispose();
      purpleGeo.dispose();
      purpleMat.dispose();
      greenGeo.dispose();
      greenMat.dispose();
      axisGeo.dispose();
      axisMat.dispose();
      shaftGeo.dispose();
      tipGeo.dispose();
      vecMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    orbitRef.current.tx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    orbitRef.current.ty = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 1.4;
    redrawRef.current?.();
  };

  return (
    <div className="cryo-glass flex h-full min-w-0 flex-col justify-between gap-2.5 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-wider text-ink-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
          <span>3D Cryo Bloch Core</span>
        </div>
        <span className="rounded border border-gold/30 bg-gold-soft px-2 py-0.5 font-mono text-[11px] font-medium text-gold">
          {formatKet(state)}
        </span>
      </div>

      {/* Directly on cryo-glass (no inner bordered box, matching reference) */}
      <div
        ref={mountRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          orbitRef.current.tx = 0;
          orbitRef.current.ty = 0;
        }}
        className="relative flex min-h-[250px] flex-1 items-center justify-center"
        aria-label="Interactive 3D Bloch sphere core"
      >
        <p className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center font-mono text-[10px] leading-snug text-ink-subtle">
          Move cursor to orbit · Click gate to rotate state
        </p>
      </div>

      {/* Split probability bar + compact inline gate chips */}
      <div className="space-y-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="text-accent">P(|0⟩) {p0Pct}%</span>
            <span className="text-gold">P(|1⟩) {p1Pct}%</span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-canvas/80">
            <div className="h-full bg-accent transition-all duration-300" style={{ width: `${p0Pct}%` }} />
            <div className="h-full bg-gold transition-all duration-300" style={{ width: `${p1Pct}%` }} />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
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
                className={`rounded border px-2 py-1 font-mono text-[11px] font-medium transition ${
                  active
                    ? "border-accent bg-accent-soft text-accent"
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

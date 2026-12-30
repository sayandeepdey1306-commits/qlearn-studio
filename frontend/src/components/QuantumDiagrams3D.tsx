"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

function useInView(ref: React.RefObject<HTMLDivElement | null>) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "120px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return visible;
}

function createSafeRenderer(canvas: HTMLCanvasElement, w: number, h: number): THREE.WebGLRenderer | null {
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    return renderer;
  } catch {
    return null;
  }
}

function PhaseInterferenceCanvas({ phaseDeg }: { phaseDeg: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef(phaseDeg);
  phaseRef.current = phaseDeg;
  const visible = useInView(wrapRef);
  const [webglOk, setWebglOk] = useState(true);

  useEffect(() => {
    if (!visible || !canvasRef.current || !wrapRef.current) return;
    const canvas = canvasRef.current;
    const w = wrapRef.current.clientWidth || 300;
    const h = 148;
    const renderer = createSafeRenderer(canvas, w, h);
    if (!renderer) {
      setWebglOk(false);
      return;
    }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 1.35, 5.2);
    camera.lookAt(0, 0, 0);

    const grid = new THREE.GridHelper(6.5, 12, 0x38bdf8, 0x1e293b);
    grid.position.y = -0.95;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.25;
    scene.add(grid);

    const SEG = 64;
    const makeWave = (color: number, z: number, opacity: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
      const line = new THREE.Line(geo, mat);
      line.position.z = z;
      scene.add(line);
      return { geo, mat };
    };

    const waveA = makeWave(0x38bdf8, -0.55, 0.85);
    const waveB = makeWave(0xa855f7, 0.0, 0.85);
    const waveSum = makeWave(0x34d399, 0.55, 1.0);

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let t = 0;

    const renderFrame = () => {
      const phi = (phaseRef.current * Math.PI) / 180;
      const pA = waveA.geo.attributes.position as THREE.BufferAttribute;
      const pB = waveB.geo.attributes.position as THREE.BufferAttribute;
      const pS = waveSum.geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG;
        const x = (u - 0.5) * 6.0;
        const ya = Math.sin(u * Math.PI * 4 - t) * 0.45;
        const yb = Math.sin(u * Math.PI * 4 - t + phi) * 0.45;
        const ys = (ya + yb) * 0.82;
        pA.setXYZ(i, x, ya, 0);
        pB.setXYZ(i, x, yb, 0);
        pS.setXYZ(i, x, ys, 0);
      }
      pA.needsUpdate = true;
      pB.needsUpdate = true;
      pS.needsUpdate = true;
      renderer.render(scene, camera);
    };

    const onResize = () => {
      if (!wrapRef.current) return;
      const nw = wrapRef.current.clientWidth || 300;
      camera.aspect = nw / h;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, h, false);
      renderFrame();
    };
    window.addEventListener("resize", onResize);

    if (reduced) {
      renderFrame();
    } else {
      const loop = () => {
        t += 0.035;
        renderFrame();
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      waveA.geo.dispose(); waveA.mat.dispose();
      waveB.geo.dispose(); waveB.mat.dispose();
      waveSum.geo.dispose(); waveSum.mat.dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      renderer.dispose();
    };
  }, [visible]);

  return (
    <div ref={wrapRef} className="relative h-[148px] w-full overflow-hidden rounded-lg border border-line bg-code/70">
      {webglOk ? (
        <canvas ref={canvasRef} className="block h-full w-full" aria-label="3D phase interference waves" />
      ) : (
        <div className="flex h-full items-center justify-center font-mono text-[11px] text-ink-subtle">
          φ = {phaseDeg}° · P(+) = {(Math.cos((phaseDeg * Math.PI) / 360) ** 2 * 100).toFixed(0)}%
        </div>
      )}
    </div>
  );
}

const GROVER_STEPS = [
  { label: "1. Init |s⟩", amps: [0.5, 0.5, 0.5, 0.5], note: "Equal superposition (25% each)" },
  { label: "2. Oracle", amps: [0.5, 0.5, -0.5, 0.5], note: "Phase-flips target |10⟩* amplitude" },
  { label: "3. Diffusion", amps: [0.0, 0.0, 1.0, 0.0], note: "Amplifies |10⟩* to 100% probability" },
];

function GroverBarsCanvas({ step }: { step: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepRef = useRef(step);
  stepRef.current = step;
  const visible = useInView(wrapRef);
  const [webglOk, setWebglOk] = useState(true);

  useEffect(() => {
    if (!visible || !canvasRef.current || !wrapRef.current) return;
    const canvas = canvasRef.current;
    const w = wrapRef.current.clientWidth || 300;
    const h = 148;
    const renderer = createSafeRenderer(canvas, w, h);
    if (!renderer) {
      setWebglOk(false);
      return;
    }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    camera.position.set(0.3, 2.0, 4.9);
    camera.lookAt(0, 0.15, 0);

    const floorGeo = new THREE.PlaneGeometry(5.6, 2.6);
    const floorMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.08, side: THREE.DoubleSide });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const bars: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; cur: number }[] = [];
    const barGeo = new THREE.BoxGeometry(0.68, 1, 0.68);
    [-1.65, -0.55, 0.55, 1.65].forEach((x, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: idx === 2 ? 0x34d399 : 0x38bdf8,
        transparent: true,
        opacity: idx === 2 ? 0.92 : 0.68,
      });
      const mesh = new THREE.Mesh(barGeo, mat);
      mesh.position.set(x, 0.25, 0);
      scene.add(mesh);
      bars.push({ mesh, mat, cur: 0.5 });
    });

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let angle = 0;

    const tick = () => {
      const target = GROVER_STEPS[stepRef.current].amps;
      bars.forEach((b, i) => {
        b.cur = reduced ? target[i] : b.cur + (target[i] - b.cur) * 0.12;
        const hAbs = Math.max(Math.abs(b.cur) * 1.45, 0.04);
        b.mesh.scale.y = hAbs;
        b.mesh.position.y = (b.cur >= 0 ? 1 : -1) * (hAbs / 2);
        if (i === 2) {
          b.mat.color.setHex(b.cur < 0 ? 0xfb7185 : stepRef.current === 2 ? 0x34d399 : 0xa855f7);
        } else {
          b.mat.color.setHex(0x38bdf8);
        }
      });
      if (!reduced) {
        angle += 0.008;
        camera.position.x = Math.sin(angle) * 0.6;
        camera.lookAt(0, 0.15, 0);
      }
      renderer.render(scene, camera);
      if (!reduced) raf = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      if (!wrapRef.current) return;
      const nw = wrapRef.current.clientWidth || 300;
      camera.aspect = nw / h;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, h, false);
      renderer.render(scene, camera);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      barGeo.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      bars.forEach((b) => b.mat.dispose());
      renderer.dispose();
    };
  }, [visible]);

  return (
    <div ref={wrapRef} className="relative h-[148px] w-full overflow-hidden rounded-lg border border-line bg-code/70">
      {webglOk ? (
        <canvas ref={canvasRef} className="block h-full w-full" aria-label="3D Grover amplitude amplification bars" />
      ) : (
        <div className="flex h-full items-center justify-center font-mono text-[11px] text-ink-subtle">
          {GROVER_STEPS[step].label}: {GROVER_STEPS[step].note}
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex justify-around px-4 font-mono text-[10px] text-ink-subtle">
        <span>|00⟩</span>
        <span>|01⟩</span>
        <span className="text-ok">|10⟩*</span>
        <span>|11⟩</span>
      </div>
    </div>
  );
}

function TeleportationNodesCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const visible = useInView(wrapRef);
  const [webglOk, setWebglOk] = useState(true);

  useEffect(() => {
    if (!visible || !canvasRef.current || !wrapRef.current) return;
    const canvas = canvasRef.current;
    const w = wrapRef.current.clientWidth || 300;
    const h = 148;
    const renderer = createSafeRenderer(canvas, w, h);
    if (!renderer) {
      setWebglOk(false);
      return;
    }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 0.7, 5.1);
    camera.lookAt(0, 0, 0);

    const sphereGeo = new THREE.SphereGeometry(0.32, 20, 16);
    const ringGeo = new THREE.TorusGeometry(0.52, 0.025, 10, 48);
    const nodes = [
      { x: -1.85, color: 0x38bdf8 },
      { x: 0, color: 0xa855f7 },
      { x: 1.85, color: 0x34d399 },
    ];
    const disposables: { dispose: () => void }[] = [sphereGeo, ringGeo];
    const rings: THREE.Mesh[] = [];

    nodes.forEach((n) => {
      const m = new THREE.MeshBasicMaterial({ color: n.color, transparent: true, opacity: 0.9 });
      const rm = new THREE.MeshBasicMaterial({ color: n.color, transparent: true, opacity: 0.45 });
      disposables.push(m, rm);
      const s = new THREE.Mesh(sphereGeo, m);
      s.position.set(n.x, 0, 0);
      const r = new THREE.Mesh(ringGeo, rm);
      r.position.set(n.x, 0, 0);
      scene.add(s, r);
      rings.push(r);
    });

    const bellCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.92, 0.85, 0.25),
      new THREE.Vector3(1.85, 0, 0),
    ]);
    const bellGeo = new THREE.TubeGeometry(bellCurve, 32, 0.025, 8, false);
    const bellMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.7 });
    scene.add(new THREE.Mesh(bellGeo, bellMat));
    disposables.push(bellGeo, bellMat);

    const classCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.85, 0, 0),
      new THREE.Vector3(0, -0.82, 0.25),
      new THREE.Vector3(1.85, 0, 0),
    ]);
    const classGeo = new THREE.TubeGeometry(classCurve, 32, 0.02, 8, false);
    const classMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 });
    scene.add(new THREE.Mesh(classGeo, classMat));
    disposables.push(classGeo, classMat);

    const pktGeo = new THREE.SphereGeometry(0.11, 12, 10);
    const pktMat1 = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const pktMat2 = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const pktBell = new THREE.Mesh(pktGeo, pktMat1);
    const pktClass = new THREE.Mesh(pktGeo, pktMat2);
    scene.add(pktBell, pktClass);
    disposables.push(pktGeo, pktMat1, pktMat2);

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let t = 0;

    const tick = () => {
      rings.forEach((r, idx) => {
        r.rotation.x = t * 0.9 + idx;
        r.rotation.y = t * 1.1 - idx * 0.7;
      });
      const u = (t * 0.35) % 1;
      pktBell.position.copy(bellCurve.getPoint(u));
      pktClass.position.copy(classCurve.getPoint((u + 0.4) % 1));
      renderer.render(scene, camera);
      if (!reduced) {
        t += 0.02;
        raf = requestAnimationFrame(tick);
      }
    };
    tick();

    const onResize = () => {
      if (!wrapRef.current) return;
      const nw = wrapRef.current.clientWidth || 300;
      camera.aspect = nw / h;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, h, false);
      renderer.render(scene, camera);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [visible]);

  return (
    <div ref={wrapRef} className="relative h-[148px] w-full overflow-hidden rounded-lg border border-line bg-code/70">
      {webglOk ? (
        <canvas ref={canvasRef} className="block h-full w-full" aria-label="3D quantum teleportation entangled nodes" />
      ) : (
        <div className="flex h-full items-center justify-center font-mono text-[11px] text-ink-subtle">
          q0 |ψ⟩ Alice → Bell(q1, q2) → |ψ⟩ Bob
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex justify-between px-3 font-mono text-[10px] text-ink-subtle">
        <span className="text-accent">q0 |ψ⟩ Alice</span>
        <span className="text-[#c084fc]">Bell Pair q1</span>
        <span className="text-ok">q2 → |ψ⟩ Bob</span>
      </div>
    </div>
  );
}

export default function QuantumDiagrams3D() {
  const [phaseDeg, setPhaseDeg] = useState(45);
  const [groverStep, setGroverStep] = useState(0);

  const p0 = Math.round(Math.cos((phaseDeg * Math.PI) / 360) ** 2 * 100);
  const p1 = 100 - p0;
  const regime = p0 >= 65 ? "Constructive" : p1 >= 65 ? "Destructive" : "Balanced";

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">3D Interactive Quantum Diagrams</h2>
        <span className="font-mono text-[11px] text-ink-subtle">Three.js WebGL · Live Math</span>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="cryo-glass flex flex-col justify-between gap-3 p-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-wider text-accent">Interference</p>
            <h3 className="text-sm font-semibold text-ink">Phase Interference</h3>
          </div>
          <PhaseInterferenceCanvas phaseDeg={phaseDeg} />
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <label htmlFor="phase-phi-slider" className="text-ink-muted">Adjust relative phase φ</label>
              <span className="text-accent">{phaseDeg}°</span>
            </div>
            <input
              id="phase-phi-slider"
              type="range"
              min={0}
              max={360}
              value={phaseDeg}
              onChange={(e) => setPhaseDeg(Number(e.target.value))}
              className="w-full accent-accent"
            />
            <p className="font-mono text-[11px] text-ok">
              {regime} ({p0}% / {p1}%)
            </p>
          </div>
        </div>

        <div className="cryo-glass flex flex-col justify-between gap-3 p-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#c084fc]">Amplification</p>
            <h3 className="text-sm font-semibold text-ink">Grover Amplitude</h3>
          </div>
          <GroverBarsCanvas step={groverStep} />
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {GROVER_STEPS.map((st, idx) => (
                <button
                  key={st.label}
                  type="button"
                  onClick={() => setGroverStep(idx)}
                  className={`rounded-md border px-2 py-1 font-mono text-[10px] font-medium transition ${
                    groverStep === idx
                      ? "border-accent/60 bg-accent/20 text-ink"
                      : "border-line bg-surface/50 text-ink-subtle hover:border-line-strong hover:text-ink"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
            <p className="font-mono text-[11px] text-ink-muted">{GROVER_STEPS[groverStep].note}</p>
          </div>
        </div>

        <div className="cryo-glass flex flex-col justify-between gap-3 p-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-wider text-ok">Protocol</p>
            <h3 className="text-sm font-semibold text-ink">Quantum Teleportation</h3>
          </div>
          <TeleportationNodesCanvas />
          <p className="text-xs leading-relaxed text-ink-muted">
            Shared Bell pair links q1 and q2 while 2 classical bits steer Bob&apos;s conditional X/Z correction. No state cloning occurs.
          </p>
        </div>
      </div>
    </section>
  );
}

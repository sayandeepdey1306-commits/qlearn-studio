"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import * as THREE from "three";

interface PillarDef {
  stage: string;
  title: string;
  badge: string;
  badgeColor: string;
  badgeBg: string;
  badgeBorder: string;
  dotColor: string;
  hex: number;
  shape: "tetra" | "octa" | "icosa";
  bullets: string[];
  cta: string;
  href: string;
  featured?: boolean;
}

const PILLARS: PillarDef[] = [
  {
    stage: "STAGE 01",
    title: "Learn & Visualize",
    badge: "Foundations",
    badgeColor: "#38bdf8",
    badgeBg: "rgba(56,189,248,0.14)",
    badgeBorder: "rgba(56,189,248,0.34)",
    dotColor: "#38bdf8",
    hex: 0x38bdf8,
    shape: "tetra",
    bullets: [
      "11 modular quantum computing lessons",
      "9 interactive Bloch & interference visuals",
      "Superposition, phase & entanglement intuition",
    ],
    cta: "Open Modules",
    href: "/learn",
  },
  {
    stage: "STAGE 02",
    title: "Build & Simulate",
    badge: "Circuit + Code",
    badgeColor: "#c084fc",
    badgeBg: "rgba(168,85,247,0.16)",
    badgeBorder: "rgba(168,85,247,0.38)",
    dotColor: "#a855f7",
    hex: 0x9333ea,
    shape: "octa",
    bullets: [
      "1–8 qubit drag-and-drop Circuit Lab",
      "AST-validated Python / Qiskit Code Lab",
      "Real-time Qiskit Aer statevector & noise",
    ],
    cta: "Launch Circuit Lab",
    href: "/circuit-lab",
    featured: true,
  },
  {
    stage: "STAGE 03",
    title: "Algorithms & QT",
    badge: "AI Mentor",
    badgeColor: "#34d399",
    badgeBg: "rgba(52,211,153,0.14)",
    badgeBorder: "rgba(52,211,153,0.34)",
    dotColor: "#34d399",
    hex: 0x10b981,
    shape: "icosa",
    bullets: [
      "Deutsch–Jozsa, Grover, QAOA & VQE labs",
      "Context-grounded AI Quantum Mentor (QT)",
      "Graded quizzes & Skill Passports",
    ],
    cta: "Ask QT Mentor",
    href: "/mentor",
  },
];

function PolyhedronCanvas({ shape, hex }: { shape: PillarDef["shape"]; hex: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef({ tx: 0, ty: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    const width = Math.max(180, el.clientWidth || 300);
    const height = 160;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = "block h-[160px] w-full";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0, 4.1);

    const group = new THREE.Group();
    scene.add(group);

    const baseGeo =
      shape === "tetra"
        ? new THREE.TetrahedronGeometry(1.15, 0)
        : shape === "octa"
        ? new THREE.TetrahedronGeometry(1.22, 0)
        : new THREE.IcosahedronGeometry(1.06, 0);

    const solidMat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.78,
    });
    group.add(new THREE.Mesh(baseGeo, solidMat));

    const wireGeo1 = new THREE.EdgesGeometry(
      shape === "tetra"
        ? new THREE.TetrahedronGeometry(1.38, 0)
        : shape === "octa"
        ? new THREE.TetrahedronGeometry(1.46, 0)
        : new THREE.IcosahedronGeometry(1.24, 0)
    );
    const wireMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.75,
    });
    const wire1 = new THREE.LineSegments(wireGeo1, wireMat);
    wire1.rotation.set(0.24, 0.42, 0.12);
    group.add(wire1);

    const wireGeo2 = new THREE.EdgesGeometry(baseGeo);
    const wire2Mat = new THREE.LineBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.55,
    });
    const wire2 = new THREE.LineSegments(wireGeo2, wire2Mat);
    wire2.scale.setScalar(1.32);
    wire2.rotation.set(-0.32, 0.18, -0.25);
    group.add(wire2);

    // 2 orbiting mini satellites matching reference
    const satGeo =
      shape === "tetra"
        ? new THREE.TetrahedronGeometry(0.18, 0)
        : new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const satMat = new THREE.MeshBasicMaterial({ color: hex });
    const satA = new THREE.Mesh(satGeo, satMat);
    const satB = new THREE.Mesh(satGeo, satMat);
    group.add(satA);
    group.add(satB);

    const applyTheme = () => {
      const light = document.documentElement.classList.contains("light");
      wireMat.color.setHex(light ? 0x334155 : 0xe2e8f0);
      wireMat.opacity = light ? 0.5 : 0.75;
      wire2Mat.color.setHex(light ? 0x64748b : 0x94a3b8);
    };
    applyTheme();

    let rafId = 0;
    const clock = new THREE.Clock();

    const draw = (t: number) => {
      const drift = prefersReduced ? 0 : t;
      group.rotation.y = 0.45 + drift * 0.45 + tiltRef.current.tx * 0.85;
      group.rotation.x = 0.28 + Math.sin(drift * 0.5) * 0.14 + tiltRef.current.ty * 0.55;
      wire1.rotation.z = 0.12 - drift * 0.22;
      satA.position.set(Math.cos(drift * 0.9) * 1.68, Math.sin(drift * 1.1) * 0.42, Math.sin(drift * 0.9) * 0.65);
      satA.rotation.set(drift, drift * 0.7, 0);
      satB.position.set(-Math.cos(drift * 0.9 + 0.4) * 1.56, -Math.sin(drift * 0.8) * 0.45, -Math.sin(drift * 0.9) * 0.55);
      satB.rotation.set(-drift * 0.6, drift, 0);
      renderer.render(scene, camera);
    };

    const animate = () => {
      draw(clock.getElapsedTime());
      if (!prefersReduced) rafId = window.requestAnimationFrame(animate);
    };

    const onResize = () => {
      const w = Math.max(180, el.clientWidth || 300);
      renderer.setSize(w, height);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      if (prefersReduced) draw(0);
    };
    window.addEventListener("resize", onResize);

    const observer = new MutationObserver(() => {
      applyTheme();
      if (prefersReduced) draw(0);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      observer.disconnect();
      baseGeo.dispose();
      solidMat.dispose();
      wireGeo1.dispose();
      wireMat.dispose();
      wireGeo2.dispose();
      wire2Mat.dispose();
      satGeo.dispose();
      satMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [shape, hex]);

  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        tiltRef.current.tx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
        tiltRef.current.ty = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
      }}
      onPointerLeave={() => {
        tiltRef.current.tx = 0;
        tiltRef.current.ty = 0;
      }}
      className="h-[160px] w-full"
    />
  );
}

export default function CoreQuantumPillars() {
  return (
    <section className="space-y-3.5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-ink">Core Quantum Pillars</h2>
          <p className="text-xs text-ink-muted">
            Move cursor to rotate 3D quantum polyhedra · Select a stage to launch
          </p>
        </div>
        <span className="font-mono text-[11px] text-ink-subtle">3D WebGL · 01–03</span>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {PILLARS.map((p) => (
          <div
            key={p.stage}
            className={`cryo-glass flex min-w-0 flex-col justify-between gap-4 p-5 transition ${
              p.featured
                ? "border-accent/70 shadow-[0_0_28px_-8px_rgba(56,189,248,0.4)]"
                : "hover:border-line-strong"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-subtle">
                  {p.stage}
                </p>
                <h3 className="mt-1 text-base font-semibold text-ink">{p.title}</h3>
              </div>
              <span
                className="shrink-0 rounded border px-2 py-0.5 font-mono text-[10.5px] font-medium"
                style={{
                  color: p.badgeColor,
                  backgroundColor: p.badgeBg,
                  borderColor: p.badgeBorder,
                }}
              >
                {p.badge}
              </span>
            </div>

            <PolyhedronCanvas shape={p.shape} hex={p.hex} />

            <ul className="space-y-1.5 text-xs text-ink-muted">
              {p.bullets.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: p.dotColor }}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <Link
              href={p.href}
              className={
                p.featured
                  ? "sci-btn-primary w-full justify-between px-3.5 py-2 text-xs"
                  : "sci-btn-secondary w-full justify-between px-3.5 py-2 text-xs"
              }
            >
              <span>{p.cta}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

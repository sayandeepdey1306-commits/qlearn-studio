"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function QuantumBackdrop() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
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

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      52,
      Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
      0.1,
      140
    );
    camera.position.set(0, 0, 28);

    const setSize = () => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    setSize();

    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = "block h-full w-full";
    container.appendChild(renderer.domElement);

    // Fine, dense 3D voxel cube nebula (matched to reference depth & readability)
    const COUNT = 1150;
    const geometry = new THREE.BoxGeometry(0.36, 0.36, 0.36);
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.InstancedMesh(geometry, material, COUNT);
    scene.add(mesh);

    const darkColors = [
      new THREE.Color("#0ea5e9"), // sky blue
      new THREE.Color("#38bdf8"), // bright sky
      new THREE.Color("#7c3aed"), // violet
      new THREE.Color("#a855f7"), // purple
      new THREE.Color("#2dd4bf"), // teal
      new THREE.Color("#34d399"), // emerald
      new THREE.Color("#312e81"), // deep indigo
    ];
    const lightColors = [
      new THREE.Color("#0284c7"),
      new THREE.Color("#38bdf8"),
      new THREE.Color("#7c3aed"),
      new THREE.Color("#0d9488"),
      new THREE.Color("#059669"),
      new THREE.Color("#6366f1"),
    ];

    const seeds = Array.from({ length: COUNT }, (_, i) => {
      // Deterministic pseudo-random distribution creating dense diagonal cloud + deep depth layers
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 78.233 + 1.7) * 24634.6345;
      const r2 = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 39.425 + 4.3) * 19532.1234;
      const r3 = s3 - Math.floor(s3);
      const s4 = Math.sin(i * 93.11 + 8.9) * 32411.981;
      const r4 = s4 - Math.floor(s4);

      const band = i % 3;
      let x: number;
      let y: number;
      let z: number;

      if (band === 0) {
        // Dense curved cloud spanning upper-right to lower-left
        const u = (r1 - 0.5) * 48;
        const spread = (r2 - 0.5) * 24;
        x = u + 4;
        y = u * 0.24 + spread * 0.9;
        z = -24 + r3 * 30;
      } else if (band === 1) {
        // Wide ambient scatter field
        x = (r1 - 0.5) * 62;
        y = (r2 - 0.5) * 40;
        z = -40 + r3 * 44;
      } else {
        // Mid-ground crystalline cluster behind hero cards
        x = (r1 - 0.5) * 36 + (r4 > 0.5 ? 6 : -4);
        y = (r2 - 0.5) * 26;
        z = -30 + r3 * 24;
      }

      return {
        x,
        y,
        z,
        scale: 0.3 + r4 * 0.95,
        rx: r1 * Math.PI,
        ry: r2 * Math.PI,
        vx: (r3 - 0.5) * 0.28,
        vy: (r4 - 0.5) * 0.22,
        rotSpeed: 0.15 + r4 * 0.55,
        phase: r1 * Math.PI * 2,
        colorIdx: i,
      };
    });

    const applyTheme = () => {
      const light = document.documentElement.classList.contains("light");
      const palette = light ? lightColors : darkColors;
      material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
      material.opacity = light ? 0.085 : 0.24;
      material.needsUpdate = true;
      for (let i = 0; i < COUNT; i++) {
        mesh.setColorAt(i, palette[seeds[i].colorIdx % palette.length]);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    applyTheme();

    const dummy = new THREE.Object3D();
    let mouseX = 0;
    let mouseY = 0;
    let smoothX = 0;
    let smoothY = 0;
    let rafId = 0;
    const clock = new THREE.Clock();

    const renderFrame = (elapsed: number) => {
      smoothX += (mouseX - smoothX) * 0.04;
      smoothY += (mouseY - smoothY) * 0.04;

      camera.position.x = smoothX * 2.2;
      camera.position.y = smoothY * 1.6;
      camera.lookAt(0, 0, -6);

      mesh.rotation.y = elapsed * 0.032;
      mesh.rotation.x = Math.sin(elapsed * 0.024) * 0.08;

      for (let i = 0; i < COUNT; i++) {
        const s = seeds[i];
        const driftX = s.x + Math.sin(elapsed * 0.18 + s.phase) * 0.7;
        const driftY = s.y + Math.cos(elapsed * 0.16 + s.phase) * 0.7;
        const pulse = s.scale * (0.88 + 0.18 * Math.sin(elapsed * 0.8 + s.phase));
        dummy.position.set(driftX, driftY, s.z);
        dummy.rotation.set(
          s.rx + elapsed * s.rotSpeed * 0.35,
          s.ry + elapsed * s.rotSpeed * 0.45,
          0
        );
        dummy.scale.setScalar(pulse);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    };

    const animate = () => {
      renderFrame(clock.getElapsedTime());
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      mouseY = -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const onResize = () => {
      setSize();
      if (prefersReduced) renderFrame(0);
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("resize", onResize);

    const observer = new MutationObserver(() => {
      applyTheme();
      if (prefersReduced) renderFrame(0);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", onResize);
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      mesh.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden"
    />
  );
}

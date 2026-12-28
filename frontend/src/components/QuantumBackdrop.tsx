"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
}

export default function QuantumBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    let rafId = 0;
    let t = 0;

    const isLight = () => document.documentElement.classList.contains("light");

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const palette = ["#22d3ee", "#8b5cf6", "#10b981", "#e2e8f0"];
    const count = Math.min(64, Math.max(28, Math.floor((width * height) / 28000)));
    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      x: ((i * 197.3) % 1000) / 1000 * width,
      y: ((i * 421.7) % 1000) / 1000 * height,
      vx: (((i * 37) % 100) / 100 - 0.5) * 0.18,
      vy: (((i * 53) % 100) / 100 - 0.5) * 0.16,
      r: 0.9 + (i % 3) * 0.55,
      color: palette[i % palette.length],
      alpha: 0.25 + (i % 5) * 0.11,
    }));

    const drawFrame = () => {
      const light = isLight();
      ctx.clearRect(0, 0, width, height);

      // Base midnight-navy / light scientific gradient
      const baseGrad = ctx.createLinearGradient(0, 0, width, height);
      if (light) {
        baseGrad.addColorStop(0, "#f4f8fc");
        baseGrad.addColorStop(0.55, "#eef3fb");
        baseGrad.addColorStop(1, "#f2f5fb");
      } else {
        baseGrad.addColorStop(0, "#060a16");
        baseGrad.addColorStop(0.45, "#070b1a");
        baseGrad.addColorStop(1, "#0b1024");
      }
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      // Radial aurora glows (teal, violet, emerald)
      const glows = light
        ? [
            { x: width * 0.72, y: height * 0.2, r: Math.max(width, height) * 0.42, c: "rgba(6, 182, 212, 0.11)" },
            { x: width * 0.32, y: height * 0.55, r: Math.max(width, height) * 0.38, c: "rgba(124, 58, 237, 0.08)" },
            { x: width * 0.62, y: height * 0.85, r: Math.max(width, height) * 0.35, c: "rgba(16, 185, 129, 0.07)" },
          ]
        : [
            { x: width * 0.72, y: height * 0.18, r: Math.max(width, height) * 0.48, c: "rgba(6, 182, 212, 0.18)" },
            { x: width * 0.28, y: height * 0.52, r: Math.max(width, height) * 0.45, c: "rgba(109, 40, 217, 0.2)" },
            { x: width * 0.62, y: height * 0.86, r: Math.max(width, height) * 0.4, c: "rgba(16, 185, 129, 0.14)" },
          ];
      for (const g of glows) {
        const rg = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
        rg.addColorStop(0, g.c);
        rg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, width, height);
      }

      // Diagonal faint cryo-beam ray
      ctx.save();
      ctx.translate(width * 0.58, height * 0.34);
      ctx.rotate(-0.18 + Math.sin(t * 0.15) * 0.02);
      const beam = ctx.createLinearGradient(0, -height, 0, height);
      beam.addColorStop(0, "rgba(6,182,212,0)");
      beam.addColorStop(0.5, light ? "rgba(2,132,199,0.06)" : "rgba(56,189,248,0.07)");
      beam.addColorStop(1, "rgba(16,185,129,0)");
      ctx.fillStyle = beam;
      ctx.fillRect(-26, -height * 0.7, 52, height * 1.4);
      ctx.restore();

      // Subtle concentric Bloch orbital arcs
      const ox = width * 0.52;
      const oy = height * 0.46;
      const minDim = Math.min(width, height);
      ctx.save();
      ctx.translate(ox, oy);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate(-0.35 + i * 0.42 + t * (0.018 * (i % 2 === 0 ? 1 : -1)));
        ctx.beginPath();
        ctx.ellipse(0, 0, minDim * (0.38 + i * 0.16), minDim * (0.14 + i * 0.075), 0, 0, Math.PI * 2);
        ctx.strokeStyle =
          i % 2 === 0
            ? light
              ? "rgba(2, 132, 199, 0.11)"
              : "rgba(56, 189, 248, 0.12)"
            : light
            ? "rgba(109, 40, 217, 0.09)"
            : "rgba(139, 92, 246, 0.11)";
        ctx.lineWidth = i === 0 ? 1.25 : 0.9;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Sparse drifting quantum particles
      for (const p of particles) {
        if (!prefersReduced) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
          if (p.y < -10) p.y = height + 10;
          if (p.y > height + 10) p.y = -10;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.globalAlpha = light ? p.alpha * 0.45 : p.alpha;
        ctx.fillStyle = p.color === "#e2e8f0" && light ? "#0284c7" : p.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = () => {
      t += 0.016;
      drawFrame();
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const onResize = () => {
      resize();
      if (prefersReduced) drawFrame();
    };
    window.addEventListener("resize", onResize);

    const observer = new MutationObserver(() => {
      if (prefersReduced) drawFrame();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    loop();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full print:hidden"
    />
  );
}

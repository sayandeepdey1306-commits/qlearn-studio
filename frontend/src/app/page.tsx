import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "QLearn AI — Quantum Computing Workbench",
  description:
    "Learn quantum computing, build interactive 3D circuits, simulate with Qiskit Aer, and understand quantum algorithms with AI-grounded QT tutoring.",
  alternates: { canonical: "/" },
};

const DOTS = Array.from({ length: 25 }, (_, i) => i);

export default function LandingHeroPage() {
  return (
    <div className="landing-animated-bg relative flex min-h-screen flex-col justify-between overflow-hidden px-5 py-6 text-slate-50 sm:px-8">
      {/* Interactive 5x5 subtle dot matrix */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-25"
        aria-hidden="true"
      >
        <div className="grid grid-cols-5 gap-6 sm:gap-10">
          {DOTS.map((idx) => (
            <span
              key={idx}
              className="h-12 w-12 rounded-full bg-white/15 blur-[1px] sm:h-16 sm:w-16"
            />
          ))}
        </div>
      </div>

      {/* 3 floating ambient orbs */}
      <div className="pointer-events-none absolute -left-24 top-16 h-64 w-64 rounded-full bg-sky-500/35 blur-3xl landing-floating" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-24 bottom-24 h-64 w-64 rounded-full bg-purple-500/35 blur-3xl landing-floating" style={{ animationDelay: "1.8s" }} aria-hidden="true" />
      <div className="pointer-events-none absolute bottom-10 left-1/3 h-64 w-64 rounded-full bg-emerald-400/25 blur-3xl landing-floating" style={{ animationDelay: "3.2s" }} aria-hidden="true" />

      {/* Responsive top bar (fixes reference mobile pill collision!) */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/40 px-3 py-1 font-mono text-[11px] font-medium text-sky-300 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.9)]" />
            Qiskit Aer 0.18.4 · Cryo-Sim
          </span>
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300 backdrop-blur-md sm:inline-flex">
            Neon Postgres · Live
          </span>
        </div>

        <Link
          href="/auth"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/40 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-md transition hover:border-sky-400/60 hover:bg-sky-500/20"
        >
          Sign In <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      {/* Center hero */}
      <main className="relative z-10 mx-auto my-auto flex max-w-4xl flex-col items-center py-12 text-center">
        <h1 className="text-5xl font-bold leading-none tracking-tight sm:text-8xl md:text-9xl">
          <span className="block text-white">QLearn</span>
          <span
            className="landing-text-stroke landing-glitch mt-1 block"
            data-text="Quantum AI"
          >
            Quantum AI
          </span>
        </h1>

        <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-xl md:text-2xl">
          Learn Quantum Computing · Build 3D Circuits · Simulate &amp; Understand with AI
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/overview"
            className="landing-btn-shine inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(255,255,255,0.28)] transition hover:bg-sky-100"
          >
            Enter Workspace <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/circuit-lab"
            className="landing-btn-shine inline-flex items-center gap-2 rounded-full border border-white/30 bg-black/30 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:border-sky-400/70 hover:bg-sky-500/15"
          >
            Open 3D Circuit Lab
          </Link>
        </div>
      </main>

      {/* Bottom bounce cue */}
      <div className="relative z-10 flex justify-center">
        <Link
          href="/overview"
          aria-label="Enter QLearn AI Workspace"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/35 text-slate-200 backdrop-blur-md transition hover:border-sky-400 hover:text-sky-300 motion-safe:animate-bounce"
        >
          <ArrowDown className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

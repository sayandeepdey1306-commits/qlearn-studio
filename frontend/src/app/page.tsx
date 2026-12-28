import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import CoreQuantumPillars from "@/components/CoreQuantumPillars";
import CryoBlochCoreCard from "@/components/CryoBlochCoreCard";
import LiveStateFlowCard from "@/components/LiveStateFlowCard";
import StudioLauncher from "@/components/StudioLauncher";

const ALGORITHMS = [
  { slug: "deutsch-jozsa", id: "ALG-01", title: "Deutsch–Jozsa", note: "1 oracle query vs. 2ⁿ⁻¹ + 1 classical", qubits: "2q", category: "Oracle" },
  { slug: "grover-search", id: "ALG-02", title: "Grover's Search", note: "O(√N) amplitude amplification", qubits: "2q", category: "Search" },
  { slug: "quantum-teleportation", id: "ALG-03", title: "Quantum Teleportation", note: "Mid-circuit feed-forward (Aer if_test)", qubits: "3q", category: "Protocol" },
  { slug: "qaoa", id: "ALG-04", title: "QAOA MaxCut", note: "Variational cost Hamiltonian + COBYLA", qubits: "2q", category: "Variational" },
  { slug: "vqe", id: "ALG-05", title: "VQE (H₂ STO-3G)", note: "Ground energy −1.8573 Ha electronic", qubits: "2q", category: "Chemistry" },
  { slug: "bernstein-vazirani", id: "ALG-06", title: "Bernstein–Vazirani", note: "Recovers hidden bitstring s = 110", qubits: "4q", category: "Oracle" },
];

const WORKFLOW = [
  { n: "01", title: "Learn", href: "/learn", desc: "11 modular essays & checks" },
  { n: "02", title: "Visualize", href: "/animations", desc: "9 Bloch & phase interactives" },
  { n: "03", title: "Build", href: "/circuit-lab", desc: "1–8q wire canvas & Noise Lab" },
  { n: "04", title: "Code", href: "/code-lab", desc: "AST-validated Qiskit DSL" },
  { n: "05", title: "Assess", href: "/quizzes", desc: "Graded quizzes & challenges" },
  { n: "06", title: "Ask QT", href: "/mentor", desc: "Grounded 5-language tutor" },
];

export default function HomePage() {
  return (
    <div className="space-y-10">
      {/* Cryo-Sim Hardware Lab Hero */}
      <section className="flex flex-col justify-between gap-6 border-b border-line pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface/80 px-2.5 py-1 text-[11px] font-medium text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              <span className="font-mono">Qiskit Aer 0.18.4 · Cryo-Sim Engine</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-md border border-gold/30 bg-gold-soft px-2.5 py-1 font-mono text-[11px] font-medium text-gold">
              Neon Postgres · Cloud Live
            </div>
          </div>

          <h1 className="text-3xl font-semibold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[42px]">
            Quantum learning, built like a{" "}
            <span className="bg-gradient-to-r from-[#00BFFF] via-[#8A2BE2] to-[#00FF7F] bg-clip-text text-transparent">
              precision hardware lab.
            </span>
          </h1>

          <p className="max-w-[58ch] text-sm leading-relaxed text-ink-muted">
            Visualize 3D Bloch statevectors, watch entanglement propagate gate-by-gate, run AST-validated Qiskit code, and debug misconceptions with QT — directly in your browser.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link href="/circuit-lab" className="sci-btn-primary px-4 py-2 text-xs">
              Open 3D Circuit Lab <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/animations" className="sci-btn-secondary px-4 py-2 text-xs">
              Explore Motion Labs
            </Link>
            <span className="ml-1 hidden font-mono text-[11px] text-ink-subtle sm:inline">
              Press <kbd className="rounded border border-line bg-surface px-1 py-0.5 text-[10px]">⌘K</kbd> to jump anywhere
            </span>
          </div>
        </div>

        {/* 2×2 KPI Box */}
        <dl className="grid shrink-0 grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface text-xs backdrop-blur-md">
          {[
            { k: "Modules", v: "11" },
            { k: "Algorithms", v: "6" },
            { k: "Verified gates", v: "12" },
            { k: "Backend tests", v: "265" },
          ].map((m, idx) => (
            <div
              key={m.k}
              className={`min-w-[116px] px-4 py-3 ${idx >= 2 ? "border-t border-line" : ""} ${
                idx % 2 === 1 ? "border-l border-line" : ""
              }`}
            >
              <dt className="text-[11px] text-ink-subtle">{m.k}</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold text-ink">{m.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Primary Interactive Pair: Live Quantum State Flow + 3D Cryo Bloch Core */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <LiveStateFlowCard />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <CryoBlochCoreCard />
        </div>
      </section>

      {/* Core Quantum Pillars (3D WebGL · 01–03) */}
      <CoreQuantumPillars />

      {/* 4-Tab Platform Feature Showcase */}
      <section className="min-w-0">
        <StudioLauncher />
      </section>

      {/* 6-Step Learning Pipeline (6 separate cards matching reference) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">Learning Pipeline</h2>
          <span className="font-mono text-[11px] text-ink-subtle">01 → 06</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          {WORKFLOW.map((step) => (
            <Link
              key={step.n}
              href={step.href}
              className="group flex flex-col justify-between rounded-lg border border-line bg-surface/90 p-4 backdrop-blur-md transition hover:border-line-strong"
            >
              <span className="font-mono text-[10px] text-ink-subtle group-hover:text-accent">{step.n}</span>
              <div className="mt-4 space-y-0.5">
                <p className="text-[13px] font-medium text-ink group-hover:text-accent">{step.title}</p>
                <p className="text-[11.5px] leading-snug text-ink-muted">{step.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Verified Algorithms + Platform Modules */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="sci-panel min-w-0 overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Verified Algorithms</h2>
            <Link href="/algorithms" className="text-xs font-medium text-accent hover:underline">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-line">
            {ALGORITHMS.map((a) => (
              <Link
                key={a.slug}
                href={`/algorithms/${a.slug}`}
                className="group grid grid-cols-[64px_1fr_auto] items-center gap-3 px-4 py-2.5 text-xs transition hover:bg-subtle"
              >
                <span className="font-mono text-[11px] text-ink-subtle">{a.id}</span>
                <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
                  <span className="font-medium text-ink group-hover:text-accent">{a.title}</span>
                  <span className="truncate text-[11.5px] text-ink-muted">{a.note}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="hidden rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-muted sm:inline">
                    {a.category}
                  </span>
                  <span className="font-mono text-[11px] text-ink-subtle">{a.qubits}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-ink-subtle group-hover:text-accent" />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="sci-panel flex min-w-0 flex-col justify-between overflow-hidden lg:col-span-4">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Platform Modules</h2>
          </div>
          <div className="divide-y divide-line">
            {[
              { href: "/impact-lab", title: "Impact QAOA Lab", desc: "Weighted MaxCut logistics graphs." },
              { href: "/impact", title: "Live DB Telemetry", desc: "Real usage counters & SDG alignment." },
              { href: "/instructor", title: "Faculty Console", desc: "Misconception heatmap & CSV export." },
              { href: "/dashboard", title: "Skill Passports", desc: "HMAC-SHA256 verified credentials." },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center justify-between gap-2 px-4 py-3 transition hover:bg-subtle"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink group-hover:text-accent">{item.title}</p>
                  <p className="text-[11px] text-ink-muted">{item.desc}</p>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-subtle group-hover:text-accent" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

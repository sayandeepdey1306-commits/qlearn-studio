import Link from "next/link";
import { ArrowRight, ArrowUpRight, FlaskConical, LineChart, ShieldCheck, Users } from "lucide-react";
import AlgorithmFocusGallery from "@/components/AlgorithmFocusGallery";
import CoreQuantumPillars from "@/components/CoreQuantumPillars";
import CryoBlochCoreCard from "@/components/CryoBlochCoreCard";
import LiveStateFlowCard from "@/components/LiveStateFlowCard";
import QuantumDiagrams3D from "@/components/QuantumDiagrams3D";
import StudioLauncher from "@/components/StudioLauncher";
import WorkspaceTabsShowcase from "@/components/WorkspaceTabsShowcase";

const ALGORITHMS = [
  { slug: "deutsch-jozsa", id: "ALG-01", title: "Deutsch-Jozsa", note: "1 oracle query vs 2ⁿ⁻¹ + 1 classical", qubits: "2q", category: "Oracle" },
  { slug: "grover-search", id: "ALG-02", title: "Grover's Search", note: "O(√N) amplitude amplification", qubits: "2q", category: "Search" },
  { slug: "quantum-teleportation", id: "ALG-03", title: "Quantum Teleportation", note: "Mid-circuit feed-forward (Aer if_test)", qubits: "3q", category: "Protocol" },
  { slug: "qaoa", id: "ALG-04", title: "QAOA MaxCut", note: "Variational cost Hamiltonian + COBYLA", qubits: "2q", category: "Variational" },
  { slug: "vqe", id: "ALG-05", title: "VQE (H2 STO-3G)", note: "Ground energy -1.8573 Ha electronic", qubits: "2q", category: "Chemistry" },
  { slug: "bernstein-vazirani", id: "ALG-06", title: "Bernstein-Vazirani", note: "Recovers hidden bitstring s = 110", qubits: "4q", category: "Oracle" },
];

const WORKFLOW = [
  { n: "01", title: "Learn", href: "/learn", desc: "11 modular essays & checks" },
  { n: "02", title: "Visualize", href: "/animations", desc: "9 Bloch & phase interactives" },
  { n: "03", title: "Build", href: "/circuit-lab", desc: "1-8q wire canvas & Noise Lab" },
  { n: "04", title: "Code", href: "/code-lab", desc: "AST-validated Qiskit DSL" },
  { n: "05", title: "Assess", href: "/quizzes", desc: "Graded quizzes & challenges" },
  { n: "06", title: "Ask QT", href: "/mentor", desc: "Grounded 5-language tutor" },
];

const PLATFORM_MODULES = [
  { title: "Impact QAOA Lab", href: "/impact-lab", icon: FlaskConical, desc: "Weighted MaxCut civic logistics vs exact brute force." },
  { title: "Live DB Telemetry", href: "/impact", icon: LineChart, desc: "Verified real-time counts from Neon PostgreSQL." },
  { title: "Faculty Console", href: "/instructor", icon: Users, desc: "Role-protected educator analytics & heatmaps." },
  { title: "Skill Passports", href: "/dashboard", icon: ShieldCheck, desc: "HMAC-SHA256 verifiable learning credentials." },
];

export default function OverviewPage() {
  return (
    <div className="space-y-10">
      {/* Section 1: Hero + Metric Strip */}
      <section className="flex flex-col justify-between gap-6 border-b border-line pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface/80 px-2.5 py-1 text-[11px] font-medium text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_rgba(56,189,248,0.85)]" />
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
            Visualize 3D Bloch statevectors, watch entanglement propagate gate-by-gate, run AST-validated Qiskit code, and debug misconceptions with QT directly in your browser.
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

        {/* 2x2 KPI Box */}
        <dl className="grid shrink-0 grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface/90 text-xs backdrop-blur-md">
          {[
            { k: "Modules", v: "11" },
            { k: "Algorithms", v: "6" },
            { k: "Verified gates", v: "12" },
            { k: "Backend tests", v: "272" },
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

      {/* Section 2: Interactive Bento (Live State Flow + 3D Cryo Bloch Core) */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <LiveStateFlowCard />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <CryoBlochCoreCard />
        </div>
      </section>

      {/* Section 3: 3D Interactive Quantum Diagrams (3 WebGL canvases) */}
      <QuantumDiagrams3D />

      {/* Section 4: Core Quantum Pillars (3 WebGL polyhedra canvases) */}
      <CoreQuantumPillars />

      {/* Section 5: 7-Tab Interactive Workspace Preview */}
      <WorkspaceTabsShowcase />

      {/* Section 6: Algorithm Focus Gallery (orbital SVGs + blur siblings) */}
      <AlgorithmFocusGallery />

      {/* Section 7: 4-Tab Platform Feature Showcase + Summary Strip */}
      <section className="space-y-3">
        <StudioLauncher />
        <div className="cryo-glass flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-4 font-mono">
            <span className="text-ink-subtle">
              SIMULATOR: <strong className="text-accent">Qiskit Aer 0.18.4</strong>
            </span>
            <span className="text-ink-subtle">
              OFFLINE FALLBACK: <strong className="text-ok">≤4q TS Kraus</strong>
            </span>
          </div>
          <Link href="/circuit-lab" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
            Open Circuit Lab <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* Section 8: Learning Pipeline (01 -> 06) */}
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
                <p className="text-[11px] text-ink-subtle">{step.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 9: Bottom Split Row (Verified Algorithms Table + Platform Modules) */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="sci-panel overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Verified Algorithms</h2>
            <Link href="/algorithms" className="font-mono text-[11px] text-accent hover:underline">
              View all →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-line">
                {ALGORITHMS.map((a) => (
                  <tr key={a.slug} className="transition hover:bg-subtle/40">
                    <td className="px-4 py-2.5 font-mono text-[10px] text-ink-subtle">{a.id}</td>
                    <td className="px-4 py-2.5 font-medium text-ink">
                      <Link href={`/algorithms/${a.slug}`} className="hover:text-accent">
                        {a.title}
                      </Link>
                    </td>
                    <td className="hidden px-4 py-2.5 text-ink-muted sm:table-cell">{a.note}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[10px] text-accent">{a.qubits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2.5 lg:col-span-5">
          <p className="px-1 text-sm font-semibold text-ink">Platform Modules</p>
          {PLATFORM_MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <Link
                key={m.title}
                href={m.href}
                className="sci-panel flex items-start gap-3 p-3.5 transition hover:border-line-strong"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-accent/25 bg-accent/10 text-accent">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-ink">{m.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">{m.desc}</p>
                </div>
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-subtle" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

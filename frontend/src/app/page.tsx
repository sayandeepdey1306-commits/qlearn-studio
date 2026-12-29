import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, ArrowUpRightIcon } from "@/components/Icons";
import CryoBlochCoreCard from "@/components/CryoBlochCoreCard";
import LiveStateFlowCard from "@/components/LiveStateFlowCard";
import StudioLauncher from "@/components/StudioLauncher";

export const metadata: Metadata = {
  title: "QLearn AI: Quantum Computing Workbench",
  description:
    "Interactive quantum computing modules, Qiskit Aer circuit simulation, AST-validated Code Lab, verified algorithms, and grounded quantum tutoring.",
  alternates: { canonical: "/" },
};

const ALGORITHMS = [
  { slug: "deutsch-jozsa", id: "ALG-01", title: "Deutsch-Jozsa", note: "1 oracle query vs. 2^(n-1) + 1 classical", qubits: "2q", category: "Oracle" },
  { slug: "grover-search", id: "ALG-02", title: "Grover's Search", note: "O(sqrt(N)) amplitude amplification", qubits: "2q", category: "Search" },
  { slug: "quantum-teleportation", id: "ALG-03", title: "Quantum Teleportation", note: "Mid-circuit feed-forward (Aer if_test)", qubits: "3q", category: "Protocol" },
  { slug: "qaoa", id: "ALG-04", title: "QAOA MaxCut", note: "Variational cost Hamiltonian + COBYLA", qubits: "2q", category: "Variational" },
  { slug: "vqe", id: "ALG-05", title: "VQE (H2 STO-3G)", note: "Electronic ground energy -1.8573 Ha", qubits: "2q", category: "Chemistry" },
  { slug: "bernstein-vazirani", id: "ALG-06", title: "Bernstein-Vazirani", note: "Recovers hidden bitstring s = 110", qubits: "4q", category: "Oracle" },
];

const WORKFLOW = [
  { n: "01", title: "Learn", href: "/learn", desc: "11 structured modules and concept checks." },
  { n: "02", title: "Visualize", href: "/animations", desc: "9 interactive Bloch and phase demonstrations." },
  { n: "03", title: "Build", href: "/circuit-lab", desc: "1 to 8 qubit canvas with Qiskit Aer noise." },
  { n: "04", title: "Code", href: "/code-lab", desc: "AST-validated Qiskit-like code environment." },
  { n: "05", title: "Assess", href: "/quizzes", desc: "Graded quizzes and circuit challenges." },
  { n: "06", title: "Ask QT", href: "/mentor", desc: "Grounded multi-language quantum tutor." },
];

export default function HomePage() {
  return (
    <div className="space-y-10">
      {/* Editorial Academic Hero */}
      <section className="grid gap-8 border-b border-line pb-10 lg:grid-cols-12 lg:items-end">
        <div className="space-y-4 lg:col-span-8">
          <p className="inline-block rounded border border-highlight-line bg-highlight px-2.5 py-0.5 font-mono text-[11px] font-semibold text-highlight-ink">
            Qiskit Aer 0.18.4 simulation backend
          </p>

          <h1 className="font-serif text-3xl font-semibold leading-tight text-ink sm:text-[42px]">
            Quantum computing education grounded in real simulation.
          </h1>

          <p className="max-w-[62ch] text-base leading-relaxed text-ink-muted">
            Study quantum states, build 1 to 8 qubit circuits, inspect Bloch sphere rotations, write AST-validated Qiskit code, and test your understanding with backend-graded quizzes.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link href="/circuit-lab" className="sci-btn-primary px-5 py-2.5 text-sm">
              Open Circuit Lab <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/learn" className="sci-btn-secondary px-5 py-2.5 text-sm">
              Browse Learning Modules
            </Link>
          </div>
        </div>

        <dl className="sci-panel divide-y divide-line text-xs lg:col-span-4">
          {[
            { k: "Interactive modules", v: "11" },
            { k: "Verified algorithms", v: "6" },
            { k: "Study note sheets", v: "39" },
            { k: "Supported quantum gates", v: "12" },
          ].map((m) => (
            <div key={m.k} className="flex items-center justify-between px-4 py-2.5">
              <dt className="text-ink-muted">{m.k}</dt>
              <dd className="font-mono text-base font-semibold text-accent">{m.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Primary Interactive Lab Previews */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <LiveStateFlowCard />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <CryoBlochCoreCard />
        </div>
      </section>

      {/* Tabbed Platform Preview */}
      <section className="min-w-0">
        <StudioLauncher />
      </section>

      {/* Learning Sequence (Clean numbered ledger, not decorative cards) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 border-b border-line pb-2">
          <h2 className="font-serif text-xl font-semibold text-ink">Learning Sequence</h2>
          <span className="font-mono text-xs text-ink-subtle">Steps 01 to 06</span>
        </div>
        <div className="sci-panel divide-y divide-line">
          {WORKFLOW.map((step) => (
            <Link
              key={step.n}
              href={step.href}
              className="group grid grid-cols-[48px_140px_1fr_auto] items-center gap-3 px-4 py-3 text-sm transition hover:bg-subtle sm:gap-4"
            >
              <span className="font-mono text-xs font-semibold text-accent">{step.n}</span>
              <span className="font-semibold text-ink group-hover:text-accent">{step.title}</span>
              <span className="text-xs text-ink-muted sm:text-sm">{step.desc}</span>
              <ArrowRightIcon className="h-4 w-4 text-ink-subtle group-hover:text-accent" />
            </Link>
          ))}
        </div>
      </section>

      {/* Verified Algorithms Directory + Platform Resources */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="sci-panel min-w-0 overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-serif text-lg font-semibold text-ink">Verified Algorithms</h2>
            <Link href="/algorithms" className="text-xs font-semibold text-accent hover:underline">
              View full directory
            </Link>
          </div>
          <div className="divide-y divide-line">
            {ALGORITHMS.map((a) => (
              <Link
                key={a.slug}
                href={`/algorithms/${a.slug}`}
                className="group grid grid-cols-[64px_1fr_auto] items-center gap-3 px-4 py-3 text-xs transition hover:bg-subtle"
              >
                <span className="font-mono text-[11px] text-ink-subtle">{a.id}</span>
                <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
                  <span className="font-semibold text-ink group-hover:text-accent">{a.title}</span>
                  <span className="truncate text-xs text-ink-muted">{a.note}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="hidden rounded border border-highlight-line bg-highlight px-1.5 py-0.5 font-mono text-[10px] font-medium text-highlight-ink sm:inline">
                    {a.category}
                  </span>
                  <span className="font-mono text-[11px] text-ink-subtle">{a.qubits}</span>
                  <ArrowUpRightIcon className="h-3.5 w-3.5 text-ink-subtle group-hover:text-accent" />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="sci-panel flex min-w-0 flex-col overflow-hidden lg:col-span-4">
          <div className="border-b border-line px-4 py-3">
            <h2 className="font-serif text-lg font-semibold text-ink">Additional Modules</h2>
          </div>
          <div className="divide-y divide-line">
            {[
              { href: "/impact-lab", title: "Impact QAOA Lab", desc: "Weighted MaxCut civic optimization." },
              { href: "/impact", title: "Live Telemetry", desc: "Database-backed platform usage counts." },
              { href: "/instructor", title: "Faculty Console", desc: "Cohort misconception heatmap." },
              { href: "/requests", title: "Submit Request", desc: "Faculty verification and access requests." },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center justify-between gap-2 px-4 py-3 transition hover:bg-subtle"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink group-hover:text-accent">{item.title}</p>
                  <p className="text-xs text-ink-muted">{item.desc}</p>
                </div>
                <ArrowUpRightIcon className="h-3.5 w-3.5 shrink-0 text-ink-subtle group-hover:text-accent" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

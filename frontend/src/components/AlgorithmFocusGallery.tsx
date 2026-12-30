import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const GALLERY_ALGORITHMS = [
  { slug: "deutsch-jozsa", id: "ALG-01", title: "Deutsch-Jozsa", qubits: "2q", category: "Oracle", color: "#38bdf8", desc: "Constant vs balanced in 1 query" },
  { slug: "grover-search", id: "ALG-02", title: "Grover's Search", qubits: "2q", category: "Search", color: "#a855f7", desc: "O(√N) amplitude amplification" },
  { slug: "quantum-teleportation", id: "ALG-03", title: "Quantum Teleportation", qubits: "3q", category: "Protocol", color: "#34d399", desc: "Dynamic Aer if_test feed-forward" },
  { slug: "qaoa", id: "ALG-04", title: "QAOA MaxCut", qubits: "2q", category: "Variational", color: "#fbbf24", desc: "Cost Hamiltonian + COBYLA" },
  { slug: "vqe", id: "ALG-05", title: "VQE (H2 STO-3G)", qubits: "2q", category: "Chemistry", color: "#fb7185", desc: "Ground-state energy estimation" },
  { slug: "bernstein-vazirani", id: "ALG-06", title: "Bernstein-Vazirani", qubits: "4q", category: "Oracle", color: "#22d3ee", desc: "Recovers hidden bitstring s = 110" },
];

export default function AlgorithmFocusGallery() {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">Algorithm Focus Gallery</h2>
        <Link href="/algorithms" className="font-mono text-[11px] text-accent hover:underline">
          View all 16 domains →
        </Link>
      </div>

      <div className="algo-focus-grid grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {GALLERY_ALGORITHMS.map((alg, idx) => (
          <Link
            key={alg.slug}
            href={`/algorithms/${alg.slug}`}
            className="algo-focus-card cryo-glass group relative flex flex-col justify-between overflow-hidden p-4 transition-all duration-300 hover:border-line-strong"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold tracking-wider text-ink-subtle">{alg.id}</span>
              <span className="rounded border border-line bg-surface/60 px-2 py-0.5 font-mono text-[10px] text-ink-muted">
                {alg.qubits} · {alg.category}
              </span>
            </div>

            <div className="relative my-3 flex h-24 items-center justify-center">
              <svg viewBox="0 0 120 80" className="h-20 w-32" aria-hidden="true">
                <defs>
                  <radialGradient id={`alg-glow-${idx}`} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={alg.color} stopOpacity="0.32" />
                    <stop offset="100%" stopColor={alg.color} stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx="60" cy="40" r="34" fill={`url(#alg-glow-${idx})`} />
                <ellipse cx="60" cy="40" rx="44" ry="15" fill="none" stroke={alg.color} strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 3" />
                <ellipse
                  cx="60"
                  cy="40"
                  rx="36"
                  ry="18"
                  fill="none"
                  stroke={alg.color}
                  strokeOpacity="0.7"
                  strokeWidth="1.2"
                  transform={`rotate(${idx * 28 - 35} 60 40)`}
                />
                <circle cx="60" cy="40" r="5.5" fill={alg.color} />
                <circle cx={60 + Math.cos(idx) * 34} cy={40 + Math.sin(idx) * 14} r="3" fill="#f8fafc" />
              </svg>
            </div>

            <div className="flex items-end justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink group-hover:text-accent">{alg.title}</h3>
                <p className="mt-0.5 text-[11px] text-ink-muted">{alg.desc}</p>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-subtle transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

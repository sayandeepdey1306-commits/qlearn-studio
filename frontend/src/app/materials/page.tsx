"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRightIcon as ArrowUpRight, SearchIcon as Search } from "@/components/Icons";

interface StudyNote {
  num: number;
  chapter: string;
  title: string;
  formula: string;
  summary: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  targetHref: string;
  targetLabel: string;
}

const CHAPTERS = [
  "All",
  "Foundations",
  "Measurements & Phase",
  "Gates & Entanglement",
  "Oracle & Period Algorithms",
  "Transforms & Search",
  "Linear Algebra",
];

const STUDY_NOTES: StudyNote[] = [
  { num: 1, chapter: "Foundations", title: "Why Study Quantum Computing?", formula: "2ⁿ basis states on n qubits", summary: "Overview of complexity limits, simulation, cryptography, optimization, and chemistry motivations.", level: "Beginner", targetHref: "/learn/classical-bits-vs-qubits", targetLabel: "Open module" },
  { num: 2, chapter: "Foundations", title: "Dirac Bra-Ket Notation & Tensor Products", formula: "|ψ⟩ ∈ ℂ², ⟨φ|ψ⟩, |a⟩ ⊗ |b⟩", summary: "Ket columns, bra conjugate transposes, inner products, and multi-qubit tensor composition.", level: "Beginner", targetHref: "/learn/quantum-state-notation", targetLabel: "Open module" },
  { num: 3, chapter: "Foundations", title: "What Are Qubits (Quantum Bits)?", formula: "|ψ⟩ = α|0⟩ + β|1⟩, |α|² + |β|² = 1", summary: "Unit vectors in 2D complex Hilbert space, Born rule normalization, and Bloch sphere coordinates.", level: "Beginner", targetHref: "/learn/classical-bits-vs-qubits", targetLabel: "Open module" },
  { num: 4, chapter: "Measurements & Phase", title: "Full & Partial Measurements of Qubits", formula: "P(i) = |⟨i|ψ⟩|², renormalization", summary: "Measuring every qubit vs projecting a single qubit while preserving remaining coherence.", level: "Beginner", targetHref: "/learn/measurement-and-collapse", targetLabel: "Open module" },
  { num: 5, chapter: "Measurements & Phase", title: "Measurements in Orthonormal Bases", formula: "X {|+⟩,|−⟩}, Y {|+i⟩,|−i⟩}, Z {|0⟩,|1⟩}", summary: "Rotating a qubit before Z-basis readout to measure along any arbitrary orthonormal basis.", level: "Intermediate", targetHref: "/learn/measurement-and-collapse", targetLabel: "Open module" },
  { num: 6, chapter: "Measurements & Phase", title: "Global vs. Relative Phase", formula: "e^(iγ)|ψ⟩ vs. (|0⟩ + e^(iφ)|1⟩)/√2", summary: "Why global phase cancels in probabilities while relative phase drives quantum interference.", level: "Beginner", targetHref: "/animations", targetLabel: "Open visual lab" },
  { num: 7, chapter: "Gates & Entanglement", title: "Core Gates: X, Y, Z, H, CNOT, SWAP & Rotations", formula: "U†U = I, RX/RY/RZ(θ)", summary: "Matrix forms, Bloch rotations, and reversible unitary action of all 12 Circuit Lab gates.", level: "Beginner", targetHref: "/learn/quantum-gates", targetLabel: "Open module" },
  { num: 8, chapter: "Gates & Entanglement", title: "Hadamard Gate General Expression", formula: "H⊗ⁿ|x⟩ = (1/√2ⁿ) Σ (-1)^(x·z)|z⟩", summary: " Walsh–Hadamard transform over arbitrary n-qubit registers using dot-product parity.", level: "Intermediate", targetHref: "/learn/superposition", targetLabel: "Open module" },
  { num: 9, chapter: "Gates & Entanglement", title: "Fast Hadamard Computing (Tabular Method)", formula: "H = (1/√2)[[1,1],[1,-1]]", summary: "Systematic sign-table shortcut for evaluating multi-qubit Hadamard interference by hand.", level: "Intermediate", targetHref: "/circuit-lab", targetLabel: "Try in Lab" },
  { num: 10, chapter: "Gates & Entanglement", title: "Controlled-NOT (CNOT) Quantum Gate", formula: "|c, t⟩ ↦ |c, t ⊕ c⟩", summary: "Reversible controlled bit flip, phase kickback in the Hadamard basis, and basis mapping.", level: "Beginner", targetHref: "/learn/multi-qubit-gates", targetLabel: "Open module" },
  { num: 11, chapter: "Gates & Entanglement", title: "Building & Tracing a Quantum Circuit", formula: "U_total = Uₖ · … · U₂ · U₁", summary: "Left-to-right circuit reading versus right-to-left matrix multiplication order.", level: "Beginner", targetHref: "/learn/quantum-circuits", targetLabel: "Open module" },
  { num: 12, chapter: "Gates & Entanglement", title: "Entanglement & Non-Separability Proof", formula: "|Φ⁺⟩ ≠ |a⟩ ⊗ |b⟩", summary: "Proving Bell states cannot factor into tensor products and why reduced purity drops to 0.5.", level: "Beginner", targetHref: "/learn/entanglement", targetLabel: "Open module" },
  { num: 13, chapter: "Gates & Entanglement", title: "Quantum Teleportation Protocol", formula: "Bell pair + Bell meas + X/Z feed-forward", summary: "Transferring an unknown qubit state using entanglement and 2 classical correction bits.", level: "Intermediate", targetHref: "/algorithms/quantum-teleportation", targetLabel: "Run algorithm" },
  { num: 14, chapter: "Gates & Entanglement", title: "Superdense Coding Explained", formula: "1 sent qubit + Bell pair = 2 classical bits", summary: "Dual protocol to teleportation encoding 4 messages via local Pauli operations.", level: "Beginner", targetHref: "/algorithms/superdense-coding", targetLabel: "Open guide" },
  { num: 15, chapter: "Measurements & Phase", title: "Elitzur–Vaidman Interaction-Free Test (1/2)", formula: "Mach–Zehnder destructive interference", summary: "How blocking one path breaks constructive interference and alters detector clicks.", level: "Intermediate", targetHref: "/learn/interference", targetLabel: "Open module" },
  { num: 16, chapter: "Measurements & Phase", title: "Elitzur–Vaidman Interaction-Free Test (2/2)", formula: "P(detect without firing) → 50% / higher", summary: "Zeno-style repeated weak rotations boosting interaction-free detection probability.", level: "Intermediate", targetHref: "/learn/interference", targetLabel: "Open module" },
  { num: 17, chapter: "Gates & Entanglement", title: "Classical Reversible to Quantum Circuits", formula: "Toffoli / ancilla uncomputation", summary: "Embedding irreversible Boolean logic into reversible unitaries and cleaning scratch qubits.", level: "Intermediate", targetHref: "/learn/quantum-circuits", targetLabel: "Open module" },
  { num: 18, chapter: "Oracle & Period Algorithms", title: "Deutsch's Algorithm (1-Bit Promise)", formula: "H → Uf → H → f(0) ⊕ f(1)", summary: "Deciding constant vs balanced 1-bit functions in 1 oracle query via phase kickback.", level: "Beginner", targetHref: "/algorithms/deutsch-jozsa", targetLabel: "Run algorithm" },
  { num: 19, chapter: "Oracle & Period Algorithms", title: "Deutsch–Jozsa Step-by-Step Example", formula: "1 query vs 2ⁿ⁻¹ + 1 classical", summary: "N-bit generalization where |0…0⟩ occurs iff the oracle is constant.", level: "Intermediate", targetHref: "/algorithms/deutsch-jozsa", targetLabel: "Run algorithm" },
  { num: 20, chapter: "Oracle & Period Algorithms", title: "Bernstein–Vazirani Algorithm", formula: "f(x) = s·x mod 2 → measure |s⟩", summary: "Recovering a hidden n-bit secret string deterministically in a single oracle query.", level: "Intermediate", targetHref: "/algorithms/bernstein-vazirani", targetLabel: "Run algorithm" },
  { num: 21, chapter: "Oracle & Period Algorithms", title: "Simon's Algorithm: Problem Definition (1/3)", formula: "f(x) = f(x ⊕ s)", summary: "Finding a hidden XOR period s with exponential query separation.", level: "Advanced", targetHref: "/algorithms", targetLabel: "View algorithms" },
  { num: 22, chapter: "Oracle & Period Algorithms", title: "Simon's Algorithm: Quantum Circuit (2/3)", formula: "y · s ≡ 0 (mod 2)", summary: "Sampling linear orthogonality constraints over GF(2) using Hadamard interference.", level: "Advanced", targetHref: "/algorithms", targetLabel: "View algorithms" },
  { num: 23, chapter: "Oracle & Period Algorithms", title: "Simon's Algorithm: Linear Solving (3/3)", formula: "Gaussian elimination mod 2", summary: "Reconstructing secret string s classically from n − 1 independent bitstring samples.", level: "Advanced", targetHref: "/algorithms", targetLabel: "View algorithms" },
  { num: 24, chapter: "Transforms & Search", title: "Quantum Fourier Transform Background (1/4)", formula: "ω = e^(2πi/N)", summary: "Roots of unity, periodicity, and DFT matrix structure as preparation for QFT.", level: "Intermediate", targetHref: "/algorithms/qft", targetLabel: "Open guide" },
  { num: 25, chapter: "Transforms & Search", title: "QFT Product Representation (2/4)", formula: "⊗ (|0⟩ + e^(2πi·0.xₖ…)|1⟩)/√2", summary: "Factoring the Fourier output state into a product of single-qubit phase states.", level: "Intermediate", targetHref: "/algorithms/qft", targetLabel: "Open guide" },
  { num: 26, chapter: "Transforms & Search", title: "Constructing the QFT Circuit (3/4)", formula: "O(n²) H + CP + SWAP gates", summary: "Step-by-step circuit synthesis and bit-order reversal for 2q and 3q QFT.", level: "Intermediate", targetHref: "/algorithms/qft", targetLabel: "Open guide" },
  { num: 27, chapter: "Transforms & Search", title: "Period Finding Algorithm (1/2)", formula: "f(x + r) = f(x)", summary: "Mapping periodic functions into sharp Fourier peaks spaced by N/r.", level: "Advanced", targetHref: "/algorithms/shor", targetLabel: "Open guide" },
  { num: 28, chapter: "Transforms & Search", title: "Period Finding Post-Processing (2/2)", formula: "Continued fractions → r", summary: "Handling non-power-of-two periods via rational approximation.", level: "Advanced", targetHref: "/algorithms/shor", targetLabel: "Open guide" },
  { num: 29, chapter: "Oracle & Period Algorithms", title: "Shor's Factoring Algorithm", formula: "gcd(aʳ/² ± 1, N)", summary: "Reducing integer factoring to period finding and assessing RSA implications.", level: "Advanced", targetHref: "/algorithms/shor", targetLabel: "Open guide" },
  { num: 30, chapter: "Transforms & Search", title: "Quantum Phase Estimation Example", formula: "U|ψ⟩ = e^(2πiφ)|ψ⟩", summary: "Controlled powers of U paired with inverse QFT to measure eigenphases.", level: "Intermediate", targetHref: "/algorithms/qpe", targetLabel: "Open guide" },
  { num: 31, chapter: "Oracle & Period Algorithms", title: "Order Finding Algorithm", formula: "aʳ ≡ 1 (mod N)", summary: "Applying QPE to modular multiplication unitaries to extract multiplicative orders.", level: "Advanced", targetHref: "/algorithms/shor", targetLabel: "Open guide" },
  { num: 32, chapter: "Transforms & Search", title: "Grover's Search: Bird's-Eye View", formula: "O(√N) amplitude amplification", summary: "Geometric rotation in the 2D plane spanned by good and bad superpositions.", level: "Beginner", targetHref: "/algorithms/grover-search", targetLabel: "Run algorithm" },
  { num: 33, chapter: "Transforms & Search", title: "Grover Circuit Design & Diffusion Operator", formula: "D = 2|s⟩⟨s| − I", summary: "Constructing phase-flip oracles and inversion-about-the-mean circuits.", level: "Intermediate", targetHref: "/algorithms/grover-search", targetLabel: "Run algorithm" },
  { num: 34, chapter: "Transforms & Search", title: "Grover Step-by-Step Worked Example", formula: "⌊(π/4)√N⌋ iterations", summary: "Tracking exact amplitudes for N=4 where 1 Grover step yields 100% probability.", level: "Intermediate", targetHref: "/algorithms/grover-search", targetLabel: "Run algorithm" },
  { num: 35, chapter: "Linear Algebra", title: "Properties of Unitary Matrices", formula: "U†U = UU† = I, ‖Uψ‖ = ‖ψ‖", summary: "Inner-product preservation, orthonormal columns, and reversibility of quantum gates.", level: "Intermediate", targetHref: "/learn/quantum-gates", targetLabel: "Open module" },
  { num: 36, chapter: "Linear Algebra", title: "Unitary Matrices Form a Multiplicative Group", formula: "U(n) closure, associativity, inverse", summary: "Why composing valid quantum gates always yields another valid reversible quantum gate.", level: "Intermediate", targetHref: "/learn/quantum-circuits", targetLabel: "Open module" },
  { num: 37, chapter: "Linear Algebra", title: "Eigenvalues of a Unitary Lie on the Unit Circle", formula: "λ = e^(iθ), |λ| = 1", summary: "Proof that every unitary eigenvalue has unit modulus: linking directly to QPE.", level: "Advanced", targetHref: "/algorithms/qpe", targetLabel: "Open guide" },
  { num: 38, chapter: "Linear Algebra", title: "Diagonalization by Unitary Similarity", formula: "A = U D U† (Spectral Theorem)", summary: "Normal/Hermitian operators diagonalize in orthonormal eigenbases defining observables.", level: "Advanced", targetHref: "/algorithms/vqe", targetLabel: "Open VQE" },
  { num: 39, chapter: "Linear Algebra", title: "Worked Example: Unitary Diagonalization", formula: "H = U · diag(+1, −1) · U†", summary: "Finding eigenvalues, normalized eigenvectors, and basis-change circuits explicitly.", level: "Advanced", targetHref: "/learn/quantum-state-notation", targetLabel: "Open module" },
];

export default function MaterialsPage() {
  const [query, setQuery] = useState("");
  const [chapter, setChapter] = useState("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STUDY_NOTES.filter((n) => {
      if (chapter !== "All" && n.chapter !== chapter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.summary.toLowerCase().includes(q) ||
        n.formula.toLowerCase().includes(q) ||
        n.chapter.toLowerCase().includes(q)
      );
    });
  }, [query, chapter]);

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-accent">
            Reference Study Notes · HTML Edition
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Course Study Notes ({STUDY_NOTES.length})
          </h1>
          <p className="max-w-2xl text-xs leading-relaxed text-ink-muted sm:text-sm">
            Structured revision sheets covering foundations through Shor&apos;s, Grover&apos;s, QFT, and unitary linear algebra: rendered natively in HTML + monospace math (no blank PDF iframes on mobile or desktop).
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter notes, formulas, topics…"
            aria-label="Search study notes"
            className="sci-input w-full py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Study note chapters">
        {CHAPTERS.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => setChapter(ch)}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
              chapter === ch
                ? "border-accent bg-accent-soft text-accent"
                : "border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink"
            }`}
          >
            {ch}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-md border border-dashed border-line-strong bg-surface p-8 text-center text-xs text-ink-muted">
          No study notes match &ldquo;{query}&rdquo;.
        </p>
      ) : (
        <section className="sci-panel divide-y divide-line overflow-hidden">
          {filtered.map((note) => (
            <article
              key={note.num}
              className="grid gap-3 px-4 py-3.5 transition hover:bg-subtle/60 md:grid-cols-[44px_minmax(0,1.4fr)_minmax(0,1fr)_auto] md:items-center md:gap-4"
            >
              <span className="font-mono text-xs text-ink-subtle">
                {String(note.num).padStart(2, "0")}
              </span>
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-medium text-ink">{note.title}</h2>
                  <span className="rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                    {note.level}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-ink-muted">{note.summary}</p>
              </div>
              <code className="block truncate rounded border border-line bg-canvas px-2.5 py-1 font-mono text-[11px] text-ink-muted">
                {note.formula}
              </code>
              <Link
                href={note.targetHref}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line-strong bg-surface px-2.5 py-1 text-xs font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {note.targetLabel}
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

"use client";

import MentorDrawer from "@/components/MentorDrawer";

export default function MentorPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
          QT Quantum Tutor
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
          Ask QT Tutor
        </h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          Step-by-step explanations grounded on real Circuit IR and Qiskit Aer outputs at Beginner, Intermediate, or Advanced depth across 5 languages. QT never fabricates unexecuted simulation results.
        </p>
      </header>
      <MentorDrawer defaultQuestion="Why does a qubit exist in superposition, and how does it differ from a classical coin?" />
    </div>
  );
}

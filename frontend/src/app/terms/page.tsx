import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Acceptable use, account responsibilities, educational content terms, and platform policies for QLearn AI.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">Legal</p>
        <h1 className="font-serif text-3xl font-semibold text-ink">Terms & Conditions</h1>
        <p className="text-xs text-ink-subtle">Effective date: December 29, 2026</p>
      </header>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">1. Educational Use</h2>
        <p>
          QLearn AI provides interactive quantum computing lessons, circuit simulations, code parsing, quizzes, and tutoring for educational and learning purposes. Quantum simulation outputs are produced using Qiskit Aer or the local browser fallback for circuits up to 4 qubits when offline.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">2. Account Responsibility</h2>
        <p>
          You are responsible for keeping your password and authenticator codes confidential and for activity occurring under your account. Do not attempt to bypass rate limits, probe restricted routes, escalate account privileges, or submit automated spam through public forms.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">3. Safe Code Lab Rules</h2>
        <p>
          Code Lab uses a strict abstract syntax tree (AST) parser allowing only supported quantum circuit instructions. Attempts to execute arbitrary code, system commands, or unsupported constructs are automatically rejected.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">4. Skill Passports and Verification</h2>
        <p>
          Quantum Skill Passport digests verify that a summary was generated from persisted records by the active QLearn AI server instance. They are learning records and do not represent an accredited university degree or government certification.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">5. Availability and Third-Party Services</h2>
        <p>
          QLearn AI relies on cloud hosting, database infrastructure, and optional third-party sign-in or email providers. Features may occasionally be updated or temporarily unavailable for maintenance. We may suspend accounts that abuse platform resources or violate these terms.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">6. Questions and Contact</h2>
        <p>
          Questions regarding these terms or platform usage can be submitted through the{" "}
          <Link href="/support" className="font-semibold text-accent underline">
            Support page
          </Link>
          .
        </p>
      </section>
    </article>
  );
}

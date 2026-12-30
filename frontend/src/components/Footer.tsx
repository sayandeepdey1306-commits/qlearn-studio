import Link from "next/link";
import { CookiePreferencesButton } from "@/components/CookieConsent";

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm space-y-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded border border-highlight-line bg-accent font-serif text-xs font-bold text-accent-fg">
              Q
            </span>
            <span className="font-serif text-base font-semibold text-ink">QLearn AI</span>
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">
            Interactive quantum computing learning platform powered by real Qiskit Aer simulation, AST-validated code parsing, and grounded tutoring.
          </p>
          <p className="text-[11px] text-ink-subtle">
            Copyright <span suppressHydrationWarning>{year}</span> QLearn AI. All rights reserved.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-10 gap-y-6 text-xs sm:grid-cols-3">
          <div className="space-y-2">
            <p className="font-semibold text-ink">Platform</p>
            <ul className="space-y-1.5 text-ink-muted">
              <li><Link href="/learn" className="hover:text-accent">Learning Modules</Link></li>
              <li><Link href="/circuit-lab" className="hover:text-accent">Circuit Lab</Link></li>
              <li><Link href="/code-lab" className="hover:text-accent">Code Lab</Link></li>
              <li><Link href="/algorithms" className="hover:text-accent">Algorithms</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-ink">Resources</p>
            <ul className="space-y-1.5 text-ink-muted">
              <li><Link href="/materials" className="hover:text-accent">Study Notes</Link></li>
              <li><Link href="/animations" className="hover:text-accent">Visual Labs</Link></li>
              <li><Link href="/quizzes" className="hover:text-accent">Quizzes</Link></li>
              <li><Link href="/impact" className="hover:text-accent">Telemetry</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-ink">Support & Legal</p>
            <ul className="space-y-1.5 text-ink-muted">
              <li><Link href="/support" className="hover:text-accent">Support</Link></li>
              <li><Link href="/requests" className="hover:text-accent">Submit Request</Link></li>
              <li><Link href="/privacy" className="hover:text-accent">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-accent">Terms & Conditions</Link></li>
              <li><CookiePreferencesButton /></li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}

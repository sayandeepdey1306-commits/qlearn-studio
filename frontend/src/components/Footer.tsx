import Link from "next/link";
import { CookiePreferencesButton } from "@/components/CookieConsent";

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-line bg-rail/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm space-y-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-accent/40 bg-accent text-xs font-bold text-accent-fg shadow-[0_0_12px_rgba(56,189,248,0.3)]">
              Q
            </span>
            <span className="text-sm font-semibold text-ink">QLearn AI</span>
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">
            Interactive quantum learning &amp; Qiskit Aer workbench powered by 3D Bloch visuals, AST-validated code parsing, and grounded QT tutoring.
          </p>
          <p className="font-mono text-[11px] text-ink-subtle">
            Copyright <span suppressHydrationWarning>{year}</span> QLearn AI. All rights reserved.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-10 gap-y-6 text-xs sm:grid-cols-3">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">Workbench</p>
            <ul className="space-y-1.5 text-ink-muted">
              <li><Link href="/overview" className="hover:text-accent">Overview</Link></li>
              <li><Link href="/circuit-lab" className="hover:text-accent">Circuit Lab</Link></li>
              <li><Link href="/code-lab" className="hover:text-accent">Code Lab</Link></li>
              <li><Link href="/impact-lab" className="hover:text-accent">QAOA Lab</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">Learn</p>
            <ul className="space-y-1.5 text-ink-muted">
              <li><Link href="/learn" className="hover:text-accent">Modules</Link></li>
              <li><Link href="/materials" className="hover:text-accent">Study Notes</Link></li>
              <li><Link href="/animations" className="hover:text-accent">Visual Labs</Link></li>
              <li><Link href="/quizzes" className="hover:text-accent">Quizzes</Link></li>
              <li><Link href="/impact" className="hover:text-accent">Telemetry</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">Support &amp; Legal</p>
            <ul className="space-y-1.5 text-ink-muted">
              <li><Link href="/support" className="hover:text-accent">Support</Link></li>
              <li><Link href="/requests" className="hover:text-accent">Submit Request</Link></li>
              <li><Link href="/privacy" className="hover:text-accent">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-accent">Terms &amp; Conditions</Link></li>
              <li><CookiePreferencesButton /></li>
              <li><Link href="/offline" className="hover:text-accent">Offline Guide</Link></li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}

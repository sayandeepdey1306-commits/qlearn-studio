import type { Metadata } from "next";
import Link from "next/link";
import { WifiOffIcon as WifiOff } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Offline Mode",
  description: "Offline cached learning pages and local browser simulation notice for QLearn AI.",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <div className="sci-panel mx-auto my-10 max-w-lg p-8 text-center">
      <WifiOff className="mx-auto h-8 w-8 text-ink-subtle" />
      <h1 className="mt-4 font-serif text-2xl font-semibold text-ink">You are currently offline</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">
        Cached pages such as the Home Page, Interactive Concept Animations, and Circuit Lab (≤4 qubits via the local browser Kraus fallback engine: not Qiskit Aer) remain accessible.
        Live Qiskit Aer simulation (5–8 qubits), account sync, Code Lab parsing, and QT API calls require a connection to the backend.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="sci-btn-primary px-4 py-2 text-xs">
          Back to Home
        </Link>
        <Link href="/animations" className="sci-btn-secondary px-4 py-2 text-xs">
          Open Animations
        </Link>
      </div>
    </div>
  );
}

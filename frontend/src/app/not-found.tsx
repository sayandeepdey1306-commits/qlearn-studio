import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <div className="sci-panel space-y-5 p-8">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
          Error 404
        </p>
        <h1 className="font-serif text-3xl font-semibold text-ink">Page not found</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          The page you requested does not exist or may have moved. Use the links below to return to QLearn AI.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/" className="sci-btn-primary px-4 py-2 text-sm">
            Return Home
          </Link>
          <Link href="/circuit-lab" className="sci-btn-secondary px-4 py-2 text-sm">
            Open Circuit Lab
          </Link>
          <Link href="/support" className="sci-btn-secondary px-4 py-2 text-sm">
            Contact Support
          </Link>
        </div>
      </div>
    </div>
  );
}

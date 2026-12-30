"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setNotice(null);
    setError(null);
    try {
      const res = await api.forgotPassword({ email, website });
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process password recovery request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="sci-panel space-y-5 p-7">
        <div className="space-y-1">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">Account Recovery</p>
          <h1 className="font-serif text-2xl font-semibold text-ink">Forgot Password</h1>
          <p className="text-xs leading-relaxed text-ink-muted">
            Enter your account email. When email delivery is configured on the server, we send a single-use verification code to your inbox. Verification codes are never displayed on screen.
          </p>
        </div>

        {notice && (
          <div className="space-y-2 rounded border border-ok/30 bg-ok-soft p-3 text-xs text-ok" role="status">
            <p>{notice}</p>
            <Link href={`/reset-password?email=${encodeURIComponent(email)}`} className="font-semibold underline">
              Enter your verification code
            </Link>
          </div>
        )}

        {error && (
          <div className="rounded border border-warn/30 bg-warn-soft p-3 text-xs text-warn" role="alert">
            <p>{error}</p>
            <Link href="/support" className="mt-1 inline-block font-semibold underline">
              Contact Support for manual assistance
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="hidden" aria-hidden="true">
            <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
          <div>
            <label htmlFor="fp-email" className="mb-1 block text-xs font-semibold text-ink">Email Address</label>
            <input
              id="fp-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
              placeholder="you@example.edu"
            />
          </div>
          <button type="submit" disabled={loading} className="sci-btn-primary w-full py-2.5 text-sm">
            {loading ? "Sending request..." : "Send Recovery Code"}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-ink-muted">
          <Link href="/auth" className="hover:text-accent">Back to Sign In</Link>
          <Link href="/reset-password" className="hover:text-accent">Already have a code?</Link>
          <Link href="/support" className="hover:text-accent">Need help?</Link>
        </div>
      </div>
    </div>
  );
}

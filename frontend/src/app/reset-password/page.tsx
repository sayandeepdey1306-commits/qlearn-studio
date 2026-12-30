"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";

function ResetPasswordForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qEmail = params.get("email");
    if (qEmail) setEmail(qEmail);
  }, [params]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setDone(null);
    setError(null);
    try {
      const res = await api.resetPassword({ email, code, new_password: newPassword });
      setDone(res.message);
      setCode("");
      setNewPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="sci-panel space-y-5 p-7">
        <div className="space-y-1">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">Account Recovery</p>
          <h1 className="font-serif text-2xl font-semibold text-ink">Reset Password</h1>
          <p className="text-xs leading-relaxed text-ink-muted">
            Enter the 6-digit single-use verification code delivered to your email along with your new password. All prior signed-in sessions are automatically revoked after reset.
          </p>
        </div>

        {done && (
          <div className="space-y-2 rounded border border-ok/30 bg-ok-soft p-3 text-xs text-ok" role="status">
            <p>{done}</p>
            <Link href="/auth" className="font-semibold underline">Proceed to Sign In</Link>
          </div>
        )}

        {error && (
          <p className="rounded border border-err/30 bg-err-soft p-3 text-xs text-err" role="alert">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="rp-email" className="mb-1 block text-xs font-semibold text-ink">Email Address</label>
            <input id="rp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="sci-input w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="rp-code" className="mb-1 block text-xs font-semibold text-ink">6-Digit Verification Code</label>
            <input
              id="rp-code"
              type="text"
              inputMode="numeric"
              required
              minLength={6}
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="sci-input w-full px-3 py-2 font-mono text-sm tracking-widest"
              placeholder="000000"
            />
          </div>
          <div>
            <label htmlFor="rp-pw" className="mb-1 block text-xs font-semibold text-ink">New Password</label>
            <input
              id="rp-pw"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
              placeholder="8 to 72 characters"
            />
          </div>
          <button type="submit" disabled={loading} className="sci-btn-primary w-full py-2.5 text-sm">
            {loading ? "Updating password..." : "Reset Password"}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-ink-muted">
          <Link href="/auth" className="hover:text-accent">Back to Sign In</Link>
          <Link href="/forgot-password" className="hover:text-accent">Request new code</Link>
          <Link href="/support" className="hover:text-accent">Contact Support</Link>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<p className="py-10 text-center text-sm text-ink-muted">Loading...</p>}>
      <ResetPasswordForm />
    </Suspense>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LockIcon } from "@/components/Icons";
import { api, saveAuth } from "@/lib/api";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminLogin({
        email,
        password,
        totp_code: totpCode.trim() || undefined,
      });
      saveAuth(res.access_token, res.user);
      router.push("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Administrator authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="sci-panel space-y-5 p-7">
        <div className="space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded border border-highlight-line bg-highlight text-accent">
            <LockIcon className="h-5 w-5" />
          </div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
            Restricted Access
          </p>
          <h1 className="font-serif text-2xl font-semibold text-ink">Administrator Sign In</h1>
          <p className="text-xs leading-relaxed text-ink-muted">
            Public registration as an administrator is disabled. Access is enforced strictly by server-side role verification and logged in the administrative audit trail.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="mb-1 block text-xs font-semibold text-ink">
              Administrator Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="mb-1 block text-xs font-semibold text-ink">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="admin-totp" className="mb-1 block text-xs font-semibold text-ink">
              Authenticator Code (if MFA enabled)
            </label>
            <input
              id="admin-totp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="sci-input w-full px-3 py-2 font-mono text-sm tracking-widest"
              placeholder="Optional 6-digit code"
            />
          </div>

          {error && (
            <p className="rounded border border-err/30 bg-err-soft px-3 py-2 text-xs text-err" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="sci-btn-primary w-full py-2.5 text-sm">
            {loading ? "Verifying..." : "Sign In to Admin Console"}
          </button>
        </form>

        <div className="border-t border-line pt-3 text-center text-xs text-ink-muted">
          <Link href="/auth" className="hover:text-accent">Learner or faculty sign in</Link>
        </div>
      </div>
    </div>
  );
}

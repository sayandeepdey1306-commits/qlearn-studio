"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, saveAuth } from "@/lib/api";

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [providers, setProviders] = useState<{ google: boolean; github: boolean; email_recovery: boolean } | null>(null);

  useEffect(() => {
    if (searchParams.get("mode") === "register") {
      setMode("register");
    }
    const oauthErr = searchParams.get("oauth_error");
    if (oauthErr) {
      setError(`External sign-in could not be completed (${oauthErr.replace(/_/g, " ")}).`);
    }
    api
      .getOAuthProviders()
      .then(setProviders)
      .catch(() => setProviders({ google: false, github: false, email_recovery: false }));
  }, [searchParams]);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [learnerLevel, setLearnerLevel] = useState("beginner");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res =
        mode === "register"
          ? await api.register({ email, full_name: fullName, password, learner_level: learnerLevel, website })
          : await api.login({ email, password });
      saveAuth(res.access_token, res.user);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="sci-panel p-8">
        <div className="mb-6 space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
            QLearn AI Account
          </p>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
            {mode === "login" ? "Sign in to QLearn AI" : "Create your account"}
          </h1>
          <p className="text-xs leading-relaxed text-ink-muted">
            Save circuits, track completed modules, and record verified quiz scores.
          </p>
        </div>

        {/* Real OAuth 2.0 PKCE buttons (never simulated, no unconfigured flash while loading) */}
        <div className="mb-5 space-y-2">
          {providers === null ? (
            <p className="py-2 text-center text-xs text-ink-subtle">Checking sign-in providers...</p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {providers.google ? (
                  <a
                    href={`/api/v1/auth/oauth/google/start?mode=${mode}`}
                    className="sci-btn-secondary py-2 text-xs"
                  >
                    Continue with Google
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="Requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the backend"
                    className="sci-btn-secondary py-2 text-xs"
                  >
                    Google (unconfigured)
                  </button>
                )}
                {providers.github ? (
                  <a
                    href={`/api/v1/auth/oauth/github/start?mode=${mode}`}
                    className="sci-btn-secondary py-2 text-xs"
                  >
                    Continue with GitHub
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="Requires GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET on the backend"
                    className="sci-btn-secondary py-2 text-xs"
                  >
                    GitHub (unconfigured)
                  </button>
                )}
              </div>
              {!providers.google && !providers.github && (
                <p className="text-[11px] text-ink-subtle">
                  Google and GitHub sign-in activate automatically once OAuth credentials are added to server environment variables.
                </p>
              )}
            </>
          )}
        </div>

        <div className="mb-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-ink-subtle">
          <span className="h-px flex-1 bg-line" />
          <span>or with email</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <div className="mb-5 grid grid-cols-2 rounded border border-line bg-subtle p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded py-1.5 transition ${
              mode === "login" ? "bg-surface text-accent shadow-sm" : "text-ink-muted hover:text-ink"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`rounded py-1.5 transition ${
              mode === "register" ? "bg-surface text-accent shadow-sm" : "text-ink-muted hover:text-ink"
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div className="hidden" aria-hidden="true">
              <label htmlFor="auth-website">Website</label>
              <input id="auth-website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>
          )}

          {mode === "register" && (
            <div>
              <label htmlFor="auth-full-name" className="mb-1 block text-xs font-semibold text-ink">
                Full Name
              </label>
              <input
                id="auth-full-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="sci-input w-full px-3 py-2 text-sm"
                placeholder="Your full name"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-semibold text-ink">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
              placeholder="name@institution.edu"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="auth-password" className="block text-xs font-semibold text-ink">
                Password
              </label>
              {mode === "login" && (
                <Link href="/forgot-password" className="text-[11px] font-medium text-accent hover:underline">
                  Forgot password?
                </Link>
              )}
            </div>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
              placeholder="8 to 72 characters"
            />
          </div>

          {mode === "register" && (
            <div>
              <label htmlFor="auth-level" className="mb-1 block text-xs font-semibold text-ink">
                Starting Level
              </label>
              <select
                id="auth-level"
                value={learnerLevel}
                onChange={(e) => setLearnerLevel(e.target.value)}
                className="sci-input w-full px-3 py-2 text-sm"
              >
                <option value="beginner">Beginner (New to Quantum)</option>
                <option value="intermediate">Intermediate (Knows Qubits & Gates)</option>
                <option value="advanced">Advanced (Algorithms & Linear Algebra)</option>
              </select>
            </div>
          )}

          {error && (
            <p className="rounded border border-err/30 bg-err-soft px-3 py-2 text-xs text-err" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="sci-btn-primary w-full py-2.5 text-sm">
            {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[11px] text-ink-subtle">
          <Link href="/admin/login" className="hover:text-accent">Administrator sign in</Link>
          <Link href="/support" className="hover:text-accent">Need help?</Link>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<p className="py-10 text-center text-sm text-ink-muted">Loading authentication...</p>}>
      <AuthPageContent />
    </Suspense>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How QLearn AI handles account data, cookies, activity timestamps, OAuth providers, and database storage.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">Legal</p>
        <h1 className="font-serif text-3xl font-semibold text-ink">Privacy Policy</h1>
        <p className="text-xs text-ink-subtle">Effective date: December 29, 2026</p>
      </header>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">1. Information We Store</h2>
        <p>
          When you create a QLearn AI account, we store your name, email address, bcrypt-hashed password, selected learning level, role, and account status. We also store your learning activity inside the platform: saved quantum circuits, completed lessons, quiz attempts, challenge attempts, simulation records, and mentor conversations associated with your account.
        </p>
        <p>
          If you submit a Support message or Platform Request, we store the name, email address, category or type, subject, and message contents so authorized administrators can respond and record status history.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">2. Activity Status and Presence</h2>
        <p>
          To help authorized platform administrators monitor active accounts and keep the platform reliable, QLearn AI records a throttled <code className="rounded bg-subtle px-1 py-0.5 text-xs text-ink">last_active_at</code> timestamp when signed-in users actively view the site (updated at most once every 90 seconds server-side). Individual activity status is restricted to authorized administrators and is never publicly listed.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">3. OAuth Sign-In (Google and GitHub)</h2>
        <p>
          When Google or GitHub sign-in is enabled on a deployment, QLearn AI requests only your basic profile name, provider account identifier, and verified email address using OAuth 2.0 with PKCE. We never receive or store your third-party password.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">4. Cookies and Optional Analytics</h2>
        <p>
          QLearn AI uses an essential HttpOnly <code className="rounded bg-subtle px-1 py-0.5 text-xs text-ink">qlearn_session</code> cookie to maintain your signed-in session and enforce origin checks against cross-site request forgery. Optional non-identifying feature usage events (event name and page path only, without IP addresses or emails) are only recorded if you accept optional analytics in the cookie banner.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">5. Infrastructure and Security</h2>
        <p>
          The live application is hosted on Vercel and stores relational records in Neon PostgreSQL over TLS-encrypted connections. Sensitive tokens and password recovery verification codes are hashed server-side and are never returned in API responses or displayed on screen. Administrative actions are logged in a redacted audit trail.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">6. Your Choices and Requests</h2>
        <p>
          Your Quantum Skill Passport is private by default and becomes publicly readable only if you explicitly enable sharing from your Dashboard. To request account correction, data review, or deletion, please contact us through the{" "}
          <Link href="/support" className="font-semibold text-accent underline">
            Support page
          </Link>
          .
        </p>
      </section>
    </article>
  );
}

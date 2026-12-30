"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api, getStoredUser } from "@/lib/api";

type MyTicket = Awaited<ReturnType<typeof api.getMySupportTickets>>["tickets"][number];

function ticketBadge(status: string) {
  if (status === "resolved" || status === "closed") return "border-ok/30 bg-ok-soft text-ok";
  if (status === "in_progress") return "border-highlight-line bg-highlight text-highlight-ink";
  return "border-line bg-subtle text-ink-muted";
}

export default function SupportPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState("general");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketRef, setTicketRef] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [myTickets, setMyTickets] = useState<MyTicket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);

  const loadMine = useCallback(async () => {
    const cached = getStoredUser();
    if (!cached) {
      setSignedIn(false);
      setMyTickets([]);
      return;
    }
    setSignedIn(true);
    setTicketsLoading(true);
    try {
      const res = await api.getMySupportTickets();
      setMyTickets(res.tickets);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSignedIn(false);
        setMyTickets([]);
      }
    } finally {
      setTicketsLoading(false);
    }
  }, []);

  useEffect(() => {
    const syncAuth = () => {
      const user = getStoredUser();
      if (user) {
        setName((prev) => prev || user.full_name || "");
        setEmail((prev) => prev || user.email || "");
      }
      void loadMine();
    };
    syncAuth();
    window.addEventListener("qlearn-auth-changed", syncAuth);
    return () => window.removeEventListener("qlearn-auth-changed", syncAuth);
  }, [loadMine]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setTicketRef(null);
    try {
      const res = await api.submitSupport({ name, email, category, subject, message, website });
      setTicketRef(res.ticket_ref);
      setSubject("");
      setMessage("");
      if (signedIn) {
        await loadMine();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your support message.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">Support</p>
        <h1 className="font-serif text-3xl font-semibold text-ink">Contact Support</h1>
        <p className="text-sm text-ink-muted">
          Report a technical issue, ask about a learning module, or request account assistance. Every message is stored securely and reviewed by an administrator.
        </p>
      </header>

      {ticketRef && (
        <div className="rounded-lg border border-ok/30 bg-ok-soft p-4 text-sm text-ok" role="status">
          <p className="font-semibold">Support ticket received (Reference: {ticketRef})</p>
          <p className="mt-1 text-xs">
            Your message has been saved to the QLearn AI database. An administrator will review it in the Support queue.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="sci-panel space-y-4 p-6">
        <div className="hidden" aria-hidden="true">
          <label htmlFor="support-website">Website</label>
          <input id="support-website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="support-name" className="mb-1 block text-xs font-semibold text-ink">Full Name</label>
            <input
              id="support-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
              placeholder="Your name"
            />
          </div>
          <div>
            <label htmlFor="support-email" className="mb-1 block text-xs font-semibold text-ink">Email Address</label>
            <input
              id="support-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
              placeholder="you@example.edu"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="support-category" className="mb-1 block text-xs font-semibold text-ink">Category</label>
            <select
              id="support-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
            >
              <option value="general">General Question</option>
              <option value="technical">Technical Issue</option>
              <option value="account">Account or Sign-In</option>
              <option value="curriculum">Learning Content</option>
              <option value="bug">Bug Report</option>
              <option value="privacy">Privacy or Data Request</option>
            </select>
          </div>
          <div>
            <label htmlFor="support-subject" className="mb-1 block text-xs font-semibold text-ink">Subject</label>
            <input
              id="support-subject"
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
              placeholder="Brief summary"
            />
          </div>
        </div>

        <div>
          <label htmlFor="support-message" className="mb-1 block text-xs font-semibold text-ink">Message</label>
          <textarea
            id="support-message"
            required
            minLength={10}
            maxLength={4000}
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="sci-input w-full px-3 py-2 text-sm"
            placeholder="Describe what happened or how we can help..."
          />
        </div>

        {error && (
          <p className="rounded border border-err/30 bg-err-soft px-3 py-2 text-xs text-err" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Link href="/requests" className="text-xs font-medium text-accent hover:underline">
            Need faculty verification or pilot access? Submit a request
          </Link>
          <button type="submit" disabled={submitting} className="sci-btn-primary px-5 py-2 text-sm">
            {submitting ? "Submitting..." : "Submit Support Ticket"}
          </button>
        </div>
      </form>

      <section className="sci-panel space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold text-ink">My Support Tickets</h2>
          {signedIn && (
            <button type="button" onClick={() => void loadMine()} className="text-xs font-medium text-accent hover:underline">
              Refresh
            </button>
          )}
        </div>
        {!signedIn ? (
          <p className="text-xs text-ink-muted">
            <Link href="/auth" className="font-medium text-accent hover:underline">Sign in</Link> before submitting to track administrator status updates here.
          </p>
        ) : ticketsLoading ? (
          <p className="text-xs text-ink-subtle">Loading your tickets...</p>
        ) : myTickets.length === 0 ? (
          <p className="text-xs text-ink-subtle">You have not submitted any support tickets while signed in yet.</p>
        ) : (
          <div className="divide-y divide-line text-xs">
            {myTickets.map((t) => (
              <div key={t.id} className="space-y-1 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-ink">{t.subject}</p>
                  <span className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${ticketBadge(t.status)}`}>
                    {t.status.replace("_", " ")}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-ink-subtle">
                  Ref {t.ref} · {t.category} · {t.created_at ? new Date(t.created_at).toLocaleString() : ""}
                </p>
                <p className="text-ink-muted">{t.message}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

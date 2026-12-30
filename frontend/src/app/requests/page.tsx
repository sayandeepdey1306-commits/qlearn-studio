"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api, getStoredUser } from "@/lib/api";

type MyRequest = Awaited<ReturnType<typeof api.getMyRequests>>["requests"][number];

function requestBadge(status: string) {
  if (status === "approved" || status === "resolved") return "border-ok/30 bg-ok-soft text-ok";
  if (status === "rejected") return "border-err/30 bg-err-soft text-err";
  if (status === "under_review") return "border-highlight-line bg-highlight text-highlight-ink";
  return "border-line bg-subtle text-ink-muted";
}

export default function RequestsPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [requestType, setRequestType] = useState("faculty_verification");
  const [priority, setPriority] = useState("normal");
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestRef, setRequestRef] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [myRequests, setMyRequests] = useState<MyRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);

  const loadMine = useCallback(async () => {
    const cached = getStoredUser();
    if (!cached) {
      setSignedIn(false);
      setMyRequests([]);
      return;
    }
    setSignedIn(true);
    setRequestsLoading(true);
    try {
      const res = await api.getMyRequests();
      setMyRequests(res.requests);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSignedIn(false);
        setMyRequests([]);
      }
    } finally {
      setRequestsLoading(false);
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
    setRequestRef(null);
    try {
      const res = await api.submitRequest({
        requester_name: name,
        requester_email: email,
        request_type: requestType,
        priority,
        subject,
        details,
        website,
      });
      setRequestRef(res.request_ref);
      setSubject("");
      setDetails("");
      if (signedIn) {
        await loadMine();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">Requests</p>
        <h1 className="font-serif text-3xl font-semibold text-ink">Submit a Platform Request</h1>
        <p className="text-sm text-ink-muted">
          Submit a request for faculty verification, an institutional cohort pilot, account assistance, or a feature proposal. Administrative review and management take place inside the restricted Admin Console, and signed-in requesters can track status updates below.
        </p>
      </header>

      {requestRef && (
        <div className="rounded-lg border border-ok/30 bg-ok-soft p-4 text-sm text-ok" role="status">
          <p className="font-semibold">Request submitted (Reference: {requestRef})</p>
          <p className="mt-1 text-xs">
            Your request is now queued with status Pending for administrator review.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="sci-panel space-y-4 p-6">
        <div className="hidden" aria-hidden="true">
          <label htmlFor="req-website">Website</label>
          <input id="req-website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="req-name" className="mb-1 block text-xs font-semibold text-ink">Your Name</label>
            <input
              id="req-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="req-email" className="mb-1 block text-xs font-semibold text-ink">Email Address</label>
            <input
              id="req-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="req-type" className="mb-1 block text-xs font-semibold text-ink">Request Type</label>
            <select
              id="req-type"
              value={requestType}
              onChange={(e) => setRequestType(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
            >
              <option value="faculty_verification">Faculty Verification</option>
              <option value="institutional_pilot">Institutional Cohort Pilot</option>
              <option value="account_assistance">Account Assistance</option>
              <option value="feature_request">Feature Request</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label htmlFor="req-priority" className="mb-1 block text-xs font-semibold text-ink">Priority</label>
            <select
              id="req-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="sci-input w-full px-3 py-2 text-sm"
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        <div>
            <label htmlFor="req-subject" className="mb-1 block text-xs font-semibold text-ink">Subject</label>
          <input
            id="req-subject"
            type="text"
            required
            minLength={3}
            maxLength={200}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="sci-input w-full px-3 py-2 text-sm"
            placeholder="Brief title for your request"
          />
        </div>

        <div>
          <label htmlFor="req-details" className="mb-1 block text-xs font-semibold text-ink">Details</label>
          <textarea
            id="req-details"
            required
            minLength={10}
            maxLength={4000}
            rows={5}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="sci-input w-full px-3 py-2 text-sm"
            placeholder="Provide institution, cohort, or request details..."
          />
        </div>

        {error && (
          <p className="rounded border border-err/30 bg-err-soft px-3 py-2 text-xs text-err" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Link href="/support" className="text-xs font-medium text-accent hover:underline">
            General help or bug report? Open Support
          </Link>
          <button type="submit" disabled={submitting} className="sci-btn-primary px-5 py-2 text-sm">
            {submitting ? "Submitting..." : "Submit Request"}
          </button>
        </div>
      </form>

      <section className="sci-panel space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold text-ink">My Submitted Requests</h2>
          {signedIn && (
            <button type="button" onClick={() => void loadMine()} className="text-xs font-medium text-accent hover:underline">
              Refresh
            </button>
          )}
        </div>
        {!signedIn ? (
          <p className="text-xs text-ink-muted">
            <Link href="/auth" className="font-medium text-accent hover:underline">Sign in</Link> before submitting to see live status updates and review history here.
          </p>
        ) : requestsLoading ? (
          <p className="text-xs text-ink-subtle">Loading your requests...</p>
        ) : myRequests.length === 0 ? (
          <p className="text-xs text-ink-subtle">You have not submitted any requests while signed in yet.</p>
        ) : (
          <div className="divide-y divide-line text-xs">
            {myRequests.map((r) => (
              <div key={r.id} className="space-y-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-ink">{r.subject}</p>
                  <span className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${requestBadge(r.status)}`}>
                    {r.status.replace("_", " ")}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-ink-subtle">
                  Ref {r.ref} · {r.request_type.replace(/_/g, " ")} · priority: {r.priority}
                  {r.created_at ? ` · ${new Date(r.created_at).toLocaleString()}` : ""}
                </p>
                <p className="text-ink-muted">{r.details}</p>
                {r.history.length > 0 && (
                  <ul className="space-y-0.5 rounded border border-line bg-subtle p-2 text-[11px] text-ink-muted">
                    {r.history.map((h) => (
                      <li key={h.id}>
                        <span className="font-mono text-ink-subtle">{h.from_status ? h.from_status.replace("_", " ") : "new"}</span>
                        {" → "}
                        <strong className="text-ink">{h.to_status.replace("_", " ")}</strong>
                        {h.note ? `: ${h.note}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

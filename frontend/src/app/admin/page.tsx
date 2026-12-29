"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LockIcon } from "@/components/Icons";
import { ApiError, api } from "@/lib/api";

type Tab = "overview" | "users" | "faculty" | "requests" | "support" | "announcements" | "audit" | "security";

function presenceBadge(p: "online" | "recently_active" | "offline") {
  if (p === "online") return "border-ok/30 bg-ok-soft text-ok";
  if (p === "recently_active") return "border-highlight-line bg-highlight text-highlight-ink";
  return "border-line bg-subtle text-ink-subtle";
}

function presenceLabel(p: "online" | "recently_active" | "offline") {
  if (p === "online") return "Online";
  if (p === "recently_active") return "Recently active";
  return "Offline";
}

export default function AdminConsolePage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<Awaited<ReturnType<typeof api.adminOverview>> | null>(null);
  const [users, setUsers] = useState<Awaited<ReturnType<typeof api.adminUsers>>["users"]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [faculty, setFaculty] = useState<Awaited<ReturnType<typeof api.adminFaculty>>["faculty"]>([]);
  const [requests, setRequests] = useState<Awaited<ReturnType<typeof api.adminRequests>>["requests"]>([]);
  const [reqFilter, setReqFilter] = useState("");
  const [reqSearch, setReqSearch] = useState("");
  const [reqSort, setReqSort] = useState("newest");
  const [reqDetail, setReqDetail] = useState<Awaited<ReturnType<typeof api.adminRequestDetail>> | null>(null);
  const [reqNote, setReqNote] = useState("");
  const [tickets, setTickets] = useState<Awaited<ReturnType<typeof api.adminSupport>>["tickets"]>([]);
  const [announcements, setAnnouncements] = useState<Awaited<ReturnType<typeof api.adminAnnouncements>>["announcements"]>([]);
  const [logs, setLogs] = useState<Awaited<ReturnType<typeof api.adminAuditLogs>>["logs"]>([]);

  const [annForm, setAnnForm] = useState({ title: "", content: "", category: "info", priority: 1, status: "draft", scheduled_for: "", expires_at: "" });
  const [mfaSecret, setMfaSecret] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setAuthError(null);
    setLoadError(null);
    try {
      const ov = await api.adminOverview();
      setOverview(ov);
      const [uRes, fRes, rRes, sRes, aRes, lRes] = await Promise.all([
        api.adminUsers({ q: userSearch }),
        api.adminFaculty(),
        api.adminRequests({ q: reqSearch, status: reqFilter, sort: reqSort }),
        api.adminSupport(),
        api.adminAnnouncements(),
        api.adminAuditLogs(),
      ]);
      setUsers(uRes.users);
      setFaculty(fRes.faculty);
      setRequests(rRes.requests);
      setTickets(sRes.tickets);
      setAnnouncements(aRes.announcements);
      setLogs(lRes.logs);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setAuthError(err.message);
      } else {
        setLoadError(err instanceof Error ? err.message : "Failed to load admin console.");
      }
    } finally {
      setLoading(false);
    }
  }, [reqFilter, reqSearch, reqSort, userSearch]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (authError) {
    return (
      <div className="mx-auto max-w-md py-12">
        <div className="sci-panel space-y-4 p-7 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded border border-highlight-line bg-highlight text-accent">
            <LockIcon className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-ink">Administrator Access Required</h1>
          <p className="text-sm text-ink-muted">{authError}</p>
          <Link href="/admin/login" className="sci-btn-primary w-full py-2.5 text-sm">
            Go to Administrator Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">Governance</p>
          <h1 className="font-serif text-3xl font-semibold text-ink">Administrator Console</h1>
          <p className="text-sm text-ink-muted">Real database-backed users, faculty verification, requests, support, announcements, and audit logs.</p>
        </div>
        <button type="button" onClick={refresh} className="sci-btn-secondary px-3 py-1.5 text-xs">
          Refresh Data
        </button>
      </header>

      {loadError && (
        <div className="rounded border border-err/30 bg-err-soft p-3 text-xs text-err" role="alert">{loadError}</div>
      )}
      {actionMsg && (
        <div className="rounded border border-ok/30 bg-ok-soft p-3 text-xs text-ok" role="status">{actionMsg}</div>
      )}

      <nav className="flex flex-wrap gap-1 border-b border-line pb-2" aria-label="Admin sections">
        {(
          [
            ["overview", "Overview"],
            ["users", `Users & Activity (${users.length})`],
            ["faculty", `Faculty (${faculty.length})`],
            ["requests", `Requests (${requests.length})`],
            ["support", `Support (${tickets.length})`],
            ["announcements", `Announcements (${announcements.length})`],
            ["audit", "Audit Log"],
            ["security", "Security & MFA"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setActionMsg(null);
            }}
            className={`rounded px-3 py-1.5 text-xs font-semibold transition ${
              tab === id ? "bg-accent text-accent-fg" : "text-ink-muted hover:bg-subtle hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {loading && !overview ? (
        <p className="text-sm text-ink-muted">Loading live administrative data...</p>
      ) : null}

      {tab === "overview" && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { k: "Total Users", v: overview.counts.total_users },
              { k: "Online Now (5m)", v: overview.counts.online_now },
              { k: "Verified Faculty", v: `${overview.counts.faculty_verified} / ${overview.counts.faculty_total}` },
              { k: "Pending Requests", v: overview.counts.pending_requests },
              { k: "Open Support", v: overview.counts.open_support_tickets },
            ].map((item) => (
              <div key={item.k} className="sci-panel p-4">
                <p className="text-xs text-ink-subtle">{item.k}</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-accent">{item.v}</p>
              </div>
            ))}
          </div>

          <div className="sci-panel overflow-hidden">
            <div className="border-b border-line px-4 py-3">
              <h2 className="font-serif text-base font-semibold text-ink">Recent Administrative Actions</h2>
            </div>
            {overview.recent_audit.length === 0 ? (
              <p className="p-4 text-xs text-ink-subtle">No administrative events logged yet.</p>
            ) : (
              <div className="divide-y divide-line text-xs">
                {overview.recent_audit.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                    <span><strong className="text-ink">{l.action}</strong> on {l.target_type} by {l.actor_email || "unknown"}</span>
                    <span className="font-mono text-ink-subtle">{l.outcome} · {l.created_at ? new Date(l.created_at).toLocaleString() : ""}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search name or email..."
              className="sci-input w-full max-w-xs px-3 py-1.5 text-xs"
            />
            <button type="button" onClick={refresh} className="sci-btn-secondary px-3 py-1.5 text-xs">Search</button>
          </div>
          <div className="sci-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-subtle text-[11px] uppercase tracking-wider text-ink-subtle">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Presence</th>
                  <th className="px-4 py-2.5">Activity</th>
                  <th className="px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-ink">{u.full_name}</p>
                      <p className="text-[11px] text-ink-subtle">{u.email}</p>
                    </td>
                    <td className="px-4 py-2.5 font-mono">{u.role}</td>
                    <td className="px-4 py-2.5 font-mono">{u.account_status}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${presenceBadge(u.presence)}`}>
                        {presenceLabel(u.presence)}
                      </span>
                      <p className="mt-0.5 text-[10px] text-ink-subtle">
                        {u.last_active_at ? new Date(u.last_active_at).toLocaleString() : "Never recorded"}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-ink-muted">
                      {u.activity_summary.lessons_completed}L / {u.activity_summary.quiz_attempts}Q / {u.activity_summary.saved_circuits}C
                    </td>
                    <td className="px-4 py-2.5">
                      <select
                        aria-label={`Change status for ${u.email}`}
                        value={u.account_status}
                        onChange={async (e) => {
                          try {
                            await api.adminUpdateUser(u.id, { account_status: e.target.value });
                            setActionMsg(`Updated account status for ${u.email}.`);
                            await refresh();
                          } catch (err) {
                            setLoadError(err instanceof Error ? err.message : "Update failed.");
                          }
                        }}
                        className="sci-input px-2 py-1 text-[11px]"
                      >
                        <option value="active">active</option>
                        <option value="suspended">suspended</option>
                        <option value="disabled">disabled</option>
                      </select>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-subtle">No matching users found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "faculty" && (
        <div className="sci-panel overflow-x-auto">
          {faculty.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-subtle">No faculty accounts exist in the database.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-subtle text-[11px] uppercase tracking-wider text-ink-subtle">
                <tr>
                  <th className="px-4 py-2.5">Faculty Member</th>
                  <th className="px-4 py-2.5">Verification</th>
                  <th className="px-4 py-2.5">Presence</th>
                  <th className="px-4 py-2.5">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {faculty.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-ink">
                        {f.full_name}{" "}
                        {f.duplicate_name_warning && (
                          <span className="ml-1 rounded border border-warn/30 bg-warn-soft px-1.5 py-0.5 text-[10px] text-warn">
                            Duplicate name
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-ink-subtle">{f.email}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      {f.faculty_verified ? "Verified" : f.faculty_flagged ? "Flagged for review" : "Unverified"}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${presenceBadge(f.presence)}`}>
                        {presenceLabel(f.presence)}
                      </span>
                    </td>
                    <td className="flex flex-wrap gap-1.5 px-4 py-2.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminUpdateUser(f.id, { faculty_verified: !f.faculty_verified });
                          setActionMsg(`Updated verification for ${f.full_name}.`);
                          await refresh();
                        }}
                        className="sci-btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        {f.faculty_verified ? "Unverify" : "Verify"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminUpdateUser(f.id, { faculty_flagged: !f.faculty_flagged });
                          setActionMsg(`Updated review flag for ${f.full_name}.`);
                          await refresh();
                        }}
                        className="sci-btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        {f.faculty_flagged ? "Clear flag" : "Flag"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "requests" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input type="search" value={reqSearch} onChange={(e) => setReqSearch(e.target.value)} placeholder="Search requests..." className="sci-input px-3 py-1.5 text-xs" />
            <select value={reqFilter} onChange={(e) => setReqFilter(e.target.value)} className="sci-input px-3 py-1.5 text-xs">
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="resolved">Resolved</option>
            </select>
            <select value={reqSort} onChange={(e) => setReqSort(e.target.value)} className="sci-input px-3 py-1.5 text-xs">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <button type="button" onClick={refresh} className="sci-btn-secondary px-3 py-1.5 text-xs">Apply</button>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <div className="sci-panel divide-y divide-line lg:col-span-7">
              {requests.length === 0 ? (
                <p className="p-6 text-center text-sm text-ink-subtle">No requests submitted yet.</p>
              ) : (
                requests.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={async () => {
                      const d = await api.adminRequestDetail(r.id);
                      setReqDetail(d);
                      setReqNote(d.request.internal_notes || "");
                    }}
                    className="flex w-full items-start justify-between gap-3 p-4 text-left text-xs hover:bg-subtle"
                  >
                    <div>
                      <p className="font-semibold text-ink">{r.subject}</p>
                      <p className="text-[11px] text-ink-subtle">{r.ref} · {r.requester_name} ({r.requester_email}) · {r.request_type}</p>
                    </div>
                    <span className="shrink-0 rounded border border-line bg-subtle px-2 py-0.5 font-mono text-[10px] uppercase">{r.status}</span>
                  </button>
                ))
              )}
            </div>

            <div className="sci-panel p-4 lg:col-span-5">
              {!reqDetail ? (
                <p className="text-xs text-ink-subtle">Select a request to inspect details, update status, and view history.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div>
                    <p className="font-mono text-[10px] text-accent">{reqDetail.request.ref}</p>
                    <h3 className="font-serif text-base font-semibold text-ink">{reqDetail.request.subject}</h3>
                    <p className="mt-1 text-ink-muted">{reqDetail.request.details}</p>
                  </div>
                  <label className="block space-y-1">
                    <span className="font-semibold text-ink">Internal notes</span>
                    <textarea value={reqNote} onChange={(e) => setReqNote(e.target.value)} rows={3} className="sci-input w-full px-2.5 py-1.5 text-xs" />
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(["under_review", "approved", "rejected", "resolved"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={async () => {
                          await api.adminUpdateRequest(reqDetail.request.id, { status: st, internal_notes: reqNote, history_note: `Set to ${st}.` });
                          setActionMsg(`Request ${reqDetail.request.ref} updated to ${st}.`);
                          setReqDetail(await api.adminRequestDetail(reqDetail.request.id));
                          await refresh();
                        }}
                        className={st === "approved" ? "sci-btn-primary px-2.5 py-1 text-[11px]" : "sci-btn-secondary px-2.5 py-1 text-[11px]"}
                      >
                        {st.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-line pt-2">
                    <p className="mb-1 font-semibold text-ink">History</p>
                    <ul className="space-y-1 text-[11px] text-ink-muted">
                      {reqDetail.history.map((h) => (
                        <li key={h.id}>{h.from_status || "new"} to <strong>{h.to_status}</strong>: {h.note}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "support" && (
        <div className="sci-panel divide-y divide-line">
          {tickets.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-subtle">No support tickets have been submitted yet.</p>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="space-y-2 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">{t.subject}</p>
                    <p className="text-[11px] text-ink-subtle">{t.ref} · {t.name} ({t.email}) · {t.category}</p>
                  </div>
                  <select
                    value={t.status}
                    onChange={async (e) => {
                      await api.adminUpdateSupport(t.id, { status: e.target.value });
                      setActionMsg(`Ticket ${t.ref} updated to ${e.target.value}.`);
                      await refresh();
                    }}
                    className="sci-input px-2 py-1 text-[11px]"
                  >
                    <option value="open">open</option>
                    <option value="in_progress">in_progress</option>
                    <option value="resolved">resolved</option>
                    <option value="closed">closed</option>
                  </select>
                </div>
                <p className="text-ink-muted">{t.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "announcements" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.adminCreateAnnouncement({
                title: annForm.title,
                content: annForm.content,
                category: annForm.category,
                priority: Number(annForm.priority),
                status: annForm.status,
                scheduled_for: annForm.scheduled_for || undefined,
                expires_at: annForm.expires_at || undefined,
              });
              setAnnForm({ title: "", content: "", category: "info", priority: 1, status: "draft", scheduled_for: "", expires_at: "" });
              setActionMsg("Announcement saved.");
              await refresh();
            }}
            className="sci-panel space-y-3 p-4 text-xs lg:col-span-5"
          >
            <h2 className="font-serif text-base font-semibold text-ink">Create Announcement</h2>
            <input required value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} placeholder="Title" className="sci-input w-full px-3 py-1.5 text-xs" />
            <textarea required rows={3} value={annForm.content} onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })} placeholder="Announcement text" className="sci-input w-full px-3 py-1.5 text-xs" />
            <div className="grid grid-cols-3 gap-2">
              <select value={annForm.category} onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })} className="sci-input px-2 py-1.5 text-xs">
                <option value="info">info</option>
                <option value="release">release</option>
                <option value="maintenance">maintenance</option>
                <option value="event">event</option>
              </select>
              <select value={annForm.priority} onChange={(e) => setAnnForm({ ...annForm, priority: Number(e.target.value) })} className="sci-input px-2 py-1.5 text-xs">
                <option value={1}>Priority 1</option>
                <option value={2}>Priority 2</option>
                <option value={3}>Priority 3</option>
              </select>
              <select value={annForm.status} onChange={(e) => setAnnForm({ ...annForm, status: e.target.value })} className="sci-input px-2 py-1.5 text-xs">
                <option value="draft">draft</option>
                <option value="published">published</option>
                <option value="scheduled">scheduled</option>
              </select>
            </div>
            <button type="submit" className="sci-btn-primary w-full py-2 text-xs">Save Announcement</button>
          </form>

          <div className="sci-panel divide-y divide-line lg:col-span-7">
            {announcements.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-subtle">No announcements created yet.</p>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="space-y-1.5 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-ink">{a.title}</p>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded border border-line bg-subtle px-2 py-0.5 font-mono text-[10px]">{a.status}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminUpdateAnnouncement(a.id, { status: a.status === "published" ? "unpublished" : "published" });
                          await refresh();
                        }}
                        className="sci-btn-secondary px-2 py-0.5 text-[11px]"
                      >
                        {a.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminDeleteAnnouncement(a.id);
                          await refresh();
                        }}
                        className="rounded border border-err/30 px-2 py-0.5 text-[11px] text-err"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className="text-ink-muted">{a.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="sci-panel overflow-x-auto">
          {logs.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-subtle">No audit records yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-subtle text-[11px] uppercase tracking-wider text-ink-subtle">
                <tr>
                  <th className="px-4 py-2">Time</th>
                  <th className="px-4 py-2">Actor</th>
                  <th className="px-4 py-2">Action</th>
                  <th className="px-4 py-2">Target</th>
                  <th className="px-4 py-2">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2 font-mono text-[11px] text-ink-subtle">{l.created_at ? new Date(l.created_at).toLocaleString() : ""}</td>
                    <td className="px-4 py-2">{l.actor_email}</td>
                    <td className="px-4 py-2 font-mono">{l.action}</td>
                    <td className="px-4 py-2 font-mono text-[11px]">{l.target_type} {l.target_id ? `(${l.target_id.slice(0, 8)})` : ""}</td>
                    <td className="px-4 py-2 font-mono">{l.outcome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "security" && (
        <div className="sci-panel max-w-lg space-y-4 p-5 text-xs">
          <h2 className="font-serif text-base font-semibold text-ink">Administrator TOTP MFA</h2>
          <p className="text-ink-muted">Protect this administrator account with an RFC 6238 authenticator app (6-digit rolling code).</p>
          {!mfaSecret ? (
            <button
              type="button"
              onClick={async () => {
                setMfaSecret(await api.adminMfaSetup());
              }}
              className="sci-btn-secondary px-4 py-2 text-xs"
            >
              Generate MFA Secret
            </button>
          ) : (
            <div className="space-y-3">
              <div className="rounded border border-highlight-line bg-highlight p-3 font-mono text-[11px] text-highlight-ink">
                <p>Secret: {mfaSecret.secret}</p>
                <p className="mt-1 break-all">URI: {mfaSecret.otpauth_uri}</p>
              </div>
              <div className="flex gap-2">
                <input value={mfaCode} onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" className="sci-input px-3 py-1.5 font-mono text-xs" />
                <button
                  type="button"
                  onClick={async () => {
                    await api.adminMfaEnable(mfaCode);
                    setActionMsg("TOTP MFA is now enabled for your administrator account.");
                    setMfaSecret(null);
                    setMfaCode("");
                  }}
                  className="sci-btn-primary px-4 py-1.5 text-xs"
                >
                  Verify & Enable
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

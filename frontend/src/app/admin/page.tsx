"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { LockIcon } from "@/components/Icons";
import { ApiError, api, clearAuth } from "@/lib/api";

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

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminConsolePage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [overview, setOverview] = useState<Awaited<ReturnType<typeof api.adminOverview>> | null>(null);
  const [users, setUsers] = useState<Awaited<ReturnType<typeof api.adminUsers>>["users"]>([]);
  const [assignableAdmins, setAssignableAdmins] = useState<Awaited<ReturnType<typeof api.adminUsers>>["users"]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userSearchApplied, setUserSearchApplied] = useState("");
  const [faculty, setFaculty] = useState<Awaited<ReturnType<typeof api.adminFaculty>>["faculty"]>([]);
  const [requests, setRequests] = useState<Awaited<ReturnType<typeof api.adminRequests>>["requests"]>([]);
  const [reqFilter, setReqFilter] = useState("");
  const [reqSearch, setReqSearch] = useState("");
  const [reqSearchApplied, setReqSearchApplied] = useState("");
  const [reqSort, setReqSort] = useState("newest");
  const [reqDetail, setReqDetail] = useState<Awaited<ReturnType<typeof api.adminRequestDetail>> | null>(null);
  const [reqNote, setReqNote] = useState("");
  const [reqAssignee, setReqAssignee] = useState("");
  const [reqPriority, setReqPriority] = useState("normal");
  const [tickets, setTickets] = useState<Awaited<ReturnType<typeof api.adminSupport>>["tickets"]>([]);
  const [supportFilter, setSupportFilter] = useState("");
  const [supportNotes, setSupportNotes] = useState<Record<string, string>>({});
  const [announcements, setAnnouncements] = useState<Awaited<ReturnType<typeof api.adminAnnouncements>>["announcements"]>([]);
  const [logs, setLogs] = useState<Awaited<ReturnType<typeof api.adminAuditLogs>>["logs"]>([]);

  const emptyAnn = { id: "", title: "", content: "", category: "info", priority: 1, status: "draft", scheduled_for: "", expires_at: "" };
  const [annForm, setAnnForm] = useState(emptyAnn);

  const [mfaCurrentPassword, setMfaCurrentPassword] = useState("");
  const [mfaCurrentCode, setMfaCurrentCode] = useState("");
  const [mfaSecret, setMfaSecret] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [mfaCode, setMfaCode] = useState("");

  const runMutation = async (fn: () => Promise<void>, successMessage?: string) => {
    setBusy(true);
    setLoadError(null);
    setActionMsg(null);
    try {
      await fn();
      if (successMessage) setActionMsg(successMessage);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403) && err.message.toLowerCase().includes("administrator")) {
        setAuthError(err.message);
      } else {
        setLoadError(err instanceof Error ? err.message : "Operation failed.");
      }
    } finally {
      setBusy(false);
    }
  };

  // Debounce search inputs so we don't fire API calls on every keystroke
  useEffect(() => {
    const t = setTimeout(() => setUserSearchApplied(userSearch), 300);
    return () => clearTimeout(t);
  }, [userSearch]);

  useEffect(() => {
    const t = setTimeout(() => setReqSearchApplied(reqSearch), 300);
    return () => clearTimeout(t);
  }, [reqSearch]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setAuthError(null);
    setLoadError(null);
    try {
      const ov = await api.adminOverview();
      setOverview(ov);
      const [uRes, admRes, fRes, rRes, sRes, aRes, lRes] = await Promise.all([
        api.adminUsers({ q: userSearchApplied }),
        api.adminUsers({ role: "admin", account_status: "active" }),
        api.adminFaculty(),
        api.adminRequests({ q: reqSearchApplied, status: reqFilter, sort: reqSort }),
        api.adminSupport(supportFilter || undefined),
        api.adminAnnouncements(),
        api.adminAuditLogs(),
      ]);
      setUsers(uRes.users);
      setAssignableAdmins(admRes.users);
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
  }, [reqFilter, reqSearchApplied, reqSort, supportFilter, userSearchApplied]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleLogout = async () => {
    await runMutation(async () => {
      try {
        await api.logout();
      } catch {
        // Clear local state regardless
      }
      clearAuth();
      router.push("/admin/login");
    });
  };

  const adminUsersList = assignableAdmins;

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
        <div className="flex items-center gap-2">
          <button type="button" disabled={loading || busy} onClick={() => void refresh()} className="sci-btn-secondary px-3 py-1.5 text-xs">
            Refresh Data
          </button>
          <button type="button" disabled={busy} onClick={() => void handleLogout()} className="sci-btn-secondary px-3 py-1.5 text-xs text-accent">
            Sign Out
          </button>
        </div>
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
            aria-current={tab === id ? "page" : undefined}
            onClick={() => {
              setTab(id);
              setActionMsg(null);
              setLoadError(null);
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
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="admin-user-search" className="mb-1 block text-[11px] font-semibold text-ink-subtle">Search users</label>
              <input
                id="admin-user-search"
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name or email..."
                className="sci-input w-full max-w-xs px-3 py-1.5 text-xs"
              />
            </div>
            <button type="button" onClick={() => setUserSearchApplied(userSearch)} className="sci-btn-secondary px-3 py-1.5 text-xs">Search</button>
          </div>
          <div className="sci-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-subtle text-[11px] uppercase tracking-wider text-ink-subtle">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Presence</th>
                  <th className="px-4 py-2.5">Activity</th>
                  <th className="px-4 py-2.5">Account Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-ink">{u.full_name}</p>
                      <p className="text-[11px] text-ink-subtle">{u.email}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      <select
                        aria-label={`Change role for ${u.email}`}
                        disabled={busy}
                        value={u.role}
                        onChange={(e) =>
                          void runMutation(async () => {
                            await api.adminUpdateUser(u.id, { role: e.target.value });
                            await refresh();
                          }, `Updated role for ${u.email}.`)
                        }
                        className="sci-input px-2 py-1 text-[11px]"
                      >
                        <option value="student">student</option>
                        <option value="instructor">instructor</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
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
                        disabled={busy}
                        value={u.account_status}
                        onChange={(e) =>
                          void runMutation(async () => {
                            await api.adminUpdateUser(u.id, { account_status: e.target.value });
                            await refresh();
                          }, `Updated account status for ${u.email}.`)
                        }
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
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-subtle">No matching users found.</td></tr>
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={f.faculty_verified ? "font-medium text-ok" : "text-ink-muted"}>
                          {f.faculty_verified ? "Verified" : "Unverified"}
                        </span>
                        {f.faculty_flagged && (
                          <span className="rounded border border-warn/30 bg-warn-soft px-1.5 py-0.5 text-[10px] font-medium text-warn">
                            Flagged for review
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-ink-subtle"> ({f.account_status})</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${presenceBadge(f.presence)}`}>
                        {presenceLabel(f.presence)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runMutation(async () => {
                              await api.adminUpdateUser(f.id, { faculty_verified: !f.faculty_verified });
                              await refresh();
                            }, `Updated verification for ${f.full_name}.`)
                          }
                          className="sci-btn-secondary px-2.5 py-1 text-[11px]"
                        >
                          {f.faculty_verified ? "Unverify" : "Verify"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runMutation(async () => {
                              await api.adminUpdateUser(f.id, { faculty_flagged: !f.faculty_flagged });
                              await refresh();
                            }, `Updated review flag for ${f.full_name}.`)
                          }
                          className="sci-btn-secondary px-2.5 py-1 text-[11px]"
                        >
                          {f.faculty_flagged ? "Clear flag" : "Flag"}
                        </button>
                      </div>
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
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="admin-req-search" className="mb-1 block text-[11px] font-semibold text-ink-subtle">Search requests</label>
              <input id="admin-req-search" type="search" value={reqSearch} onChange={(e) => setReqSearch(e.target.value)} placeholder="Ref ID, subject, name, email..." className="sci-input px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label htmlFor="admin-req-filter" className="mb-1 block text-[11px] font-semibold text-ink-subtle">Status</label>
              <select id="admin-req-filter" value={reqFilter} onChange={(e) => setReqFilter(e.target.value)} className="sci-input px-3 py-1.5 text-xs">
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="under_review">Under Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            <div>
              <label htmlFor="admin-req-sort" className="mb-1 block text-[11px] font-semibold text-ink-subtle">Sort</label>
              <select id="admin-req-sort" value={reqSort} onChange={(e) => setReqSort(e.target.value)} className="sci-input px-3 py-1.5 text-xs">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
            <button type="button" onClick={() => setReqSearchApplied(reqSearch)} className="sci-btn-secondary px-3 py-1.5 text-xs">Apply</button>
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
                    onClick={() =>
                      void runMutation(async () => {
                        const d = await api.adminRequestDetail(r.id);
                        setReqDetail(d);
                        setReqNote(d.request.internal_notes || "");
                        setReqAssignee(d.request.assigned_admin_id ?? r.assigned_admin_id ?? "");
                        setReqPriority(d.request.priority || "normal");
                      })
                    }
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
                <p className="text-xs text-ink-subtle">Select a request to inspect details, assign an administrator, update status, and view history.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div>
                    <p className="font-mono text-[10px] text-accent">{reqDetail.request.ref}</p>
                    <h3 className="font-serif text-base font-semibold text-ink">{reqDetail.request.subject}</h3>
                    <p className="mt-0.5 text-[11px] text-ink-subtle">
                      {reqDetail.request.requester_name} ({reqDetail.request.requester_email}) · {reqDetail.request.request_type.replace(/_/g, " ")} · priority: {reqDetail.request.priority}
                      {reqDetail.request.created_at ? ` · ${new Date(reqDetail.request.created_at).toLocaleString()}` : ""}
                    </p>
                    <p className="mt-1.5 text-ink-muted">{reqDetail.request.details}</p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="font-semibold text-ink">Assigned administrator</span>
                      <select value={reqAssignee} onChange={(e) => setReqAssignee(e.target.value)} className="sci-input w-full px-2.5 py-1.5 text-xs">
                        <option value="">Unassigned</option>
                        {adminUsersList.map((adm) => (
                          <option key={adm.id} value={adm.id}>{adm.full_name} ({adm.email})</option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="font-semibold text-ink">Priority</span>
                      <select value={reqPriority} onChange={(e) => setReqPriority(e.target.value)} className="sci-input w-full px-2.5 py-1.5 text-xs">
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                      </select>
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="font-semibold text-ink">Internal notes</span>
                    <textarea value={reqNote} onChange={(e) => setReqNote(e.target.value)} rows={3} className="sci-input w-full px-2.5 py-1.5 text-xs" />
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runMutation(async () => {
                        await api.adminUpdateRequest(reqDetail.request.id, {
                          priority: reqPriority,
                          assigned_admin_id: reqAssignee,
                          internal_notes: reqNote,
                        });
                        setReqDetail(await api.adminRequestDetail(reqDetail.request.id));
                        await refresh();
                      }, `Saved metadata for request ${reqDetail.request.ref}.`)
                    }
                    className="sci-btn-secondary px-3 py-1.5 text-[11px]"
                  >
                    Save Notes / Assignment
                  </button>
                  <div className="flex flex-wrap gap-1.5">
                    {(["under_review", "approved", "rejected", "resolved"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runMutation(async () => {
                            await api.adminUpdateRequest(reqDetail.request.id, {
                              status: st,
                              priority: reqPriority,
                              assigned_admin_id: reqAssignee,
                              internal_notes: reqNote,
                              history_note: `Set to ${st}.`,
                            });
                            setReqDetail(await api.adminRequestDetail(reqDetail.request.id));
                            await refresh();
                          }, `Request ${reqDetail.request.ref} updated to ${st}.`)
                        }
                        className={st === "approved" ? "sci-btn-primary px-2.5 py-1 text-[11px]" : "sci-btn-secondary px-2.5 py-1 text-[11px]"}
                      >
                        {st.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-line pt-2">
                    <p className="mb-1 font-semibold text-ink">History</p>
                    {reqDetail.history.length === 0 ? (
                      <p className="text-[11px] text-ink-subtle">No status transitions recorded yet.</p>
                    ) : (
                      <ul className="space-y-1 text-[11px] text-ink-muted">
                        {reqDetail.history.map((h) => (
                          <li key={h.id}>{h.from_status || "new"} to <strong>{h.to_status}</strong>: {h.note}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "support" && (
        <div className="space-y-4">
          <div className="flex items-end gap-2">
            <div>
              <label htmlFor="admin-support-filter" className="mb-1 block text-[11px] font-semibold text-ink-subtle">Filter status</label>
              <select id="admin-support-filter" value={supportFilter} onChange={(e) => setSupportFilter(e.target.value)} className="sci-input px-3 py-1.5 text-xs">
                <option value="">All tickets</option>
                <option value="open">open</option>
                <option value="in_progress">in_progress</option>
                <option value="resolved">resolved</option>
                <option value="closed">closed</option>
              </select>
            </div>
          </div>
          <div className="sci-panel divide-y divide-line">
            {tickets.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-subtle">No support tickets match this filter.</p>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="space-y-2 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">{t.subject}</p>
                      <p className="text-[11px] text-ink-subtle">{t.ref} · {t.name} ({t.email}) · {t.category}</p>
                    </div>
                    <select
                      aria-label={`Change status for ticket ${t.ref}`}
                      disabled={busy}
                      value={t.status}
                      onChange={(e) =>
                        void runMutation(async () => {
                          await api.adminUpdateSupport(t.id, { status: e.target.value, internal_notes: supportNotes[t.id] ?? t.internal_notes });
                          await refresh();
                        }, `Ticket ${t.ref} updated to ${e.target.value}.`)
                      }
                      className="sci-input px-2 py-1 text-[11px]"
                    >
                      <option value="open">open</option>
                      <option value="in_progress">in_progress</option>
                      <option value="resolved">resolved</option>
                      <option value="closed">closed</option>
                    </select>
                  </div>
                  <p className="text-ink-muted">{t.message}</p>
                  <div className="flex flex-wrap items-end gap-2 pt-1">
                    <div className="min-w-[200px] flex-1">
                      <label htmlFor={`ticket-note-${t.id}`} className="mb-0.5 block text-[10px] font-semibold text-ink-subtle">Internal note</label>
                      <input
                        id={`ticket-note-${t.id}`}
                        type="text"
                        value={supportNotes[t.id] ?? t.internal_notes ?? ""}
                        onChange={(e) => setSupportNotes((prev) => ({ ...prev, [t.id]: e.target.value }))}
                        placeholder="Add internal review note..."
                        className="sci-input w-full px-2.5 py-1 text-[11px]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runMutation(async () => {
                          await api.adminUpdateSupport(t.id, { internal_notes: supportNotes[t.id] ?? t.internal_notes ?? "" });
                          await refresh();
                        }, `Saved note for ticket ${t.ref}.`)
                      }
                      className="sci-btn-secondary px-2.5 py-1 text-[11px]"
                    >
                      Save Note
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "announcements" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(async () => {
                const payload = {
                  title: annForm.title,
                  content: annForm.content,
                  category: annForm.category,
                  priority: Number(annForm.priority),
                  status: annForm.status,
                  scheduled_for: annForm.scheduled_for ? new Date(annForm.scheduled_for).toISOString() : "",
                  expires_at: annForm.expires_at ? new Date(annForm.expires_at).toISOString() : "",
                };
                if (annForm.id) {
                  await api.adminUpdateAnnouncement(annForm.id, payload);
                } else {
                  await api.adminCreateAnnouncement({
                    ...payload,
                    scheduled_for: payload.scheduled_for || undefined,
                    expires_at: payload.expires_at || undefined,
                  });
                }
                setAnnForm(emptyAnn);
                window.dispatchEvent(new Event("qlearn-announcements-changed"));
                await refresh();
              }, annForm.id ? "Announcement updated." : "Announcement created.");
            }}
            className="sci-panel space-y-3 p-4 text-xs lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-semibold text-ink">
                {annForm.id ? "Edit Announcement" : "Create Announcement"}
              </h2>
              {annForm.id && (
                <button type="button" onClick={() => setAnnForm(emptyAnn)} className="text-[11px] font-semibold text-accent hover:underline">
                  Cancel Edit
                </button>
              )}
            </div>
            <div>
              <label htmlFor="ann-title" className="mb-1 block font-semibold text-ink">Title</label>
              <input id="ann-title" required minLength={3} maxLength={200} value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} placeholder="Announcement headline" className="sci-input w-full px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label htmlFor="ann-content" className="mb-1 block font-semibold text-ink">Content</label>
              <textarea id="ann-content" required minLength={5} maxLength={2000} rows={3} value={annForm.content} onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })} placeholder="Announcement details" className="sci-input w-full px-3 py-1.5 text-xs" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="ann-category" className="mb-1 block text-[10px] font-semibold text-ink-subtle">Category</label>
                <select id="ann-category" value={annForm.category} onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })} className="sci-input w-full px-2 py-1.5 text-xs">
                  <option value="info">info</option>
                  <option value="release">release</option>
                  <option value="maintenance">maintenance</option>
                  <option value="event">event</option>
                </select>
              </div>
              <div>
                <label htmlFor="ann-priority" className="mb-1 block text-[10px] font-semibold text-ink-subtle">Priority</label>
                <select id="ann-priority" value={annForm.priority} onChange={(e) => setAnnForm({ ...annForm, priority: Number(e.target.value) })} className="sci-input w-full px-2 py-1.5 text-xs">
                  <option value={1}>Priority 1</option>
                  <option value={2}>Priority 2</option>
                  <option value={3}>Priority 3</option>
                </select>
              </div>
              <div>
                <label htmlFor="ann-status" className="mb-1 block text-[10px] font-semibold text-ink-subtle">Status</label>
                <select id="ann-status" value={annForm.status} onChange={(e) => setAnnForm({ ...annForm, status: e.target.value })} className="sci-input w-full px-2 py-1.5 text-xs">
                  <option value="draft">draft</option>
                  <option value="published">published</option>
                  <option value="scheduled">scheduled</option>
                  <option value="unpublished">unpublished</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label htmlFor="ann-scheduled" className="mb-1 block text-[10px] font-semibold text-ink-subtle">
                  Scheduled for {annForm.status === "scheduled" ? "(required)" : "(optional)"}
                </label>
                <input id="ann-scheduled" type="datetime-local" required={annForm.status === "scheduled"} value={annForm.scheduled_for} onChange={(e) => setAnnForm({ ...annForm, scheduled_for: e.target.value })} className="sci-input w-full px-2 py-1.5 text-xs" />
              </div>
              <div>
                <label htmlFor="ann-expires" className="mb-1 block text-[10px] font-semibold text-ink-subtle">Expires at (optional)</label>
                <input id="ann-expires" type="datetime-local" value={annForm.expires_at} onChange={(e) => setAnnForm({ ...annForm, expires_at: e.target.value })} className="sci-input w-full px-2 py-1.5 text-xs" />
              </div>
            </div>
            <button type="submit" disabled={busy} className="sci-btn-primary w-full py-2 text-xs">
              {annForm.id ? "Update Announcement" : "Save Announcement"}
            </button>
          </form>

          <div className="sci-panel divide-y divide-line lg:col-span-7">
            {announcements.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-subtle">No announcements created yet.</p>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="space-y-1.5 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-ink">{a.title}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-line bg-subtle px-2 py-0.5 font-mono text-[10px]">{a.status}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAnnForm({
                            id: a.id,
                            title: a.title,
                            content: a.content,
                            category: a.category,
                            priority: a.priority,
                            status: a.status,
                            scheduled_for: toDatetimeLocal(a.scheduled_for),
                            expires_at: toDatetimeLocal(a.expires_at),
                          })
                        }
                        className="sci-btn-secondary px-2 py-0.5 text-[11px]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runMutation(async () => {
                            await api.adminUpdateAnnouncement(a.id, { status: a.status === "published" ? "unpublished" : "published" });
                            window.dispatchEvent(new Event("qlearn-announcements-changed"));
                            await refresh();
                          }, a.status === "published" ? "Announcement unpublished." : "Announcement published.")
                        }
                        className="sci-btn-secondary px-2 py-0.5 text-[11px]"
                      >
                        {a.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runMutation(async () => {
                            await api.adminDeleteAnnouncement(a.id);
                            if (annForm.id === a.id) setAnnForm(emptyAnn);
                            window.dispatchEvent(new Event("qlearn-announcements-changed"));
                            await refresh();
                          }, "Announcement deleted.")
                        }
                        className="rounded border border-err/30 px-2 py-0.5 text-[11px] text-err hover:bg-err-soft"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className="text-ink-muted">{a.content}</p>
                  {(a.scheduled_for || a.expires_at) && (
                    <p className="font-mono text-[10px] text-ink-subtle">
                      {a.scheduled_for ? `Scheduled: ${new Date(a.scheduled_for).toLocaleString()} ` : ""}
                      {a.expires_at ? `Expires: ${new Date(a.expires_at).toLocaleString()}` : ""}
                    </p>
                  )}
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
          <p className="text-ink-muted">Protect this administrator account with an RFC 6238 authenticator app (6-digit rolling code). Existing active MFA remains enabled until a replacement secret is verified.</p>
          {!mfaSecret ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runMutation(async () => {
                  const res = await api.adminMfaSetup({
                    current_password: mfaCurrentPassword,
                    current_totp_code: mfaCurrentCode || undefined,
                  });
                  setMfaSecret(res);
                  setMfaCurrentPassword("");
                  setMfaCurrentCode("");
                }, "Generated pending MFA secret. Verify with a 6-digit code to activate.");
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="mfa-current-pw" className="mb-1 block font-semibold text-ink">Current password (required)</label>
                <input id="mfa-current-pw" type="password" required value={mfaCurrentPassword} onChange={(e) => setMfaCurrentPassword(e.target.value)} className="sci-input w-full px-3 py-1.5 text-xs" />
              </div>
              <div>
                <label htmlFor="mfa-current-code" className="mb-1 block font-semibold text-ink">Current authenticator code (if MFA already enabled)</label>
                <input id="mfa-current-code" type="text" inputMode="numeric" value={mfaCurrentCode} onChange={(e) => setMfaCurrentCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" className="sci-input w-full px-3 py-1.5 font-mono text-xs" />
              </div>
              <button type="submit" disabled={busy} className="sci-btn-secondary px-4 py-2 text-xs">
                Generate MFA Secret
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runMutation(async () => {
                  await api.adminMfaEnable(mfaCode);
                  setMfaSecret(null);
                  setMfaCode("");
                }, "TOTP MFA is now enabled for your administrator account.");
              }}
              className="space-y-3"
            >
              <div className="rounded border border-highlight-line bg-highlight p-3 font-mono text-[11px] text-highlight-ink">
                <p>Secret: {mfaSecret.secret}</p>
                <p className="mt-1 break-all">URI: {mfaSecret.otpauth_uri}</p>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div>
                  <label htmlFor="mfa-enable-code" className="mb-1 block font-semibold text-ink">6-digit authenticator code</label>
                  <input id="mfa-enable-code" required value={mfaCode} onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" className="sci-input px-3 py-1.5 font-mono text-xs" />
                </div>
                <button type="submit" disabled={busy || mfaCode.length !== 6} className="sci-btn-primary px-4 py-1.5 text-xs">
                  Verify & Enable
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

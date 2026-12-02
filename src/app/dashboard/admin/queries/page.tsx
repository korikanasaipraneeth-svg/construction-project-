"use client";

import React, { useEffect, useState, useCallback } from "react";
import { LifeBuoy, Send } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { EmptyState, SkeletonGrid, StatusBadge, ToastBanner, formatDate } from "@/components/dashboard/ui";

interface QueryRow {
  id: string;
  query_code: string;
  category: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  creator_name: string;
  creator_email: string;
  creator_role: string;
  assigned_to: string | null;
  assigned_to_name: string | null;
  internal_notes: string | null;
  resolution_details: string | null;
  created_at: string;
}

interface QueryMessageRow {
  id: string;
  sender_role: string;
  sender_name: string;
  message: string;
  is_internal: boolean;
  created_at: string;
}

export default function AdminQueriesPage() {
  const [loading, setLoading] = useState(true);
  const [queries, setQueries] = useState<QueryRow[]>([]);
  const [assignees, setAssignees] = useState<{ id: string; full_name: string }[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [selected, setSelected] = useState<QueryRow | null>(null);
  const [messages, setMessages] = useState<QueryMessageRow[]>([]);
  const [reply, setReply] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [editState, setEditState] = useState({
    status: "OPEN",
    priority: "MEDIUM",
    assignedTo: "",
    internalNotes: "",
    resolutionDetails: "",
  });
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (statusFilter !== "ALL") sp.set("status", statusFilter);
      if (categoryFilter !== "ALL") sp.set("category", categoryFilter);
      const res = await apiFetch<{
        queries: QueryRow[];
        assignees: { id: string; full_name: string }[];
      }>(`/api/admin/queries?${sp.toString()}`);
      if (res.ok) {
        setQueries(res.data.queries || []);
        setAssignees(res.data.assignees || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openQuery = async (q: QueryRow) => {
    setSelected(q);
    setEditState({
      status: q.status,
      priority: q.priority,
      assignedTo: q.assigned_to || "",
      internalNotes: q.internal_notes || "",
      resolutionDetails: q.resolution_details || "",
    });
    const res = await apiFetch<{ messages: QueryMessageRow[] }>(`/api/admin/queries/${q.id}`);
    if (res.ok) setMessages(res.data.messages || []);
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const res = await apiFetch<{ error?: string }>(`/api/admin/queries/${selected.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: editState.status,
        priority: editState.priority,
        assignedTo: editState.assignedTo || null,
        internalNotes: editState.internalNotes,
        resolutionDetails: editState.resolutionDetails,
      }),
    });
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Update failed." });
      return;
    }
    setBanner({ type: "success", text: `Query ${selected.query_code} updated.` });
    await load();
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    const res = await apiFetch(`/api/admin/queries/${selected.id}`, {
      method: "POST",
      body: JSON.stringify({ message: reply, isInternal }),
    });
    if (res.ok) {
      setReply("");
      await openQuery(selected);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Queries & Complaints
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Centralized query management: assign, escalate, record internal notes, respond, and resolve or reopen cases.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full sm:w-auto">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-xs"
          >
            <option value="ALL">All Categories</option>
            <option value="Property Complaint">Property Complaint</option>
            <option value="Vendor Complaint">Vendor Complaint</option>
            <option value="User Support">User Support</option>
            <option value="Appointment Issue">Appointment Issue</option>
            <option value="Booking Issue">Booking Issue</option>
            <option value="Payment Issue">Payment Issue</option>
            <option value="Technical Issue">Technical Issue</option>
            <option value="Account Verification Issue">Account Verification Issue</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="ASSIGNED">ASSIGNED</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="AWAITING_RESPONSE">AWAITING_RESPONSE</option>
            <option value="ESCALATED">ESCALATED</option>
            <option value="RESOLVED">RESOLVED</option>
            <option value="CLOSED">CLOSED</option>
          </select>
        </div>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading ? (
        <SkeletonGrid count={4} />
      ) : queries.length === 0 ? (
        <EmptyState
          icon={LifeBuoy}
          title="No Support Queries or Complaints"
          description="Submitted user and vendor support tickets will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
            <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
              {queries.map((q) => (
                <div
                  key={q.id}
                  className={`p-4 space-y-2.5 text-xs ${selected?.id === q.id ? "bg-[#D4A72C]/10" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-[#D4A72C]">{q.query_code}</span>
                      <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">{q.subject}</p>
                      <p className="text-[#64748B]">{q.category} · {q.creator_name} ({q.creator_role})</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <StatusBadge status={q.status} />
                      <StatusBadge status={q.priority} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openQuery(q)}
                    className="w-full py-2 min-h-[38px] rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-medium"
                  >
                    Manage Query
                  </button>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                  <tr>
                    <th className="py-3 px-4">Query ID</th>
                    <th className="py-3 px-4">Category & Subject</th>
                    <th className="py-3 px-4">Creator</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                  {queries.map((q) => (
                    <tr key={q.id} className={selected?.id === q.id ? "bg-[#D4A72C]/10" : ""}>
                      <td className="py-3 px-4 font-mono font-semibold">{q.query_code}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold">{q.subject}</p>
                        <p className="text-[#64748B]">{q.category}</p>
                      </td>
                      <td className="py-3 px-4">{q.creator_name} ({q.creator_role})</td>
                      <td className="py-3 px-4"><StatusBadge status={q.priority} /></td>
                      <td className="py-3 px-4"><StatusBadge status={q.status} /></td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openQuery(q)}
                          className="px-2.5 py-1 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A]"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
            {!selected ? (
              <p className="text-sm text-[#64748B] text-center py-12">
                Select a query to manage assignment, priority, internal notes, and resolution.
              </p>
            ) : (
              <>
                <div className="border-b border-[#E2E8F0] dark:border-white/10 pb-3">
                  <p className="text-xs font-mono text-[#64748B]">{selected.query_code}</p>
                  <h3 className="text-base font-bold">{selected.subject}</h3>
                  <p className="text-xs text-[#64748B]">{selected.description}</p>
                </div>

                <div className="max-h-44 overflow-y-auto space-y-2 text-xs">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-2.5 rounded-xl ${
                        m.is_internal
                          ? "bg-amber-50 dark:bg-amber-950/40 border border-amber-300"
                          : "bg-[#F8FAFC] dark:bg-[#06101E]"
                      }`}
                    >
                      <p className="text-[10px] text-[#64748B]">
                        {m.sender_name} {m.is_internal ? "(INTERNAL NOTE)" : ""} · {formatDate(m.created_at)}
                      </p>
                      <p className="mt-0.5">{m.message}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSendMessage} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder="Write response or internal note..."
                      className="flex-1 h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
                    />
                    <button type="submit" className="px-3 rounded-xl bg-[#0F9D8A] text-white">
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-[#64748B]">
                    <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                    <span>Internal Admin Note Only</span>
                  </label>
                </form>

                <form onSubmit={handleSaveUpdate} className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={editState.status}
                      onChange={(e) => setEditState({ ...editState, status: e.target.value })}
                      className="h-9 px-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="ASSIGNED">ASSIGNED</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="AWAITING_RESPONSE">AWAITING_RESPONSE</option>
                      <option value="ESCALATED">ESCALATED</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                    <select
                      value={editState.priority}
                      onChange={(e) => setEditState({ ...editState, priority: e.target.value })}
                      className="h-9 px-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                    >
                      <option value="LOW">LOW</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HIGH">HIGH</option>
                      <option value="CRITICAL">CRITICAL</option>
                    </select>
                  </div>
                  <select
                    value={editState.assignedTo}
                    onChange={(e) => setEditState({ ...editState, assignedTo: e.target.value })}
                    className="w-full h-9 px-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                  >
                    <option value="">Unassigned</option>
                    {assignees.map((a) => (
                      <option key={a.id} value={a.id}>{a.full_name}</option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    value={editState.resolutionDetails}
                    onChange={(e) => setEditState({ ...editState, resolutionDetails: e.target.value })}
                    placeholder="Resolution summary..."
                    className="w-full p-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-semibold"
                  >
                    Save Case Changes
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

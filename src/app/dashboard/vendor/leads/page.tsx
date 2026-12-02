"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Send, Users } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import {
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatDate,
} from "@/components/dashboard/ui";

interface LeadRow {
  id: string;
  lead_code: string;
  enquiry_id: string | null;
  property_title: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  priority: string;
  status: string;
  follow_up_date: string | null;
  internal_notes: string | null;
  enquiry_code: string | null;
  enquiry_subject: string | null;
  created_at: string;
}

interface MessageRow {
  id: string;
  sender_role: string;
  sender_name: string;
  message: string;
  created_at: string;
}

export default function VendorLeadsPage() {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [selected, setSelected] = useState<LeadRow | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [replyText, setReplyText] = useState("");
  const [notes, setNotes] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [leadStatus, setLeadStatus] = useState("NEW");
  const [leadPriority, setLeadPriority] = useState("MEDIUM");
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (statusFilter !== "ALL") sp.set("status", statusFilter);
      if (debouncedSearch.trim()) sp.set("q", debouncedSearch.trim());
      const res = await apiFetch<{ leads: LeadRow[] }>(`/api/vendor/leads?${sp.toString()}`);
      if (res.ok) {
        setLeads(res.data.leads || []);
        setHasLoaded(true);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, debouncedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  const selectLead = async (lead: LeadRow) => {
    setSelected(lead);
    setNotes(lead.internal_notes || "");
    setLeadStatus(lead.status);
    setLeadPriority(lead.priority);
    setFollowUp(lead.follow_up_date ? lead.follow_up_date.slice(0, 16) : "");
    const res = await apiFetch<{ messages: MessageRow[] }>(`/api/vendor/leads/${lead.id}`);
    if (res.ok) setMessages(res.data.messages || []);
  };

  const handleUpdateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ error?: string }>(`/api/vendor/leads/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: leadStatus,
          priority: leadPriority,
          internalNotes: notes,
          followUpDate: followUp ? new Date(followUp).toISOString() : "",
        }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Update failed." });
        return;
      }
      setBanner({ type: "success", text: "Lead CRM details saved." });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ error?: string }>(`/api/vendor/leads/${selected.id}`, {
        method: "POST",
        body: JSON.stringify({ message: replyText }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Reply failed." });
        return;
      }
      setReplyText("");
      await selectLead(selected);
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Leads & Enquiries
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Respond to interested buyers, update lead pipeline status, and track follow-ups.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lead or buyer..."
            className="w-full sm:w-52 h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="NEW">New</option>
            <option value="CONTACTED">Contacted</option>
            <option value="INTERESTED">Interested</option>
            <option value="NEGOTIATION">Negotiation</option>
            <option value="CONVERTED">Converted</option>
            <option value="LOST">Lost</option>
          </select>
        </div>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading && !hasLoaded ? (
        <SkeletonGrid count={4} />
      ) : leads.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Buyer Leads Yet"
          description="Buyer enquiries submitted on your published properties will automatically appear here."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
            <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
              {leads.map((l) => (
                <div
                  key={l.id}
                  className={`p-4 space-y-2.5 text-xs ${selected?.id === l.id ? "bg-[#D4A72C]/10" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-[#D4A72C]">{l.lead_code}</span>
                      <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">
                        {l.customer_name}
                      </p>
                      <p className="text-[#64748B] break-all">{l.customer_phone || l.customer_email}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <StatusBadge status={l.status} />
                      <StatusBadge status={l.priority} />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#64748B] font-medium">{l.property_title}</p>
                  <button
                    type="button"
                    onClick={() => selectLead(l)}
                    className="w-full py-2 min-h-[38px] rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-medium"
                  >
                    Open Lead Details
                  </button>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                  <tr>
                    <th className="py-3 px-4">Lead ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Property</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                  {leads.map((l) => (
                    <tr
                      key={l.id}
                      className={`hover:bg-slate-50 dark:hover:bg-white/5 ${
                        selected?.id === l.id ? "bg-[#D4A72C]/10" : ""
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-semibold">{l.lead_code}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#111827] dark:text-white">{l.customer_name}</p>
                        <p className="text-[#64748B]">{l.customer_phone || l.customer_email}</p>
                      </td>
                      <td className="py-3 px-4">{l.property_title}</td>
                      <td className="py-3 px-4">
                        <StatusBadge status={l.priority} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={l.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => selectLead(l)}
                          className="px-3 py-1 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-medium"
                        >
                          Open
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
                Select a lead to view enquiry history, reply, or update follow-up notes.
              </p>
            ) : (
              <>
                <div className="border-b border-[#E2E8F0] dark:border-white/10 pb-3">
                  <p className="text-xs font-mono text-[#64748B]">{selected.lead_code}</p>
                  <h3 className="text-base font-bold">{selected.customer_name}</h3>
                  <p className="text-xs text-[#64748B]">
                    {selected.customer_email} {selected.customer_phone ? `· ${selected.customer_phone}` : ""}
                  </p>
                </div>

                {/* Messages */}
                <div className="max-h-52 overflow-y-auto space-y-2">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-2.5 rounded-xl text-xs ${
                        m.sender_role === "vendor"
                          ? "bg-[#0B1F3A] text-white ml-4"
                          : "bg-[#F8FAFC] dark:bg-[#06101E] mr-4"
                      }`}
                    >
                      <p className="text-[10px] opacity-75">
                        {m.sender_role === "vendor" ? "You" : m.sender_name} · {formatDate(m.created_at)}
                      </p>
                      <p className="mt-0.5">{m.message}</p>
                    </div>
                  ))}
                </div>

                {selected.enquiry_id && (
                  <form onSubmit={handleReply} className="flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Reply to buyer..."
                      className="flex-1 h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
                    />
                    <button
                      type="submit"
                      disabled={saving || !replyText.trim()}
                      className="px-3 rounded-xl bg-[#0F9D8A] text-white"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}

                <form onSubmit={handleUpdateLead} className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={leadStatus}
                      onChange={(e) => setLeadStatus(e.target.value)}
                      className="h-9 px-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                    >
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="INTERESTED">INTERESTED</option>
                      <option value="NEGOTIATION">NEGOTIATION</option>
                      <option value="CONVERTED">CONVERTED</option>
                      <option value="LOST">LOST</option>
                    </select>
                    <select
                      value={leadPriority}
                      onChange={(e) => setLeadPriority(e.target.value)}
                      className="h-9 px-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                    >
                      <option value="LOW">LOW</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[#64748B] mb-1">Follow-Up Date</label>
                    <input
                      type="datetime-local"
                      value={followUp}
                      onChange={(e) => setFollowUp(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Internal vendor notes..."
                    className="w-full p-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-semibold"
                  >
                    Save Lead CRM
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

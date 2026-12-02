"use client";

import React, { useEffect, useState, useCallback } from "react";
import { MessageSquare, Plus, Send, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import {
  ConfirmDialog,
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatDate,
} from "@/components/dashboard/ui";

interface EnquiryRow {
  id: string;
  enquiry_code: string;
  property_id: string;
  property_title: string;
  city: string;
  vendor_name: string;
  vendor_company: string;
  subject: string;
  status: string;
  last_response_at: string | null;
  last_response_preview: string | null;
  created_at: string;
}

interface MessageRow {
  id: string;
  sender_id: string;
  sender_role: string;
  sender_name: string;
  message: string;
  created_at: string;
}

interface PropertyOption {
  id: string;
  title: string;
  city: string;
}

export default function UserEnquiriesPage() {
  const [loading, setLoading] = useState(true);
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [selected, setSelected] = useState<EnquiryRow | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);

  const [showNewModal, setShowNewModal] = useState(false);
  const [newForm, setNewForm] = useState({ propertyId: "", subject: "", message: "" });
  const [confirmWithdraw, setConfirmWithdraw] = useState<EnquiryRow | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, pRes] = await Promise.all([
        apiFetch<{ enquiries: EnquiryRow[] }>("/api/user/enquiries"),
        apiFetch<{ properties: PropertyOption[] }>("/api/properties?limit=48"),
      ]);
      if (eRes.ok) setEnquiries(eRes.data.enquiries || []);
      if (pRes.ok) {
        const list = pRes.data.properties || [];
        setProperties(list);
        if (list.length > 0) {
          setNewForm((prev) => (prev.propertyId ? prev : { ...prev, propertyId: list[0].id }));
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openThread = async (enq: EnquiryRow) => {
    setSelected(enq);
    const res = await apiFetch<{ enquiry: EnquiryRow; messages: MessageRow[] }>(
      `/api/user/enquiries/${enq.id}`
    );
    if (res.ok) {
      setMessages(res.data.messages || []);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setSending(true);
    try {
      const res = await apiFetch<{ message?: MessageRow; error?: string }>(
        `/api/user/enquiries/${selected.id}`,
        {
          method: "POST",
          body: JSON.stringify({ message: replyText }),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to send message." });
        return;
      }
      setReplyText("");
      await openThread(selected);
      await load();
    } finally {
      setSending(false);
    }
  };

  const handleCreateEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ enquiry?: { enquiry_code: string }; error?: string }>(
        "/api/user/enquiries",
        {
          method: "POST",
          body: JSON.stringify(newForm),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to submit enquiry." });
        return;
      }
      setShowNewModal(false);
      setNewForm({ propertyId: properties[0]?.id || "", subject: "", message: "" });
      setBanner({ type: "success", text: `Enquiry ${res.data.enquiry?.enquiry_code} created.` });
      await load();
    } finally {
      setSending(false);
    }
  };

  const handleWithdraw = async () => {
    if (!confirmWithdraw) return;
    const res = await apiFetch(`/api/user/enquiries/${confirmWithdraw.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "WITHDRAWN" }),
    });
    setConfirmWithdraw(null);
    if (res.ok) {
      setBanner({ type: "success", text: "Enquiry withdrawn." });
      if (selected?.id === confirmWithdraw.id) setSelected(null);
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            My Enquiries
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Communicate directly with verified property owners and track response history.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>New Enquiry</span>
        </button>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading ? (
        <SkeletonGrid count={4} />
      ) : enquiries.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No Enquiries Submitted Yet"
          description="Ask a property owner about pricing, RERA approvals, or floor plans."
          action={
            properties.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
              >
                Create Enquiry
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Table / List */}
          <div className="lg:col-span-2 bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
            <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
              {enquiries.map((e) => (
                <div
                  key={e.id}
                  className={`p-4 space-y-2.5 text-xs ${selected?.id === e.id ? "bg-[#D4A72C]/10" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-[#D4A72C]">{e.enquiry_code}</span>
                      <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">
                        {e.property_title}
                      </p>
                      <p className="text-[#64748B] truncate">{e.last_response_preview}</p>
                    </div>
                    <StatusBadge status={e.status} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                    <span>{e.vendor_company || e.vendor_name}</span>
                    <span>{formatDate(e.created_at)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openThread(e)}
                      className="px-3 py-2 min-h-[36px] rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-medium"
                    >
                      Open Thread
                    </button>
                    {["OPEN", "RESPONDED"].includes(e.status) && (
                      <button
                        type="button"
                        onClick={() => setConfirmWithdraw(e)}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                  <tr>
                    <th className="py-3 px-4">Enquiry ID</th>
                    <th className="py-3 px-4">Property</th>
                    <th className="py-3 px-4">Vendor</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                  {enquiries.map((e) => (
                    <tr
                      key={e.id}
                      className={`hover:bg-slate-50 dark:hover:bg-white/5 ${
                        selected?.id === e.id ? "bg-[#D4A72C]/10" : ""
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-semibold">{e.enquiry_code}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#111827] dark:text-white">{e.property_title}</p>
                        <p className="text-[#64748B] truncate max-w-[200px]">{e.last_response_preview}</p>
                      </td>
                      <td className="py-3 px-4">{e.vendor_company || e.vendor_name}</td>
                      <td className="py-3 px-4">{formatDate(e.created_at)}</td>
                      <td className="py-3 px-4">
                        <StatusBadge status={e.status} />
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openThread(e)}
                          className="px-2.5 py-1 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-medium"
                        >
                          Thread
                        </button>
                        {["OPEN", "RESPONDED"].includes(e.status) && (
                          <button
                            type="button"
                            onClick={() => setConfirmWithdraw(e)}
                            className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600"
                          >
                            Withdraw
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Conversation Thread */}
          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 flex flex-col h-[520px]">
            {!selected ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center text-sm text-[#64748B]">
                <MessageSquare className="w-8 h-8 mb-2 text-[#D4A72C]" />
                <p>Select an enquiry to view conversation history and reply.</p>
              </div>
            ) : (
              <>
                <div className="pb-3 border-b border-[#E2E8F0] dark:border-white/10 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-[#64748B]">{selected.enquiry_code}</p>
                    <h3 className="text-sm font-bold text-[#111827] dark:text-white">{selected.subject}</h3>
                  </div>
                  <StatusBadge status={selected.status} />
                </div>

                <div className="flex-1 overflow-y-auto py-4 space-y-3">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl text-xs ${
                        m.sender_role === "customer"
                          ? "bg-[#0B1F3A] text-white ml-6"
                          : "bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 mr-6"
                      }`}
                    >
                      <div className="flex justify-between gap-2 opacity-75 mb-1 text-[10px]">
                        <span>{m.sender_role === "customer" ? "You" : m.sender_name || "Vendor"}</span>
                        <span>{formatDate(m.created_at)}</span>
                      </div>
                      <p className="leading-relaxed">{m.message}</p>
                    </div>
                  ))}
                </div>

                {["OPEN", "RESPONDED"].includes(selected.status) && (
                  <form onSubmit={handleSendReply} className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply..."
                      className="flex-1 h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                    />
                    <button
                      type="submit"
                      disabled={sending || !replyText.trim()}
                      className="px-3.5 h-10 rounded-xl bg-[#0F9D8A] text-white flex items-center justify-center disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* New Enquiry Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateEnquiry}
            className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                Submit Property Enquiry
              </h2>
              <button type="button" onClick={() => setShowNewModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Property</label>
              <select
                required
                value={newForm.propertyId}
                onChange={(e) => setNewForm({ ...newForm, propertyId: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Subject</label>
              <input
                type="text"
                required
                value={newForm.subject}
                onChange={(e) => setNewForm({ ...newForm, subject: e.target.value })}
                placeholder="e.g. Requesting legal title & price negotiation details"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={newForm.message}
                onChange={(e) => setNewForm({ ...newForm, message: e.target.value })}
                placeholder="Write your questions for the vendor..."
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNewModal(false)} className="px-4 py-2 text-xs">
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending}
                className="px-5 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
              >
                {sending ? "Submitting..." : "Send Enquiry"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmWithdraw)}
        title="Withdraw Enquiry"
        message={`Are you sure you want to withdraw enquiry ${confirmWithdraw?.enquiry_code}?`}
        confirmLabel="Withdraw"
        onCancel={() => setConfirmWithdraw(null)}
        onConfirm={handleWithdraw}
      />
    </div>
  );
}

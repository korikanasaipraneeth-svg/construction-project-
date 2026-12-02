"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Bell, Send } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { SkeletonGrid, StatusBadge, ToastBanner, formatDate } from "@/components/dashboard/ui";

interface HistoryItem {
  id: string;
  recipient_email: string;
  recipient_name: string;
  recipient_role: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export default function AdminNotificationsPage() {
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({
    target: "EVERYONE",
    title: "",
    message: "",
    type: "announcement",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ history: HistoryItem[] }>("/api/admin/notifications");
      if (res.ok) setHistory(res.data.history || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ recipientCount?: number; error?: string }>(
        "/api/admin/notifications",
        {
          method: "POST",
          body: JSON.stringify(form),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to send announcement." });
        return;
      }
      setForm({ ...form, title: "", message: "" });
      setBanner({
        type: "success",
        text: `Announcement delivered to ${res.data.recipientCount} recipient(s).`,
      });
      await load();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          Platform Notifications & Announcements
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Broadcast announcements to buyers and vendors and audit notification delivery history.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      <form
        onSubmit={handleBroadcast}
        className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4 shadow-elevation-1"
      >
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#D4A72C]" />
          <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
            Send Platform Announcement
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={form.target}
            onChange={(e) => setForm({ ...form, target: e.target.value })}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="EVERYONE">All Active Users & Vendors</option>
            <option value="ALL_USERS">All Buyers (Users)</option>
            <option value="ALL_VENDORS">All Vendors</option>
          </select>
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="announcement">Announcement</option>
            <option value="info">General Info</option>
            <option value="security">Security Advisory</option>
          </select>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Announcement Title"
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          />
        </div>
        <textarea
          rows={3}
          required
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Write announcement message..."
          className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        />
        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sending ? "Sending..." : "Send Notification"}</span>
        </button>
      </form>

      {loading ? (
        <SkeletonGrid count={4} />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="p-5 border-b border-[#E2E8F0] dark:border-white/10">
            <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
              Notification Delivery History
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-[#64748B] uppercase">
                <tr>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Title & Message</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold">{h.recipient_name}</p>
                      <p className="text-[#64748B]">{h.recipient_email} ({h.recipient_role})</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold">{h.title}</p>
                      <p className="text-[#64748B] truncate max-w-md">{h.message}</p>
                    </td>
                    <td className="py-3 px-4"><StatusBadge status={h.type} /></td>
                    <td className="py-3 px-4">{formatDate(h.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { EmptyState, SkeletonGrid, StatusBadge, ToastBanner, formatDate } from "./ui";

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  link_url?: string | null;
  created_at: string;
}

export default function NotificationsPanel() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ notifications: NotificationRow[] }>("/api/notifications");
      if (res.ok) setItems(res.data.notifications || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: string) => {
    const res = await apiFetch("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    }
  };

  const markAllRead = async () => {
    const res = await apiFetch("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setBanner({ type: "success", text: "All notifications marked as read." });
    }
  };

  const unreadCount = items.filter((i) => !i.is_read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-[#111827] dark:text-white"
            style={{ fontFamily: "Manrope, sans-serif" }}
          >
            Notifications
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Real-time updates on enquiries, site visits, bookings, and platform announcements.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] hover:bg-slate-50 dark:hover:bg-white/10"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] hover:opacity-90"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read ({unreadCount})</span>
            </button>
          )}
        </div>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading ? (
        <SkeletonGrid count={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No Notifications Yet"
          description="You are all caught up. Updates regarding your enquiries, site visits, bookings, and approvals will appear here."
        />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/70 border border-[#E2E8F0] dark:border-white/10 rounded-2xl divide-y divide-[#E2E8F0] dark:divide-white/10 overflow-hidden shadow-elevation-1">
          {items.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                n.is_read ? "opacity-75" : "bg-[#D4A72C]/[0.04]"
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#0F9D8A] shrink-0" />}
                  <h3 className="text-sm font-semibold text-[#111827] dark:text-white">{n.title}</h3>
                  <StatusBadge status={n.type} />
                </div>
                <p className="text-sm text-[#64748B] dark:text-slate-300">{n.message}</p>
                <p className="text-xs text-[#64748B] dark:text-slate-400">{formatDate(n.created_at)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.link_url && (
                  <Link
                    href={n.link_url}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E2E8F0] dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0B1F3A]/10 dark:bg-white/10 text-[#0B1F3A] dark:text-white hover:bg-[#0B1F3A]/20"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

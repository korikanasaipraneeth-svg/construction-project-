"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowRight, Check, Handshake, MapPin, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { EmptyState, SkeletonGrid, StatusBadge, ToastBanner, formatCurrency, formatDate } from "@/components/dashboard/ui";

type CollabBox = "all" | "incoming" | "outgoing" | "active" | "history";

interface CollaborationItem {
  id: string;
  collaboration_code: string;
  property_id: string;
  property_code: string;
  property_title: string;
  property_category: string;
  property_city: string;
  property_locality: string;
  property_price: number;
  owner_name: string;
  owner_company: string;
  requester_name: string;
  requester_company: string;
  roleInCollaboration: "OWNER" | "REQUESTER";
  status: string;
  purpose: string;
  buyer_requirement: string;
  buyer_budget_range: string | null;
  created_at: string;
}

export default function CollaborationsPage() {
  const [box, setBox] = useState<CollabBox>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<CollaborationItem[]>([]);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ collaborations: CollaborationItem[]; error?: string }>(
        `/api/vendor/collaborations?box=${box}`
      );
      if (!res.ok) {
        setError(res.data.error || "Unable to load collaborations.");
        return;
      }
      setItems(res.data.collaborations || []);
    } finally {
      setLoading(false);
    }
  }, [box]);

  useEffect(() => {
    load();
  }, [load]);

  const handleQuickAction = async (id: string, action: "ACCEPT" | "REJECT" | "CANCEL") => {
    setBusyId(id);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string }>(`/api/vendor/collaborations/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Action failed." });
        return;
      }
      setBanner({ type: "success", text: `Collaboration updated (${action}).` });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { key: CollabBox; label: string }[] = [
    { key: "all", label: "All Collaborations" },
    { key: "incoming", label: "Incoming Requests" },
    { key: "outgoing", label: "Outgoing Requests" },
    { key: "active", label: "Active Workspaces" },
    { key: "history", label: "Completed / Closed" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Property Collaborations
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Manage property-specific buyer-match requests and open active collaboration workspaces.
          </p>
        </div>
        <Link
          href="/dashboard/vendor/connections"
          className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
        >
          Browse Connected Mediators
        </Link>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setBox(t.key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              box === t.key
                ? "bg-[#0B1F3A] text-white border-[#0B1F3A] dark:bg-[#D4A72C] dark:text-[#0B1F3A] dark:border-[#D4A72C]"
                : "bg-white dark:bg-[#0B1F3A]/60 text-[#64748B] dark:text-slate-300 border-[#E2E8F0] dark:border-white/15"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 text-sm text-rose-700 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={load} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold">
            Retry
          </button>
        </div>
      ) : loading ? (
        <SkeletonGrid count={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title="No Property Collaborations Found"
          description="Connect with a listing mediator and click Request Collaboration on one of their published properties."
        />
      ) : (
        <div className="space-y-4">
          {items.map((c) => (
            <div
              key={c.id}
              className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-elevation-1"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono font-bold text-[#D4A72C]">{c.collaboration_code}</span>
                  <StatusBadge status={c.status} />
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 font-medium">
                    {c.roleInCollaboration === "OWNER" ? "Listing Owner" : "Buyer Mediator"}
                  </span>
                  <span className="text-xs text-[#64748B]">{formatDate(c.created_at)}</span>
                </div>

                <h2 className="text-base font-bold text-[#111827] dark:text-white">
                  {c.property_title} <span className="text-xs font-mono text-[#64748B]">({c.property_code})</span>
                </h2>
                <p className="text-xs text-[#64748B] flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#0F9D8A]" /> {c.property_locality}, {c.property_city}</span>
                  <span>· {formatCurrency(c.property_price)}</span>
                  <span>· Purpose: {c.purpose}</span>
                  {c.buyer_budget_range && <span>· Budget: {c.buyer_budget_range}</span>}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-300 line-clamp-2">
                  Partner: <strong>{c.roleInCollaboration === "OWNER" ? `${c.requester_name} (${c.requester_company})` : `${c.owner_name} (${c.owner_company})`}</strong> — {c.buyer_requirement}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {c.status === "PENDING" && c.roleInCollaboration === "OWNER" && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleQuickAction(c.id, "ACCEPT")}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleQuickAction(c.id, "REJECT")}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </>
                )}
                {c.status === "PENDING" && c.roleInCollaboration === "REQUESTER" && (
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => handleQuickAction(c.id, "CANCEL")}
                    className="px-3 py-2 min-h-[38px] rounded-xl border border-amber-400 text-amber-700 dark:text-amber-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                )}
                <Link
                  href={`/dashboard/vendor/collaborations/${c.id}`}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold w-full sm:w-auto"
                >
                  <span>Open Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

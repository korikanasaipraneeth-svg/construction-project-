"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Check, Clock, MapPin, UserPlus, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { EmptyState, SkeletonGrid, StatusBadge, ToastBanner, formatDate } from "@/components/dashboard/ui";

type BoxTab = "incoming" | "sent" | "accepted" | "rejected" | "cancelled";

interface ConnectionRequestRow {
  id: string;
  status: string;
  direction: "INCOMING" | "SENT";
  message: string | null;
  createdAt: string;
  respondedAt: string | null;
  mediator: {
    userId: string;
    mediatorCode: string;
    displayName: string;
    companyName: string;
    vendorCategory: string;
    identityVerified: boolean;
    workingLocations: { id: string; city: string; area: string; state: string }[];
  };
}

export default function ConnectionRequestsPage() {
  const [box, setBox] = useState<BoxTab>("incoming");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requests, setRequests] = useState<ConnectionRequestRow[]>([]);
  const [counts, setCounts] = useState({ incoming_pending: 0, sent_pending: 0 });
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{
        requests: ConnectionRequestRow[];
        counts: { incoming_pending: number; sent_pending: number };
        error?: string;
      }>(`/api/vendor/connections/requests?box=${box}`);
      if (!res.ok) {
        setError(res.data.error || "Unable to load connection requests.");
        return;
      }
      setRequests(res.data.requests || []);
      if (res.data.counts) setCounts(res.data.counts);
    } finally {
      setLoading(false);
    }
  }, [box]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (id: string, action: "ACCEPT" | "REJECT" | "CANCEL") => {
    setBusyId(id);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string }>(`/api/vendor/connections/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Action failed." });
        return;
      }
      setBanner({
        type: "success",
        text:
          action === "ACCEPT"
            ? "Connection request accepted. Both mediators are now connected."
            : action === "REJECT"
            ? "Connection request declined."
            : "Connection request cancelled.",
      });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { key: BoxTab; label: string; count?: number }[] = [
    { key: "incoming", label: "Incoming Requests", count: counts.incoming_pending },
    { key: "sent", label: "Sent Requests", count: counts.sent_pending },
    { key: "accepted", label: "Accepted" },
    { key: "rejected", label: "Rejected" },
    { key: "cancelled", label: "Cancelled" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Mediator Connection Requests
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Review incoming invitations, track outgoing requests, and manage connection statuses.
          </p>
        </div>
        <Link
          href="/dashboard/vendor/mediators"
          className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
        >
          Find Mediators
        </Link>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setBox(t.key)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              box === t.key
                ? "bg-[#0B1F3A] text-white border-[#0B1F3A] dark:bg-[#D4A72C] dark:text-[#0B1F3A] dark:border-[#D4A72C]"
                : "bg-white dark:bg-[#0B1F3A]/60 text-[#64748B] dark:text-slate-300 border-[#E2E8F0] dark:border-white/15"
            }`}
          >
            <span>{t.label}</span>
            {t.count !== undefined && t.count > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
                {t.count}
              </span>
            )}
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
      ) : requests.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title={`No ${box} connection requests`}
          description="Discover verified mediators by location to start building your collaboration network."
        />
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <div
              key={r.id}
              className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-elevation-1"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono text-[#64748B]">{r.mediator.mediatorCode}</span>
                  <StatusBadge status={r.status} />
                  <span className="text-xs text-[#64748B] inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatDate(r.createdAt)}
                  </span>
                </div>
                <p className="text-base font-bold text-[#111827] dark:text-white">
                  {r.mediator.displayName} · <span className="text-sm font-medium text-[#D4A72C]">{r.mediator.companyName}</span>
                </p>
                {r.message && <p className="text-xs text-[#64748B] dark:text-slate-300">“{r.message}”</p>}
                {r.mediator.workingLocations.length > 0 && (
                  <p className="text-xs text-[#64748B] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0F9D8A]" />
                    <span>{r.mediator.workingLocations.map((l) => `${l.area}, ${l.city}`).join(" · ")}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <Link
                  href={`/dashboard/vendor/mediators/${r.mediator.userId}`}
                  className="px-3 py-2 min-h-[36px] inline-flex items-center rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-semibold"
                >
                  View Profile
                </Link>
                {r.status === "PENDING" && r.direction === "INCOMING" && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, "ACCEPT")}
                      className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[36px] rounded-xl bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, "REJECT")}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </>
                )}
                {r.status === "PENDING" && r.direction === "SENT" && (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => handleAction(r.id, "CANCEL")}
                    className="px-3 py-2 min-h-[36px] rounded-xl border border-amber-400 text-amber-700 dark:text-amber-300 text-xs font-semibold disabled:opacity-50"
                  >
                    Cancel Request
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

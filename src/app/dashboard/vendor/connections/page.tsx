"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Building2, Handshake, Lock, Mail, MapPin, Phone, Search, Trash2, Users } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { PROPERTY_CATEGORIES } from "@/lib/constants";
import { ConfirmDialog, EmptyState, SkeletonGrid, ToastBanner, formatDate } from "@/components/dashboard/ui";

interface ConnectedMediator {
  connectionId: string;
  connectedAt: string;
  userId: string;
  mediatorCode: string;
  displayName: string;
  companyName: string;
  vendorType: string;
  vendorCategory: string;
  experienceYears: number;
  specializations: string[];
  activeListingCount: number;
  workingLocations: { id: string; city: string; area: string; state: string }[];
  contactInfo: {
    email: string | null;
    phone: string | null;
    businessAddress: string | null;
    privacyPolicy: string;
  };
}

export default function MyConnectionsPage() {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connections, setConnections] = useState<ConnectedMediator[]>([]);
  const [filters, setFilters] = useState({ q: "", location: "", specialization: "ALL" });
  const [debounced, setDebounced] = useState({ q: "", location: "" });
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<ConnectedMediator | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced({ q: filters.q, location: filters.location }), 250);
    return () => clearTimeout(t);
  }, [filters.q, filters.location]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (debounced.q.trim()) sp.set("q", debounced.q.trim());
      if (debounced.location.trim()) sp.set("location", debounced.location.trim());
      if (filters.specialization !== "ALL") sp.set("specialization", filters.specialization);

      const res = await apiFetch<{ connections: ConnectedMediator[]; error?: string }>(
        `/api/vendor/connections?${sp.toString()}`
      );
      if (!res.ok) {
        setError(res.data.error || "Unable to load connections.");
        return;
      }
      setConnections(res.data.connections || []);
      setHasLoaded(true);
    } finally {
      setLoading(false);
    }
  }, [debounced.q, debounced.location, filters.specialization]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRemove = async () => {
    if (!removeTarget) return;
    const res = await apiFetch<{ error?: string }>(`/api/vendor/connections/${removeTarget.connectionId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "REMOVE" }),
    });
    setRemoveTarget(null);
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Unable to remove connection." });
      return;
    }
    setBanner({
      type: "success",
      text: "Connection removed. Connection-only contact access has been revoked while historical property records remain preserved.",
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            My Mediator Connections
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Collaborate on property deals with your accepted mediator network.
          </p>
        </div>
        <Link
          href="/dashboard/vendor/mediators"
          className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
        >
          Discover More Mediators
        </Link>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            placeholder="Search connected mediators..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          />
        </div>
        <input
          type="text"
          value={filters.location}
          onChange={(e) => setFilters({ ...filters, location: e.target.value })}
          placeholder="Filter by city, area, state..."
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        />
        <select
          value={filters.specialization}
          onChange={(e) => setFilters({ ...filters, specialization: e.target.value })}
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        >
          <option value="ALL">All Specializations</option>
          {PROPERTY_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      {error ? (
        <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 text-sm text-rose-700 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={load} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold">
            Retry
          </button>
        </div>
      ) : loading && !hasLoaded ? (
        <SkeletonGrid count={4} />
      ) : connections.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Accepted Connections Yet"
          description="Send connection requests in the Mediator Network to unlock property collaboration."
          action={
            <Link href="/dashboard/vendor/mediators" className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold">
              Browse Mediator Network
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {connections.map((c) => (
            <div
              key={c.connectionId}
              className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-3.5 shadow-elevation-1"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-mono text-[#64748B]">{c.mediatorCode} · Connected {formatDate(c.connectedAt)}</span>
                  <h2 className="text-base font-bold text-[#111827] dark:text-white mt-0.5">{c.displayName}</h2>
                  <p className="text-xs font-medium text-[#D4A72C]">{c.companyName}</p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                  Connected
                </span>
              </div>

              <div className="text-xs text-[#64748B] dark:text-slate-300 space-y-1">
                <p className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#0F9D8A]" />
                  <span>{c.activeListingCount} public listings · {c.experienceYears} yrs experience</span>
                </p>
                {c.workingLocations.length > 0 && (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#0F9D8A]" />
                    <span>{c.workingLocations.map((l) => `${l.area}, ${l.city}`).join(" · ")}</span>
                  </p>
                )}
              </div>

              {c.contactInfo.email || c.contactInfo.phone ? (
                <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] text-xs space-y-1">
                  {c.contactInfo.email && (
                    <p className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#D4A72C]" /> {c.contactInfo.email}</p>
                  )}
                  {c.contactInfo.phone && (
                    <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#0F9D8A]" /> {c.contactInfo.phone}</p>
                  )}
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] text-[11px] text-[#64748B] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#D4A72C]" />
                  <span>Contact details restricted ({c.contactInfo.privacyPolicy})</span>
                </div>
              )}

              <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/vendor/mediators/${c.userId}`}
                    className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-semibold"
                  >
                    View Profile
                  </Link>
                  <Link
                    href={`/dashboard/vendor/mediators/${c.userId}#listings`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
                  >
                    <Handshake className="w-3.5 h-3.5" />
                    <span>Collaborate</span>
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => setRemoveTarget(c)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove Mediator Connection"
        message={`Remove ${removeTarget?.displayName} (${removeTarget?.companyName}) from your connections? Connection-only contact access will be revoked, while existing property records and audit history remain intact.`}
        confirmLabel="Remove Connection"
        onCancel={() => setRemoveTarget(null)}
        onConfirm={handleRemove}
      />
    </div>
  );
}

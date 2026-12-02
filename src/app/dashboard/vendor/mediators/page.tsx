"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Building2,
  Check,
  Compass,
  MapPin,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
  Clock,
  SlidersHorizontal,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { PROPERTY_CATEGORIES } from "@/lib/constants";
import { EmptyState, SkeletonGrid, StatusBadge, ToastBanner } from "@/components/dashboard/ui";

interface LocationItem {
  id: string;
  country: string;
  state: string;
  district: string;
  city: string;
  area: string;
  locality: string;
  pincode: string | null;
}

interface MediatorCard {
  userId: string;
  mediatorCode: string;
  displayName: string;
  avatarUrl: string | null;
  companyName: string;
  vendorType: string;
  vendorCategory: string;
  bio: string | null;
  experienceYears: number;
  specializations: string[];
  verified: boolean;
  identityVerified: boolean;
  workingLocations: LocationItem[];
  activeListingCount: number;
  connectionStatus:
    | "CONNECT"
    | "REQUEST_SENT"
    | "ACCEPT_REJECT"
    | "CONNECTED"
    | "REQUEST_REJECTED"
    | "UNAVAILABLE";
  connectionId: string | null;
}

export default function MediatorDiscoveryPage() {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [mediators, setMediators] = useState<MediatorCard[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });

  const [hierarchy, setHierarchy] = useState<{
    states: string[];
    districts: string[];
    cities: string[];
    areas: string[];
  }>({ states: [], districts: [], cities: [], areas: [] });

  const [filters, setFilters] = useState({
    q: "",
    state: "",
    district: "",
    city: "",
    area: "",
    specialization: "ALL",
    verifiedOnly: false,
    minExperience: "",
    matchScope: "exact" as "exact" | "district",
    page: 1,
  });
  const [debouncedQ, setDebouncedQ] = useState("");
  const [connectModal, setConnectModal] = useState<MediatorCard | null>(null);
  const [connectMsg, setConnectMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(filters.q), 250);
    return () => clearTimeout(t);
  }, [filters.q]);

  const loadHierarchy = useCallback(async (f: { state: string; district: string; city: string; area: string }) => {
    const sp = new URLSearchParams();
    if (f.state) sp.set("state", f.state);
    if (f.district) sp.set("district", f.district);
    if (f.city) sp.set("city", f.city);
    if (f.area) sp.set("area", f.area);
    const res = await apiFetch<{ hierarchy: typeof hierarchy }>(`/api/vendor/locations?${sp.toString()}`);
    if (res.ok && res.data.hierarchy) {
      setHierarchy(res.data.hierarchy);
    }
  }, []);

  const loadMediators = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
      if (filters.state) sp.set("state", filters.state);
      if (filters.district) sp.set("district", filters.district);
      if (filters.city) sp.set("city", filters.city);
      if (filters.area) sp.set("area", filters.area);
      if (filters.specialization !== "ALL") sp.set("specialization", filters.specialization);
      if (filters.verifiedOnly) sp.set("verifiedOnly", "true");
      if (filters.minExperience) sp.set("minExperience", filters.minExperience);
      sp.set("matchScope", filters.matchScope);
      sp.set("page", String(filters.page));

      const res = await apiFetch<{
        mediators: MediatorCard[];
        pagination: typeof pagination;
        error?: string;
      }>(`/api/vendor/mediators?${sp.toString()}`, { signal: controller.signal });

      if (controller.signal.aborted) return;

      if (!res.ok) {
        setError(res.data.error || "Unable to load mediators.");
        return;
      }
      setMediators(res.data.mediators || []);
      if (res.data.pagination) setPagination(res.data.pagination);
      setHasLoaded(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [
    debouncedQ,
    filters.state,
    filters.district,
    filters.city,
    filters.area,
    filters.specialization,
    filters.verifiedOnly,
    filters.minExperience,
    filters.matchScope,
    filters.page,
  ]);

  useEffect(() => {
    loadHierarchy({
      state: filters.state,
      district: filters.district,
      city: filters.city,
      area: filters.area,
    });
  }, [filters.state, filters.district, filters.city, filters.area, loadHierarchy]);

  useEffect(() => {
    loadMediators();
    return () => abortRef.current?.abort();
  }, [loadMediators]);

  const clearFilters = () => {
    setFilters({
      q: "",
      state: "",
      district: "",
      city: "",
      area: "",
      specialization: "ALL",
      verifiedOnly: false,
      minExperience: "",
      matchScope: "exact",
      page: 1,
    });
  };

  const handleSendConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectModal) return;
    setBusyId(connectModal.userId);
    setBanner(null);
    try {
      const res = await apiFetch<{ connectionId?: string; error?: string }>("/api/vendor/connections", {
        method: "POST",
        body: JSON.stringify({ recipientId: connectModal.userId, message: connectMsg }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Could not send connection request." });
        return;
      }
      setBanner({ type: "success", text: `Connection request sent to ${connectModal.displayName}.` });
      setConnectModal(null);
      setConnectMsg("");
      await loadMediators();
    } finally {
      setBusyId(null);
    }
  };

  const handleConnectionAction = async (
    mediator: MediatorCard,
    action: "ACCEPT" | "REJECT" | "CANCEL"
  ) => {
    if (!mediator.connectionId) return;
    setBusyId(mediator.userId);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string }>(`/api/vendor/connections/${mediator.connectionId}`, {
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
            ? `Connected with ${mediator.displayName}.`
            : action === "REJECT"
            ? "Connection request declined."
            : "Connection request cancelled.",
      });
      await loadMediators();
    } finally {
      setBusyId(null);
    }
  };

  const selectedLocationLabel = [filters.area, filters.city, filters.district, filters.state]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Mediator Network & Location Discovery
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Select your operating location, discover verified real-estate mediators, and build trusted collaborations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/vendor/profile#mediator-network"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-xs font-semibold"
          >
            <MapPin className="w-3.5 h-3.5 text-[#D4A72C]" />
            <span>My Working Locations</span>
          </Link>
          <Link
            href="/dashboard/vendor/connections"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>My Connections</span>
          </Link>
        </div>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Location Selector & Search Filters */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4 shadow-elevation-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0B1F3A] dark:text-[#D4A72C]">
            <SlidersHorizontal className="w-4 h-4" />
            <span>Location & Specialization Discovery</span>
          </div>
          {selectedLocationLabel && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F9D8A]/12 text-[#0B7F6F] dark:text-teal-300 text-xs font-medium">
              <MapPin className="w-3.5 h-3.5" />
              <span>{selectedLocationLabel}</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
              placeholder="Search name, agency, MED ID..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
          </div>

          <select
            value={filters.state}
            onChange={(e) =>
              setFilters({ ...filters, state: e.target.value, district: "", city: "", area: "", page: 1 })
            }
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="">All States</option>
            {hierarchy.states.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={filters.district}
            onChange={(e) =>
              setFilters({ ...filters, district: e.target.value, city: "", area: "", page: 1 })
            }
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="">All Districts</option>
            {hierarchy.districts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={filters.city}
            onChange={(e) => setFilters({ ...filters, city: e.target.value, area: "", page: 1 })}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="">All Cities / Towns</option>
            {hierarchy.cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={filters.area}
            onChange={(e) => setFilters({ ...filters, area: e.target.value, page: 1 })}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="">All Areas / Localities</option>
            {hierarchy.areas.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          <select
            value={filters.specialization}
            onChange={(e) => setFilters({ ...filters, specialization: e.target.value, page: 1 })}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="ALL">All Specializations</option>
            {PROPERTY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          <select
            value={filters.minExperience}
            onChange={(e) => setFilters({ ...filters, minExperience: e.target.value, page: 1 })}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="">Any Experience</option>
            <option value="2">2+ Years Experience</option>
            <option value="5">5+ Years Experience</option>
            <option value="10">10+ Years Experience</option>
          </select>

          <div className="flex items-center justify-between gap-2">
            <select
              value={filters.matchScope}
              onChange={(e) =>
                setFilters({ ...filters, matchScope: e.target.value as "exact" | "district", page: 1 })
              }
              className="h-10 px-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs flex-1"
            >
              <option value="exact">Exact Location</option>
              <option value="district">Broader District</option>
            </select>
            <button
              type="button"
              onClick={clearFilters}
              className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/10"
            >
              Clear
            </button>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(e) => setFilters({ ...filters, verifiedOnly: e.target.checked, page: 1 })}
            className="w-4 h-4 rounded"
          />
          <span>Identity-verified mediators only</span>
        </label>
      </div>

      {error ? (
        <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-sm text-rose-700 dark:text-rose-200 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button type="button" onClick={loadMediators} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">
            Retry
          </button>
        </div>
      ) : loading && !hasLoaded ? (
        <SkeletonGrid count={6} />
      ) : mediators.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No Mediators Found for Selected Filters"
          description="Try broadening to District-level matching or clearing location filters to discover other verified mediators."
          action={
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {mediators.map((m) => (
            <div
              key={m.userId}
              className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-elevation-1"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-mono text-[#64748B]">{m.mediatorCode}</span>
                      {m.verified && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold border border-emerald-500/25">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Verified</span>
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-base font-bold text-[#111827] dark:text-white truncate">
                      {m.displayName}
                    </h2>
                    <p className="text-xs font-medium text-[#D4A72C] truncate">{m.companyName}</p>
                  </div>
                  <StatusBadge status={m.connectionStatus} />
                </div>

                {m.bio && (
                  <p className="text-xs text-[#64748B] dark:text-slate-300 line-clamp-2">{m.bio}</p>
                )}

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10">
                    {m.experienceYears} yrs exp
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 inline-flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-[#0F9D8A]" />
                    {m.activeListingCount} active listings
                  </span>
                </div>

                {m.specializations.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {m.specializations.slice(0, 3).map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded-md bg-[#0B1F3A]/6 dark:bg-white/10 text-[10px] font-medium"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}

                <div className="text-xs text-[#64748B] dark:text-slate-400 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0F9D8A] shrink-0 mt-0.5" />
                  <span className="line-clamp-2">
                    {m.workingLocations.length > 0
                      ? m.workingLocations.map((l) => `${l.area}, ${l.city}`).join(" · ")
                      : "Working locations not configured"}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-2">
                <Link
                  href={`/dashboard/vendor/mediators/${m.userId}`}
                  className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-white/10"
                >
                  View Profile
                </Link>

                {m.connectionStatus === "CONNECT" || m.connectionStatus === "REQUEST_REJECTED" ? (
                  <button
                    type="button"
                    disabled={busyId === m.userId}
                    onClick={() => setConnectModal(m)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold disabled:opacity-50"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Connect</span>
                  </button>
                ) : m.connectionStatus === "REQUEST_SENT" ? (
                  <button
                    type="button"
                    disabled={busyId === m.userId}
                    onClick={() => handleConnectionAction(m, "CANCEL")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400 text-amber-700 dark:text-amber-300 text-xs font-semibold"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Cancel Request</span>
                  </button>
                ) : m.connectionStatus === "ACCEPT_REJECT" ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === m.userId}
                      onClick={() => handleConnectionAction(m, "ACCEPT")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === m.userId}
                      onClick={() => handleConnectionAction(m, "REJECT")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : m.connectionStatus === "CONNECTED" ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Connected</span>
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={filters.page <= 1}
            onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs text-[#64748B]">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} mediators)
          </span>
          <button
            type="button"
            disabled={filters.page >= pagination.totalPages}
            onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {/* Connect Request Modal */}
      {connectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSendConnect}
            className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Connect with {connectModal.displayName}</h3>
              <button type="button" onClick={() => setConnectModal(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-300">
              {connectModal.companyName} · Contact details stay protected until the mediator accepts according to their privacy policy.
            </p>
            <textarea
              rows={3}
              value={connectMsg}
              onChange={(e) => setConnectMsg(e.target.value)}
              placeholder="Optional introduction note (e.g., operating locations or buyer-seller focus)..."
              className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConnectModal(null)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === connectModal.userId}
                className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold disabled:opacity-50"
              >
                Send Connection Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

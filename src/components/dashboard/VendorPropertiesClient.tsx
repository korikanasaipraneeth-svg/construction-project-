"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Building2,
  Edit3,
  Eye,
  Grid3X3,
  History,
  List,
  PlusCircle,
  Search,
  Trash2,
  X,
  AlertCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import type { VendorPropertyListItem } from "@/lib/vendor-properties";
import {
  ConfirmDialog,
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatCurrency,
  formatDate,
} from "@/components/dashboard/ui";

interface ApprovalHistoryRow {
  id: string;
  previous_status: string | null;
  new_status: string;
  action: string;
  reason: string | null;
  created_at: string;
}

export default function VendorPropertiesClient({
  initialProperties,
  initialPagination,
}: {
  initialProperties: VendorPropertyListItem[];
  initialPagination: { page: number; limit: number; total: number; totalPages: number };
}) {
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(true);
  const [properties, setProperties] = useState<VendorPropertyListItem[]>(initialProperties);
  const [viewMode, setViewMode] = useState<"grid" | "table">("table");
  const [filters, setFilters] = useState({
    q: "",
    category: "ALL",
    location: "",
    status: "ALL",
    page: 1,
  });
  const [debouncedText, setDebouncedText] = useState({ q: "", location: "" });
  const [pagination, setPagination] = useState(initialPagination);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VendorPropertyListItem | null>(null);
  const [historyModal, setHistoryModal] = useState<{
    property: VendorPropertyListItem;
    history: ApprovalHistoryRow[];
  } | null>(null);

  const isFirstRender = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  // Debounce free-text search inputs (250ms) to avoid keystroke query storms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedText((prev) =>
        prev.q === filters.q && prev.location === filters.location
          ? prev
          : { q: filters.q, location: filters.location }
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [filters.q, filters.location]);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (debouncedText.q.trim()) sp.set("q", debouncedText.q.trim());
      if (filters.category !== "ALL") sp.set("category", filters.category);
      if (debouncedText.location.trim()) sp.set("location", debouncedText.location.trim());
      if (filters.status !== "ALL") sp.set("status", filters.status);
      sp.set("page", String(filters.page));

      const res = await apiFetch<{
        properties: VendorPropertyListItem[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      }>(`/api/vendor/properties?${sp.toString()}`, { signal: controller.signal });

      if (controller.signal.aborted) return;

      if (res.ok) {
        setProperties(res.data.properties || []);
        if (res.data.pagination) setPagination(res.data.pagination);
        setHasLoaded(true);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [debouncedText.q, debouncedText.location, filters.category, filters.status, filters.page]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    load();
    return () => {
      abortRef.current?.abort();
    };
  }, [load]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await apiFetch<{ error?: string }>(`/api/vendor/properties/${deleteTarget.id}`, {
      method: "DELETE",
    });
    setDeleteTarget(null);
    if (res.ok) {
      setBanner({ type: "success", text: "Property draft deleted." });
      await load();
    } else {
      setBanner({ type: "error", text: res.data.error || "Unable to delete property." });
    }
  };

  const openHistory = async (p: VendorPropertyListItem) => {
    const res = await apiFetch<{ approvalHistory: ApprovalHistoryRow[] }>(
      `/api/vendor/properties/${p.id}`
    );
    if (res.ok) {
      setHistoryModal({ property: p, history: res.data.approvalHistory || [] });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-[#111827] dark:text-white"
            style={{ fontFamily: "Manrope, sans-serif" }}
          >
            My Properties
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Manage drafts, pending approvals, published listings, and rejected resubmissions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`p-1.5 rounded-lg ${
                viewMode === "table" ? "bg-[#0B1F3A] text-white" : "text-[#64748B]"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-lg ${
                viewMode === "grid" ? "bg-[#0B1F3A] text-white" : "text-[#64748B]"
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
          </div>
          <Link
            href="/dashboard/vendor/properties/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Property</span>
          </Link>
        </div>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Filters */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
            placeholder="Search title or code..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          />
        </div>
        <input
          type="text"
          value={filters.location}
          onChange={(e) => setFilters({ ...filters, location: e.target.value, page: 1 })}
          placeholder="Filter by city/locality..."
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        />
        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        >
          <option value="ALL">All Categories</option>
          <option value="Residential Lands">Residential Lands</option>
          <option value="Open Plots">Open Plots</option>
          <option value="Apartments">Apartments</option>
          <option value="Flats">Flats</option>
          <option value="Villas">Villas</option>
          <option value="Residential Ventures">Residential Ventures</option>
          <option value="Commercial Properties">Commercial Properties</option>
          <option value="Agricultural Lands">Agricultural Lands</option>
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PENDING_APPROVAL">Pending Approval</option>
          <option value="PUBLISHED">Published</option>
          <option value="REJECTED">Rejected</option>
          <option value="RESERVED">Reserved</option>
          <option value="SOLD">Sold</option>
          <option value="RENTED">Rented</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {loading && !hasLoaded ? (
        <SkeletonGrid count={4} />
      ) : properties.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No Properties Found"
          description="Create your first property listing and submit it for Admin approval."
          action={
            <Link
              href="/dashboard/vendor/properties/new"
              className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
            >
              Add Property
            </Link>
          }
        />
      ) : viewMode === "table" ? (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {properties.map((p) => (
              <div key={p.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#64748B]">{p.property_code}</span>
                    <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">{p.title}</p>
                    <p className="text-[#64748B]">{p.category} · {p.locality}, {p.city}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                {p.status === "REJECTED" && p.rejection_reason && (
                  <p className="text-rose-600 flex items-center gap-1 text-[11px]">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>Reason: {p.rejection_reason}</span>
                  </p>
                )}
                <div className="flex items-center justify-between text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <span className="font-bold text-[#D4A72C] text-sm">{formatCurrency(p.total_price)}</span>
                  <span className="text-[#64748B]">{p.views_count} views · {p.enquiry_count} leads</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href={`/dashboard/vendor/properties/${p.id}`}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-white/15"
                  >
                    <Eye className="w-3 h-3" />
                    <span>View</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => openHistory(p)}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-white/15"
                  >
                    <History className="w-3 h-3" />
                    <span>History</span>
                  </button>
                  {p.status !== "SUSPENDED" && (
                    <Link
                      href={`/dashboard/vendor/properties/${p.id}/edit`}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-medium"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{p.status === "REJECTED" ? "Resubmit" : "Edit"}</span>
                    </Link>
                  )}
                  {["DRAFT", "REJECTED"].includes(p.status) && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      className="inline-flex items-center px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                      aria-label="Delete property"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Views / Leads</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {properties.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="py-3 px-4 font-mono font-semibold">{p.property_code}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#111827] dark:text-white">{p.title}</p>
                      <p className="text-[#64748B]">
                        {p.locality}, {p.city}
                      </p>
                      {p.status === "REJECTED" && p.rejection_reason && (
                        <p className="mt-1 text-rose-600 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>Reason: {p.rejection_reason}</span>
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">{p.category}</td>
                    <td className="py-3 px-4 font-semibold">{formatCurrency(p.total_price)}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-3 px-4">
                      {p.views_count} views · {p.enquiry_count} leads
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <Link
                        href={`/dashboard/vendor/properties/${p.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/15"
                        title="View Property Details"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => openHistory(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/15"
                        title="Approval History"
                      >
                        <History className="w-3 h-3" />
                        <span>History</span>
                      </button>
                      {p.status !== "SUSPENDED" && (
                        <Link
                          href={`/dashboard/vendor/properties/${p.id}/edit`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-medium"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{p.status === "REJECTED" ? "Resubmit" : "Edit"}</span>
                        </Link>
                      )}
                      {["DRAFT", "REJECTED"].includes(p.status) && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="inline-flex items-center p-1.5 rounded-lg border border-rose-300 text-rose-600"
                          aria-label="Delete property"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {properties.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-3 shadow-elevation-1"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-mono text-[#64748B]">{p.property_code}</span>
                <StatusBadge status={p.status} />
              </div>
              <h3 className="text-base font-bold text-[#111827] dark:text-white line-clamp-1">
                {p.title}
              </h3>
              <p className="text-xs text-[#64748B]">
                {p.category} · {p.locality}, {p.city}
              </p>
              <p className="text-lg font-bold text-[#D4A72C]">{formatCurrency(p.total_price)}</p>
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3">
                  <Link
                    href={`/dashboard/vendor/properties/${p.id}`}
                    className="text-[#0B1F3A] dark:text-white font-semibold hover:underline"
                  >
                    View
                  </Link>
                  <button
                    type="button"
                    onClick={() => openHistory(p)}
                    className="text-[#0F9D8A] font-semibold"
                  >
                    History
                  </button>
                </div>
                <Link
                  href={`/dashboard/vendor/properties/${p.id}/edit`}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] font-semibold"
                >
                  {p.status === "REJECTED" ? "Edit & Resubmit" : "Edit"}
                </Link>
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
            Page {pagination.page} of {pagination.totalPages}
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

      {/* Approval History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                Approval History · {historyModal.property.property_code}
              </h2>
              <button type="button" onClick={() => setHistoryModal(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {historyModal.history.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] text-xs space-y-1"
                >
                  <div className="flex justify-between font-semibold">
                    <span>
                      {h.action} → {h.new_status}
                    </span>
                    <span className="text-[#64748B]">{formatDate(h.created_at)}</span>
                  </div>
                  {h.reason && <p className="text-[#64748B]">{h.reason}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Property Draft"
        message={`Delete ${deleteTarget?.title} (${deleteTarget?.property_code})?`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

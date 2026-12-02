"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Building2, Download, Search, Star, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import PropertyVideoPlayer from "@/components/dashboard/PropertyVideoPlayer";
import {
  ConfirmDialog,
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatCurrency,
  formatDate,
} from "@/components/dashboard/ui";

const TABS = [
  { key: "ALL", label: "All Properties" },
  { key: "PENDING_APPROVAL", label: "Pending Approval" },
  { key: "PUBLISHED", label: "Published" },
  { key: "REJECTED", label: "Rejected" },
  { key: "RESERVED", label: "Reserved" },
  { key: "SOLD", label: "Sold" },
  { key: "REPORTED", label: "Reported" },
];

interface AdminPropertyRow {
  id: string;
  property_code: string;
  title: string;
  category: string;
  city: string;
  locality: string;
  total_area: number;
  area_unit: string;
  total_price: number;
  status: string;
  is_featured: boolean;
  is_reported: boolean;
  vendor_company: string;
  vendor_approval_status: string;
  docs_count: number;
  created_at: string;
}

interface AdminPropertyDetail {
  property: AdminPropertyRow & {
    description: string;
    full_address: string;
    vendor_name: string;
    vendor_email: string;
  };
  media: {
    id: string;
    media_type: "IMAGE" | "VIDEO" | "FLOOR_PLAN" | "BROCHURE";
    url: string;
    caption: string | null;
    is_primary: boolean;
  }[];
  documents: { id: string; document_id: string | null; doc_type: string; title: string; original_filename?: string }[];
  approvalHistory: { id: string; action: string; new_status: string; reason: string | null; created_at: string }[];
}

export default function AdminPropertiesPage() {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [tab, setTab] = useState("ALL");
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 250);
  const [properties, setProperties] = useState<AdminPropertyRow[]>([]);
  const [detail, setDetail] = useState<AdminPropertyDetail | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [dialog, setDialog] = useState<{
    prop: AdminPropertyRow;
    action: "REJECT" | "REQUEST_DOCUMENTS" | "SUSPEND";
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      sp.set("tab", tab);
      if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
      const res = await apiFetch<{ properties: AdminPropertyRow[] }>(
        `/api/admin/properties?${sp.toString()}`
      );
      if (res.ok) {
        setProperties(res.data.properties || []);
        setHasLoaded(true);
      }
    } finally {
      setLoading(false);
    }
  }, [tab, debouncedQ]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (id: string) => {
    const res = await apiFetch<AdminPropertyDetail>(`/api/admin/properties/${id}`);
    if (res.ok) setDetail(res.data);
  };

  const runAction = async (
    propertyId: string,
    action: string,
    reason = "",
    requestedDocuments: string[] = []
  ) => {
    setBanner(null);
    const res = await apiFetch<{ error?: string; status?: string }>(
      `/api/admin/properties/${propertyId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ action, reason, requestedDocuments }),
      }
    );
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Action failed." });
      return;
    }
    setBanner({ type: "success", text: `Property updated (${action.replace(/_/g, " ")}).` });
    if (detail?.property.id === propertyId) {
      await openDetail(propertyId);
    }
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          Property Management & Approval
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Independently verify and approve each property listing before it becomes visible to buyers on the marketplace.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                tab === t.key
                  ? "bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A]"
                  : "bg-white dark:bg-[#0B1F3A]/60 border border-[#E2E8F0] dark:border-white/10 text-[#64748B]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search title, code, city, vendor..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-sm"
          />
        </div>
      </div>

      {loading && !hasLoaded ? (
        <SkeletonGrid count={4} />
      ) : properties.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No Properties in This Tab"
          description="Select another tab or search term to inspect properties."
        />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {properties.map((p) => (
              <div key={p.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#64748B]">{p.property_code}</span>
                    <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">{p.title}</p>
                    <p className="text-[#64748B]">{p.vendor_company} · {p.locality}, {p.city}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge status={p.status} />
                    {p.is_featured && <Star className="w-3.5 h-3.5 text-[#D4A72C] fill-[#D4A72C]" />}
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <span>{p.category}</span>
                  <span className="font-bold text-[#D4A72C] text-sm">{formatCurrency(p.total_price)}</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openDetail(p.id)}
                    className="px-3 py-2 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-white/15"
                  >
                    Review
                  </button>
                  {["PENDING_APPROVAL", "APPROVED", "REJECTED"].includes(p.status) && (
                    <button
                      type="button"
                      onClick={() => runAction(p.id, "APPROVE_AND_PUBLISH")}
                      className="px-3 py-2 min-h-[36px] rounded-lg bg-[#0F9D8A] text-white font-semibold"
                    >
                      Approve & Publish
                    </button>
                  )}
                  {p.status === "PENDING_APPROVAL" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setDialog({ prop: p, action: "REQUEST_DOCUMENTS" })}
                        className="px-3 py-2 min-h-[36px] rounded-lg bg-amber-500 text-white"
                      >
                        Req Docs
                      </button>
                      <button
                        type="button"
                        onClick={() => setDialog({ prop: p, action: "REJECT" })}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {p.status === "PUBLISHED" && (
                    <>
                      <button
                        type="button"
                        onClick={() => runAction(p.id, p.is_featured ? "UNFEATURE" : "FEATURE")}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-[#D4A72C] text-[#916F13] dark:text-[#F5E3A1]"
                      >
                        {p.is_featured ? "Unfeature" : "Feature"}
                      </button>
                      <button
                        type="button"
                        onClick={() => runAction(p.id, "UNPUBLISH")}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-white/15"
                      >
                        Unpublish
                      </button>
                      <button
                        type="button"
                        onClick={() => setDialog({ prop: p, action: "SUSPEND" })}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                      >
                        Suspend
                      </button>
                    </>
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
                  <th className="py-3 px-4">Property & Vendor</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {properties.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="py-3 px-4 font-mono font-semibold">{p.property_code}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#111827] dark:text-white">{p.title}</p>
                      <p className="text-[#64748B]">{p.vendor_company} · {p.locality}, {p.city}</p>
                    </td>
                    <td className="py-3 px-4">{p.category}</td>
                    <td className="py-3 px-4 font-semibold">{formatCurrency(p.total_price)}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={p.status} />
                        {p.is_featured && (
                          <Star className="w-3.5 h-3.5 text-[#D4A72C] fill-[#D4A72C]" />
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openDetail(p.id)}
                        className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/15"
                      >
                        Review
                      </button>
                      {["PENDING_APPROVAL", "APPROVED", "REJECTED"].includes(p.status) && (
                        <button
                          type="button"
                          onClick={() => runAction(p.id, "APPROVE_AND_PUBLISH")}
                          className="px-2.5 py-1 rounded-lg bg-[#0F9D8A] text-white font-semibold"
                        >
                          Approve & Publish
                        </button>
                      )}
                      {p.status === "PENDING_APPROVAL" && (
                        <>
                          <button
                            type="button"
                            onClick={() => setDialog({ prop: p, action: "REQUEST_DOCUMENTS" })}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-white"
                          >
                            Req Docs
                          </button>
                          <button
                            type="button"
                            onClick={() => setDialog({ prop: p, action: "REJECT" })}
                            className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {p.status === "PUBLISHED" && (
                        <>
                          <button
                            type="button"
                            onClick={() => runAction(p.id, p.is_featured ? "UNFEATURE" : "FEATURE")}
                            className="px-2.5 py-1 rounded-lg border border-[#D4A72C] text-[#916F13] dark:text-[#F5E3A1]"
                          >
                            {p.is_featured ? "Unfeature" : "Feature"}
                          </button>
                          <button
                            type="button"
                            onClick={() => runAction(p.id, "UNPUBLISH")}
                            className="px-2.5 py-1 rounded-lg border border-[#E2E8F0]"
                          >
                            Unpublish
                          </button>
                          <button
                            type="button"
                            onClick={() => setDialog({ prop: p, action: "SUSPEND" })}
                            className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600"
                          >
                            Suspend
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-start border-b border-[#E2E8F0] dark:border-white/10 pb-3">
              <div>
                <p className="text-xs font-mono text-[#64748B]">{detail.property.property_code}</p>
                <h2 className="text-lg font-bold">{detail.property.title}</h2>
                <p className="text-xs text-[#64748B]">{detail.property.full_address}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)}><X className="w-5 h-5" /></button>
            </div>

            <p className="text-xs leading-relaxed">{detail.property.description}</p>

            {/* Property Images & Walkthrough Video Preview */}
            {(() => {
              const images = (detail.media || []).filter((m) => m.media_type === "IMAGE");
              const video = (detail.media || []).find((m) => m.media_type === "VIDEO") || null;
              if (images.length === 0 && !video) return null;
              return (
                <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-white/10">
                  {images.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase text-[#64748B]">
                        Property Images ({images.length})
                      </h3>
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {images.map((img) => (
                          <a
                            key={img.id}
                            href={img.url}
                            target="_blank"
                            rel="noreferrer"
                            className="w-24 h-16 rounded-lg overflow-hidden border border-[#E2E8F0] dark:border-white/15 shrink-0 block"
                          >
                            <img
                              src={img.url}
                              alt={img.caption || detail.property.title}
                              className="w-full h-full object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                  {video && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase text-[#64748B]">
                        Property Walkthrough Video
                      </h3>
                      <PropertyVideoPlayer
                        url={video.url}
                        caption={video.caption}
                        title={detail.property.title}
                      />
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase text-[#64748B]">Property Legal Documents ({detail.documents.length})</h3>
              {detail.documents.length === 0 ? (
                <p className="text-xs text-[#64748B]">No property legal documents attached.</p>
              ) : (
                detail.documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] text-xs">
                    <span><strong>{d.doc_type}:</strong> {d.title}</span>
                    {d.document_id && (
                      <a href={`/api/documents/${d.document_id}`} className="inline-flex items-center gap-1 text-[#0F9D8A] font-semibold">
                        <Download className="w-3.5 h-3.5" /> Download
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase text-[#64748B]">Approval History</h3>
              {detail.approvalHistory.map((h) => (
                <div key={h.id} className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{h.action} → {h.new_status}</span>
                    <span className="text-[#64748B]">{formatDate(h.created_at)}</span>
                  </div>
                  {h.reason && <p className="text-[#64748B] mt-0.5">{h.reason}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(dialog)}
        title={
          dialog?.action === "REJECT"
            ? "Reject Property Listing"
            : dialog?.action === "SUSPEND"
            ? "Suspend Property Listing"
            : "Request Additional Property Documents"
        }
        message={`Property: ${dialog?.prop.title} (${dialog?.prop.property_code})`}
        confirmLabel="Submit"
        requireReason={true}
        reasonLabel="Reason / Requested Documents"
        onCancel={() => setDialog(null)}
        onConfirm={(reason) => {
          if (!dialog) return;
          const { prop, action } = dialog;
          setDialog(null);
          runAction(
            prop.id,
            action,
            reason,
            action === "REQUEST_DOCUMENTS" ? reason.split(",").map((s) => s.trim()).filter(Boolean) : []
          );
        }}
      />
    </div>
  );
}

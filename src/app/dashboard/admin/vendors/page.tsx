"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Download, Search, UserCheck, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import {
  ConfirmDialog,
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatDate,
} from "@/components/dashboard/ui";

const TABS = [
  { key: "ALL", label: "All Vendors" },
  { key: "PENDING", label: "Pending Approval" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "DOCUMENTS_REQUIRED", label: "Documents Required" },
  { key: "SUSPENDED", label: "Suspended" },
];

interface VendorRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  company_name: string;
  gstin: string;
  vendor_type: string;
  vendor_category: string;
  approval_status: string;
  rejection_reason: string | null;
  properties_count: number;
  enquiries_count: number;
  bookings_count: number;
  documents_count: number;
  created_at: string;
}

interface VendorDetail {
  vendor: VendorRow & { business_address?: string; rera_registration?: string; annual_turnover?: string };
  documents: { id: string; original_filename: string; category: string; status: string; created_at: string }[];
  properties: { id: string; property_code: string; title: string; status: string; city: string }[];
  history: { id: string; action: string; previous_status: string | null; new_status: string; reason: string | null; created_at: string }[];
}

export default function AdminVendorsPage() {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [tab, setTab] = useState("ALL");
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 250);
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [detail, setDetail] = useState<VendorDetail | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [actionDialog, setActionDialog] = useState<{
    vendor: VendorRow;
    action: "REJECT" | "REQUEST_DOCUMENTS" | "SUSPEND";
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (tab !== "ALL") sp.set("status", tab);
      if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
      const res = await apiFetch<{ vendors: VendorRow[] }>(`/api/admin/vendors?${sp.toString()}`);
      if (res.ok) {
        setVendors(res.data.vendors || []);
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
    const res = await apiFetch<VendorDetail>(`/api/admin/vendors/${id}`);
    if (res.ok) setDetail(res.data);
  };

  const runAction = async (
    vendorId: string,
    action: "APPROVE" | "REJECT" | "REQUEST_DOCUMENTS" | "SUSPEND" | "REACTIVATE",
    reason = "",
    requestedDocuments: string[] = []
  ) => {
    setBanner(null);
    const res = await apiFetch<{ error?: string; approvalStatus?: string }>(
      `/api/admin/vendors/${vendorId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ action, reason, requestedDocuments }),
      }
    );
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Action failed." });
      return;
    }
    setBanner({
      type: "success",
      text: `Vendor updated to ${res.data.approvalStatus}.`,
    });
    if (detail?.vendor.id === vendorId) {
      await openDetail(vendorId);
    }
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          Vendor Management & Approval
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Review new vendor registrations, verify compliance documents, approve, reject, request documents, or suspend vendors.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Tabs + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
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
            placeholder="Search company, GSTIN, email..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-sm"
          />
        </div>
      </div>

      {loading && !hasLoaded ? (
        <SkeletonGrid count={4} />
      ) : vendors.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No Vendors in This View"
          description="Switch status tabs or clear search filters to view other vendor accounts."
        />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {vendors.map((v) => (
              <div key={v.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">{v.company_name}</p>
                    <p className="text-[#64748B] break-all">{v.full_name} · {v.email}</p>
                  </div>
                  <StatusBadge status={v.approval_status} />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <div>
                    <span className="text-[#64748B] block">GSTIN / Type</span>
                    <span className="font-mono font-medium block">{v.gstin}</span>
                    <span className="text-[#64748B]">{v.vendor_type}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Activity</span>
                    <span>{v.properties_count} props · {v.documents_count} docs · {v.bookings_count} bkg</span>
                    <p className="text-[10px] text-[#64748B]">{formatDate(v.created_at)}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openDetail(v.id)}
                    className="px-3 py-2 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-white/15"
                  >
                    Inspect
                  </button>
                  {["PENDING", "DOCUMENTS_REQUIRED", "REJECTED"].includes(v.approval_status) && (
                    <button
                      type="button"
                      onClick={() => runAction(v.id, "APPROVE")}
                      className="px-3 py-2 min-h-[36px] rounded-lg bg-[#0F9D8A] text-white font-semibold"
                    >
                      Approve
                    </button>
                  )}
                  {["PENDING", "DOCUMENTS_REQUIRED"].includes(v.approval_status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => setActionDialog({ vendor: v, action: "REQUEST_DOCUMENTS" })}
                        className="px-3 py-2 min-h-[36px] rounded-lg bg-amber-500 text-white"
                      >
                        Req Docs
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionDialog({ vendor: v, action: "REJECT" })}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {v.approval_status === "APPROVED" && (
                    <button
                      type="button"
                      onClick={() => setActionDialog({ vendor: v, action: "SUSPEND" })}
                      className="px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                    >
                      Suspend
                    </button>
                  )}
                  {v.approval_status === "SUSPENDED" && (
                    <button
                      type="button"
                      onClick={() => runAction(v.id, "REACTIVATE")}
                      className="px-3 py-2 min-h-[36px] rounded-lg bg-[#0F9D8A] text-white font-semibold"
                    >
                      Reactivate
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
                  <th className="py-3 px-4">Company & Contact</th>
                  <th className="py-3 px-4">GSTIN / Type</th>
                  <th className="py-3 px-4">Activity</th>
                  <th className="py-3 px-4">Approval Status</th>
                  <th className="py-3 px-4">Registered</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#111827] dark:text-white">{v.company_name}</p>
                      <p className="text-[#64748B]">{v.full_name} · {v.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-mono">{v.gstin}</p>
                      <p className="text-[#64748B]">{v.vendor_type}</p>
                    </td>
                    <td className="py-3 px-4">
                      {v.properties_count} props · {v.documents_count} docs · {v.bookings_count} bkg
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={v.approval_status} />
                    </td>
                    <td className="py-3 px-4">{formatDate(v.created_at)}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openDetail(v.id)}
                        className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/15"
                      >
                        Inspect
                      </button>
                      {["PENDING", "DOCUMENTS_REQUIRED", "REJECTED"].includes(v.approval_status) && (
                        <button
                          type="button"
                          onClick={() => runAction(v.id, "APPROVE")}
                          className="px-2.5 py-1 rounded-lg bg-[#0F9D8A] text-white font-semibold"
                        >
                          Approve
                        </button>
                      )}
                      {["PENDING", "DOCUMENTS_REQUIRED"].includes(v.approval_status) && (
                        <>
                          <button
                            type="button"
                            onClick={() => setActionDialog({ vendor: v, action: "REQUEST_DOCUMENTS" })}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-white"
                          >
                            Req Docs
                          </button>
                          <button
                            type="button"
                            onClick={() => setActionDialog({ vendor: v, action: "REJECT" })}
                            className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {v.approval_status === "APPROVED" && (
                        <button
                          type="button"
                          onClick={() => setActionDialog({ vendor: v, action: "SUSPEND" })}
                          className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600"
                        >
                          Suspend
                        </button>
                      )}
                      {v.approval_status === "SUSPENDED" && (
                        <button
                          type="button"
                          onClick={() => runAction(v.id, "REACTIVATE")}
                          className="px-2.5 py-1 rounded-lg bg-[#0F9D8A] text-white font-semibold"
                        >
                          Reactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Vendor Detail Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E2E8F0] dark:border-white/10 pb-3">
              <div>
                <h2 className="text-lg font-bold">{detail.vendor.company_name}</h2>
                <p className="text-xs text-[#64748B]">
                  {detail.vendor.full_name} · {detail.vendor.email} · {detail.vendor.phone}
                </p>
              </div>
              <button type="button" onClick={() => setDetail(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <p><strong>GSTIN:</strong> {detail.vendor.gstin}</p>
              <p><strong>RERA:</strong> {detail.vendor.rera_registration || "—"}</p>
              <p><strong>Turnover:</strong> {detail.vendor.annual_turnover}</p>
              <p><strong>Status:</strong> <StatusBadge status={detail.vendor.approval_status} /></p>
              <p className="sm:col-span-2"><strong>Business Address:</strong> {detail.vendor.business_address || "—"}</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase text-[#64748B]">Uploaded Documents ({detail.documents.length})</h3>
              {detail.documents.length === 0 ? (
                <p className="text-xs text-[#64748B]">No documents uploaded.</p>
              ) : (
                detail.documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] text-xs">
                    <span>{d.original_filename} ({d.category})</span>
                    <a href={`/api/documents/${d.id}`} className="inline-flex items-center gap-1 text-[#0F9D8A] font-semibold">
                      <Download className="w-3.5 h-3.5" /> Download
                    </a>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase text-[#64748B]">Approval History</h3>
              {detail.history.map((h) => (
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
        open={Boolean(actionDialog)}
        title={
          actionDialog?.action === "REJECT"
            ? "Reject Vendor Application"
            : actionDialog?.action === "SUSPEND"
            ? "Suspend Vendor Account"
            : "Request Additional Documents"
        }
        message={`Update vendor ${actionDialog?.vendor.company_name}?`}
        confirmLabel="Submit"
        requireReason={true}
        reasonLabel={
          actionDialog?.action === "REQUEST_DOCUMENTS"
            ? "Specify requested documents / instructions"
            : "Reason"
        }
        onCancel={() => setActionDialog(null)}
        onConfirm={(reason) => {
          if (!actionDialog) return;
          const { vendor, action } = actionDialog;
          setActionDialog(null);
          runAction(
            vendor.id,
            action,
            reason,
            action === "REQUEST_DOCUMENTS"
              ? reason.split(",").map((s) => s.trim()).filter(Boolean)
              : []
          );
        }}
      />
    </div>
  );
}

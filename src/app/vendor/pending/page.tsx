"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Clock,
  FileText,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Upload,
  CheckCircle2,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { StatusBadge, ToastBanner, formatDate } from "@/components/dashboard/ui";

interface VendorProfileData {
  company_name: string;
  authorized_signatory: string;
  gstin: string;
  vendor_type: string;
  vendor_category: string;
  approval_status: "PENDING" | "APPROVED" | "REJECTED" | "DOCUMENTS_REQUIRED" | "SUSPENDED";
  rejection_reason: string | null;
  requested_documents: string[];
  email: string;
  registered_at: string;
}

interface DocItem {
  id: string;
  original_filename: string;
  category: string;
  status: string;
  created_at: string;
}

interface HistoryItem {
  id: string;
  previous_status: string | null;
  new_status: string;
  action: string;
  reason: string | null;
  created_at: string;
}

export default function VendorPendingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<VendorProfileData | null>(null);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [docCategory, setDocCategory] = useState("vendor_gst");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [resubmitNote, setResubmitNote] = useState("");
  const [resubmitting, setResubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await apiFetch<{ authenticated: boolean; user?: { role: string } | null }>(
        "/api/auth/me"
      );
      if (!meRes.ok || !meRes.data.authenticated || !meRes.data.user) {
        router.replace("/login");
        return;
      }
      if (meRes.data.user.role !== "vendor") {
        router.replace("/dashboard/user");
        return;
      }

      const res = await apiFetch<{
        vendorProfile: VendorProfileData;
        documents: DocItem[];
        history: HistoryItem[];
      }>("/api/vendor/status");

      if (res.ok && res.data.vendorProfile) {
        if (res.data.vendorProfile.approval_status === "APPROVED") {
          router.replace("/dashboard/vendor");
          return;
        }
        setProfile(res.data.vendorProfile);
        setDocs(res.data.documents || []);
        setHistory(res.data.history || []);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setBanner(null);
    try {
      const fd = new FormData();
      fd.append("category", docCategory);
      fd.append("file", file);
      const res = await apiFetch<{ document?: DocItem; error?: string }>("/api/documents", {
        method: "POST",
        body: fd,
      });
      if (!res.ok || !res.data.document) {
        setBanner({ type: "error", text: res.data.error || "Upload failed." });
        return;
      }
      setDocs((prev) => [res.data.document!, ...prev]);
      setFile(null);
      setBanner({ type: "success", text: "Compliance document uploaded securely." });
    } finally {
      setUploading(false);
    }
  };

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResubmitting(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string }>("/api/vendor/status", {
        method: "POST",
        body: JSON.stringify({ note: resubmitNote }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Resubmission failed." });
        return;
      }
      setResubmitNote("");
      setBanner({ type: "success", text: "Application resubmitted to Admin for approval!" });
      await load();
    } finally {
      setResubmitting(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch("/api/auth/logout", { method: "POST" }, false);
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#06101E] flex items-center justify-center p-6">
        <div className="animate-spin w-8 h-8 border-4 border-[#D4A72C] border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!profile) return null;

  const status = profile.approval_status;
  const canUploadOrResubmit = status === "PENDING" || status === "DOCUMENTS_REQUIRED" || status === "REJECTED";

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#06101E] text-[#111827] dark:text-white p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0B1F3A] text-white rounded-2xl p-4 sm:p-6 shadow-elevation-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#F5E3A1] to-[#D4A72C] text-[#0B1F3A] font-bold flex items-center justify-center shrink-0">
              AC
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                Vendor Account Verification Portal
              </h1>
              <p className="text-xs text-slate-300 break-words">
                {profile.company_name} · GSTIN: {profile.gstin}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium flex-1 sm:flex-none"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check Status</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-medium flex-1 sm:flex-none"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        <ToastBanner banner={banner} onClose={() => setBanner(null)} />

        {/* Status Card */}
        <div className="bg-white dark:bg-[#0B1F3A]/80 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4 shadow-elevation-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {status === "PENDING" ? (
                <Clock className="w-6 h-6 text-amber-500" />
              ) : status === "DOCUMENTS_REQUIRED" ? (
                <AlertTriangle className="w-6 h-6 text-orange-500" />
              ) : (
                <ShieldAlert className="w-6 h-6 text-rose-500" />
              )}
              <div>
                <h2 className="text-lg font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                  {status === "PENDING"
                    ? "Your Vendor Application Is Pending Admin Approval"
                    : status === "DOCUMENTS_REQUIRED"
                    ? "Additional Verification Documents Required"
                    : status === "REJECTED"
                    ? "Vendor Application Was Rejected"
                    : "Vendor Account Suspended"}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Registered on {formatDate(profile.registered_at)} · Access to the Vendor Dashboard is strictly blocked until Platform Admin approves your account.
                </p>
              </div>
            </div>
            <StatusBadge status={status} />
          </div>

          {profile.rejection_reason && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-700/40 text-sm text-rose-800 dark:text-rose-200">
              <p className="font-semibold text-xs uppercase tracking-wider mb-1">Admin Review Note:</p>
              <p>{profile.rejection_reason}</p>
            </div>
          )}

          {Array.isArray(profile.requested_documents) && profile.requested_documents.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700/40 text-sm">
              <p className="font-semibold text-xs uppercase tracking-wider text-amber-800 dark:text-amber-200 mb-2">
                Requested Documents:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-amber-900 dark:text-amber-100">
                {profile.requested_documents.map((doc, idx) => (
                  <li key={idx}>{doc}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Upload Documents & Resubmit */}
        {canUploadOrResubmit && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#0B1F3A]/80 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D4A72C]" />
                <h3 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                  Upload Identity & Business Documents
                </h3>
              </div>
              <form onSubmit={handleUpload} className="space-y-3">
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                >
                  <option value="vendor_gst">GST Registration Certificate</option>
                  <option value="vendor_cin">CIN / MSME Incorporation</option>
                  <option value="vendor_identity">Authorized Signatory ID (PAN / Passport)</option>
                  <option value="vendor_license">RERA / Developer License</option>
                </select>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="w-full text-xs file:mr-3 file:px-3 file:py-2 file:rounded-xl file:border-0 file:bg-[#0B1F3A] file:text-white dark:file:bg-[#D4A72C] dark:file:text-[#0B1F3A]"
                />
                <button
                  type="submit"
                  disabled={!file || uploading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F9D8A] text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? "Uploading..." : "Upload Document"}</span>
                </button>
              </form>

              <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 space-y-2">
                <p className="text-xs font-semibold text-[#64748B]">Uploaded Documents ({docs.length})</p>
                {docs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 text-xs py-1.5">
                    <span className="truncate min-w-0">{d.original_filename}</span>
                    <StatusBadge status={d.status} />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#0B1F3A]/80 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#D4A72C]" />
                <h3 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                  {status === "PENDING" ? "Application Review Timeline" : "Resubmit Application for Approval"}
                </h3>
              </div>

              {status !== "PENDING" ? (
                <form onSubmit={handleResubmit} className="space-y-3">
                  <p className="text-xs text-[#64748B] dark:text-slate-300">
                    Once you have uploaded the requested documents or resolved the review notes, resubmit your vendor application to Platform Admin.
                  </p>
                  <textarea
                    rows={3}
                    value={resubmitNote}
                    onChange={(e) => setResubmitNote(e.target.value)}
                    placeholder="Summary of updated documents or corrections..."
                    className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                  />
                  <button
                    type="submit"
                    disabled={resubmitting}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{resubmitting ? "Resubmitting..." : "Resubmit for Admin Review"}</span>
                  </button>
                </form>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                  Our Platform Admin team reviews vendor credentials, GSTIN/RERA validity, and submitted documents before unlocking property listing privileges.
                </p>
              )}

              <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 space-y-2">
                <p className="text-xs font-semibold text-[#64748B]">Approval History</p>
                {history.map((h) => (
                  <div key={h.id} className="text-xs p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E]">
                    <div className="flex justify-between font-semibold">
                      <span>{h.action} → {h.new_status}</span>
                      <span className="text-[#64748B]">{formatDate(h.created_at)}</span>
                    </div>
                    {h.reason && <p className="mt-1 text-[#64748B]">{h.reason}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="text-center text-xs text-[#64748B]">
          <Link href="/" className="hover:underline">
            Return to Anuradha Construction Homepage
          </Link>
        </div>
      </div>
    </div>
  );
}

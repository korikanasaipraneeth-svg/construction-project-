"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Lock, Save, ShieldCheck, Upload, FileText, Download, User as UserIcon, LifeBuoy } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import type { ProfilePageInitialData } from "@/lib/dashboard-data";
import { SkeletonGrid, StatusBadge, ToastBanner, formatDate } from "./ui";
import VendorMediatorProfileSection from "./VendorMediatorProfileSection";

interface DocRow {
  id: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  category: string;
  status: string;
  created_at: string;
}

export default function ProfileSettingsPanel({
  mode,
  initialData,
}: {
  mode: "user" | "vendor";
  initialData?: ProfilePageInitialData;
}) {
  const initUser = initialData?.user || null;
  const initProfile = initialData?.profile || null;
  const [loading, setLoading] = useState(!initialData);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [user, setUser] = useState<Record<string, unknown> | null>(initUser);
  const [profile, setProfile] = useState<Record<string, unknown> | null>(initProfile);
  const [docs, setDocs] = useState<DocRow[]>(initialData?.documents || []);

  const [form, setForm] = useState(() => ({
    fullName: String(initUser?.fullName || ""),
    phone: String(initUser?.phone || ""),
    address: String(initUser?.address || ""),
    city: String(initUser?.city || ""),
    state: String(initUser?.state || ""),
    pincode: String(initUser?.pincode || ""),
    mfaEnabled: initUser ? Boolean(initUser.mfaEnabled) : true,
    residenceType: String(initProfile?.residence_type || "Resident Indian (Domestic)"),
    propertyInterest: String(initProfile?.property_interest || "Luxury Villas & Estates"),
    companyName: String(initProfile?.company_name || ""),
    authorizedSignatory: String(initProfile?.authorized_signatory || ""),
    businessAddress: String(initProfile?.business_address || ""),
    reraRegistration: String(initProfile?.rera_registration || ""),
    vendorType: String(initProfile?.vendor_type || "Property Developer / Builder"),
    vendorCategory: String(initProfile?.vendor_category || "Residential Properties & Villas"),
    annualTurnover: String(initProfile?.annual_turnover || "₹5 Cr - ₹25 Cr"),
  }));

  const [pwd, setPwd] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });
  const [saving, setSaving] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);

  const [docCategory, setDocCategory] = useState(mode === "vendor" ? "vendor_gst" : "kyc_id");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [queries, setQueries] = useState<ProfilePageInitialData["queries"]>(
    initialData?.queries || []
  );
  const [queryForm, setQueryForm] = useState({
    category: "User Support",
    subject: "",
    description: "",
  });
  const [submittingQuery, setSubmittingQuery] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, dRes, qRes] = await Promise.all([
        apiFetch<{ user: Record<string, unknown>; profile: Record<string, unknown> | null }>("/api/profile"),
        apiFetch<{ documents: DocRow[] }>("/api/documents"),
        apiFetch<{ queries: typeof queries }>("/api/queries"),
      ]);
      if (pRes.ok && pRes.data.user) {
        const u = pRes.data.user;
        const p = pRes.data.profile || {};
        setUser(u);
        setProfile(p);
        setForm({
          fullName: String(u.fullName || ""),
          phone: String(u.phone || ""),
          address: String(u.address || ""),
          city: String(u.city || ""),
          state: String(u.state || ""),
          pincode: String(u.pincode || ""),
          mfaEnabled: Boolean(u.mfaEnabled),
          residenceType: String(p.residence_type || "Resident Indian (Domestic)"),
          propertyInterest: String(p.property_interest || "Luxury Villas & Estates"),
          companyName: String(p.company_name || ""),
          authorizedSignatory: String(p.authorized_signatory || ""),
          businessAddress: String(p.business_address || ""),
          reraRegistration: String(p.rera_registration || ""),
          vendorType: String(p.vendor_type || "Property Developer / Builder"),
          vendorCategory: String(p.vendor_category || "Residential Properties & Villas"),
          annualTurnover: String(p.annual_turnover || "₹5 Cr - ₹25 Cr"),
        });
      }
      if (dRes.ok) setDocs(dRes.data.documents || []);
      if (qRes.ok) setQueries(qRes.data.queries || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialData) return;
    load();
  }, [initialData, load]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const payload: Record<string, unknown> = {
        fullName: form.fullName,
        phone: form.phone,
        address: form.address,
        city: form.city,
        state: form.state,
        pincode: form.pincode,
        mfaEnabled: form.mfaEnabled,
      };
      if (mode === "user") {
        payload.residenceType = form.residenceType;
        payload.propertyInterest = form.propertyInterest;
      } else {
        payload.companyName = form.companyName;
        payload.authorizedSignatory = form.authorizedSignatory;
        payload.businessAddress = form.businessAddress;
        payload.reraRegistration = form.reraRegistration;
        payload.vendorType = form.vendorType;
        payload.vendorCategory = form.vendorCategory;
        payload.annualTurnover = form.annualTurnover;
      }

      const res = await apiFetch<{ message?: string; error?: string }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to update profile." });
        return;
      }
      setBanner({ type: "success", text: "Profile & security preferences saved." });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPwd(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string; message?: string }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify(pwd),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Password update failed." });
        return;
      }
      setPwd({ currentPassword: "", newPassword: "", confirmNewPassword: "" });
      setBanner({ type: "success", text: res.data.message || "Password changed securely." });
    } finally {
      setChangingPwd(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile) return;
    setUploading(true);
    setBanner(null);
    try {
      const fd = new FormData();
      fd.append("category", docCategory);
      fd.append("file", docFile);
      const res = await apiFetch<{ document?: DocRow; error?: string }>("/api/documents", {
        method: "POST",
        body: fd,
      });
      if (!res.ok || !res.data.document) {
        setBanner({ type: "error", text: res.data.error || "Document upload failed." });
        return;
      }
      setDocs((prev) => [res.data.document!, ...prev]);
      setDocFile(null);
      setBanner({ type: "success", text: "Document uploaded and verified." });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingQuery(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ query?: { query_code: string }; error?: string }>("/api/queries", {
        method: "POST",
        body: JSON.stringify(queryForm),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Unable to submit support query." });
        return;
      }
      setQueryForm({ category: "User Support", subject: "", description: "" });
      setBanner({ type: "success", text: `Support query ${res.data.query?.query_code} submitted.` });
      await load();
    } finally {
      setSubmittingQuery(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-2xl font-bold text-[#111827] dark:text-white"
          style={{ fontFamily: "Manrope, sans-serif" }}
        >
          {mode === "vendor" ? "Vendor Profile & Compliance" : "My Profile & Security"}
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Manage account information, verification status, documents, and security settings.
        </p>
      </div>

      {loading ? (
        <SkeletonGrid count={4} />
      ) : (
        <>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Account Verification Summary */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0B1F3A] text-[#D4A72C] flex items-center justify-center">
            <UserIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#111827] dark:text-white">
              {String(user?.fullName || "")} · <span className="text-xs font-normal text-[#64748B]">{String(user?.email || "")}</span>
            </p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <StatusBadge status={user?.emailVerified ? "VERIFIED" : "PENDING"} />
              {mode === "vendor" ? (
                <StatusBadge status={String(profile?.approval_status || "PENDING")} />
              ) : (
                <StatusBadge status={String(profile?.kyc_status || "pending")} />
              )}
              {mode === "vendor" && Boolean(profile?.gstin) && (
                <span className="text-xs font-mono text-[#64748B] dark:text-slate-300">
                  GSTIN: {String(profile?.gstin)}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#0F9D8A] font-medium">
          <ShieldCheck className="w-4 h-4" />
          <span>{form.mfaEnabled ? "Email OTP MFA Enabled" : "MFA Optional"}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-2 bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4 shadow-elevation-1"
        >
          <h2 className="text-base font-semibold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Personal & {mode === "vendor" ? "Company" : "Address"} Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
          </div>

          {mode === "vendor" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">Company Name</label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">RERA Registration</label>
                <input
                  type="text"
                  value={form.reraRegistration}
                  onChange={(e) => setForm({ ...form, reraRegistration: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">Business Address</label>
                <input
                  type="text"
                  value={form.businessAddress}
                  onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">Residential / Mailing Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">State</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">PIN Code</label>
              <input
                type="text"
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={form.mfaEnabled}
              onChange={(e) => setForm({ ...form, mfaEnabled: e.target.checked })}
              className="w-4 h-4 rounded text-[#0B1F3A]"
            />
            <span className="text-xs font-medium text-[#111827] dark:text-slate-200">
              Require 6-digit Email OTP Multi-Factor Authentication (MFA) on sign-in
            </span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-sm font-medium hover:opacity-90 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </form>

        {/* Password Change */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4 shadow-elevation-1 h-fit"
        >
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#D4A72C]" />
            <h2 className="text-base font-semibold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
              Change Password
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">Current Password</label>
            <input
              type="password"
              value={pwd.currentPassword}
              onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
              required
              className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">New Password (10+ chars)</label>
            <input
              type="password"
              value={pwd.newPassword}
              onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
              required
              minLength={10}
              className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">Confirm New Password</label>
            <input
              type="password"
              value={pwd.confirmNewPassword}
              onChange={(e) => setPwd({ ...pwd, confirmNewPassword: e.target.value })}
              required
              minLength={10}
              className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={changingPwd}
            className="w-full py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-sm font-medium hover:opacity-90 disabled:opacity-50"
          >
            {changingPwd ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>

      {mode === "vendor" && <VendorMediatorProfileSection />}

      {/* Document Vault */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4 shadow-elevation-1">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#D4A72C]" />
            <h2 className="text-base font-semibold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
              Verification & Compliance Documents
            </h2>
          </div>
          <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-2">
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
              className="h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
            >
              {mode === "vendor" ? (
                <>
                  <option value="vendor_gst">GST Certificate</option>
                  <option value="vendor_cin">CIN / Incorporation</option>
                  <option value="vendor_identity">Signatory ID</option>
                  <option value="vendor_license">RERA / Trade License</option>
                </>
              ) : (
                <>
                  <option value="kyc_id">KYC Government ID</option>
                  <option value="architectural_brief">Supporting Document</option>
                </>
              )}
            </select>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              className="text-xs file:mr-2 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-[#0B1F3A] file:text-white dark:file:bg-[#D4A72C] dark:file:text-[#0B1F3A]"
            />
            <button
              type="submit"
              disabled={!docFile || uploading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F9D8A] text-white text-xs font-medium disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? "Uploading..." : "Upload"}</span>
            </button>
          </form>
        </div>

        {docs.length === 0 ? (
          <p className="text-sm text-[#64748B] dark:text-slate-400">No documents uploaded yet.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-white/10">
            {docs.map((d) => (
              <div key={d.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#111827] dark:text-white truncate">{d.original_filename}</p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {d.category} · {(d.size_bytes / 1024).toFixed(1)} KB · {formatDate(d.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={d.status} />
                  <a
                    href={`/api/documents/${d.id}`}
                    className="p-2 rounded-lg border border-[#E2E8F0] dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10"
                    aria-label={`Download ${d.original_filename}`}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Support Queries & Complaints */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4 shadow-elevation-1">
        <div className="flex items-center gap-2">
          <LifeBuoy className="w-4 h-4 text-[#0F9D8A]" />
          <h2 className="text-base font-semibold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Support Queries & Complaints
          </h2>
        </div>

        <form onSubmit={handleSubmitQuery} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={queryForm.category}
            onChange={(e) => setQueryForm({ ...queryForm, category: e.target.value })}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
          >
            <option value="User Support">User Support</option>
            <option value="Property Complaint">Property Complaint</option>
            <option value="Vendor Complaint">Vendor Complaint</option>
            <option value="Appointment Issue">Appointment Issue</option>
            <option value="Booking Issue">Booking Issue</option>
            <option value="Payment Issue">Payment Issue</option>
            <option value="Technical Issue">Technical Issue</option>
            <option value="Account Verification Issue">Account Verification Issue</option>
          </select>
          <input
            type="text"
            required
            value={queryForm.subject}
            onChange={(e) => setQueryForm({ ...queryForm, subject: e.target.value })}
            placeholder="Subject..."
            className="sm:col-span-2 h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
          />
          <textarea
            rows={2}
            required
            value={queryForm.description}
            onChange={(e) => setQueryForm({ ...queryForm, description: e.target.value })}
            placeholder="Describe your issue or complaint..."
            className="sm:col-span-3 p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
          />
          <div>
            <button
              type="submit"
              disabled={submittingQuery}
              className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
            >
              {submittingQuery ? "Submitting..." : "Submit Support Query"}
            </button>
          </div>
        </form>

        {queries.length > 0 && (
          <div className="divide-y divide-[#E2E8F0] dark:divide-white/10 pt-2">
            {queries.map((q) => (
              <div key={q.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold">
                    <span className="font-mono text-[#64748B]">{q.query_code}</span> · {q.subject}
                  </p>
                  <p className="text-[#64748B]">
                    {q.category} · {formatDate(q.created_at)}
                    {q.resolution_details ? ` · Resolution: ${q.resolution_details}` : ""}
                  </p>
                </div>
                <StatusBadge status={q.status} />
              </div>
            ))}
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}

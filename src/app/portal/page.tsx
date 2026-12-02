"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  ShieldCheck,
  LogOut,
  FileText,
  Bell,
  UserCheck,
  Lock,
  Upload,
  Download,
  Trash2,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Users,
  Activity,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";

interface AuthUser {
  id: string;
  email: string;
  accountType: "customer" | "vendor" | "staff";
  role: "customer" | "vendor" | "advisor" | "admin";
  fullName: string;
  phone: string | null;
  emailVerified: boolean;
  isActive: boolean;
  mfaEnabled: boolean;
  permissions: string[];
}

interface ConsultationItem {
  id: string;
  reference_code: string;
  user_id: string | null;
  name: string;
  email: string;
  phone: string | null;
  project_name: string;
  consultation_type: string;
  message: string | null;
  status: string;
  created_at: string;
}

interface DocumentItem {
  id: string;
  user_id: string;
  owner_email?: string;
  owner_name?: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  sha256_checksum: string;
  category: string;
  status: string;
  created_at: string;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

interface AdminUserItem {
  id: string;
  email: string;
  account_type: string;
  role: string;
  full_name: string;
  email_verified: boolean;
  is_active: boolean;
  mfa_enabled: boolean;
  failed_login_attempts: number;
  locked_until: string | null;
  kyc_status: string | null;
  company_name: string | null;
  gstin: string | null;
  compliance_status: string | null;
  created_at: string;
}

interface AuditLogItem {
  id: number;
  event_type: string;
  severity: string;
  actor_email: string | null;
  target_resource: string | null;
  target_id: string | null;
  ip_address: string | null;
  status: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

type TabKey = "consultations" | "documents" | "profile" | "notifications" | "admin";

export default function PortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("consultations");
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Consultations
  const [consultations, setConsultations] = useState<ConsultationItem[]>([]);
  const [consultSearch, setConsultSearch] = useState("");
  const [consultStatusFilter, setConsultStatusFilter] = useState("all");
  const [projectOptions, setProjectOptions] = useState<string[]>([
    "The Grand Elysium Sky Mansions",
    "Villa Sereno Forest Estates",
    "Veridian Lakefront Gated Sanctuary",
  ]);
  const [newConsult, setNewConsult] = useState({
    projectName: "The Grand Elysium Sky Mansions",
    consultationType: "Private Site Walkthrough",
    message: "",
  });
  const [creatingConsult, setCreatingConsult] = useState(false);

  // Documents
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [uploadCategory, setUploadCategory] = useState("kyc_id");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Profile & Security
  const [profileForm, setProfileForm] = useState({
    fullName: "",
    phone: "",
    mfaEnabled: true,
    residenceType: "Resident Indian (Domestic)",
    propertyInterest: "Luxury Villas & Estates",
    vendorCategory: "Structural Steel & Cement",
    annualTurnover: "₹5 Cr - ₹25 Cr",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });
  const [changingPassword, setChangingPassword] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Admin
  const [adminUsers, setAdminUsers] = useState<AdminUserItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditSeverity, setAuditSeverity] = useState("");

  const loadPortalData = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await apiFetch<{
        authenticated: boolean;
        redirectPath?: string;
        user: AuthUser | null;
        profile: Record<string, unknown> | null;
        unreadNotifications?: number;
      }>("/api/auth/me");

      if (!meRes.ok || !meRes.data.authenticated || !meRes.data.user) {
        router.replace("/login");
        return;
      }

      if (meRes.data.redirectPath) {
        router.replace(meRes.data.redirectPath);
        return;
      }

      const currentUser = meRes.data.user;
      setUser(currentUser);
      setProfile(meRes.data.profile);
      setUnreadCount(meRes.data.unreadNotifications || 0);
      setProfileForm({
        fullName: currentUser.fullName || "",
        phone: currentUser.phone || "",
        mfaEnabled: currentUser.mfaEnabled,
        residenceType: String(meRes.data.profile?.residence_type || "Resident Indian (Domestic)"),
        propertyInterest: String(meRes.data.profile?.property_interest || "Luxury Villas & Estates"),
        vendorCategory: String(meRes.data.profile?.vendor_category || "Structural Steel & Cement"),
        annualTurnover: String(meRes.data.profile?.annual_turnover || "₹5 Cr - ₹25 Cr"),
      });

      const [cRes, dRes, nRes, pRes] = await Promise.all([
        apiFetch<{ consultations: ConsultationItem[] }>("/api/consultations"),
        apiFetch<{ documents: DocumentItem[] }>("/api/documents"),
        apiFetch<{ notifications: NotificationItem[] }>("/api/notifications"),
        apiFetch<{ projects: { title: string }[] }>("/api/projects"),
      ]);

      if (cRes.ok) setConsultations(cRes.data.consultations || []);
      if (dRes.ok) setDocuments(dRes.data.documents || []);
      if (nRes.ok) {
        const list = nRes.data.notifications || [];
        setNotifications(list);
        setUnreadCount(list.filter((n) => !n.is_read).length);
      }
      if (pRes.ok && Array.isArray(pRes.data.projects) && pRes.data.projects.length > 0) {
        const titles = pRes.data.projects.map((p) => p.title);
        setProjectOptions(titles);
        setNewConsult((prev) => ({ ...prev, projectName: titles[0] }));
      }

      if (currentUser.role === "admin") {
        const [uRes, aRes] = await Promise.all([
          apiFetch<{ users: AdminUserItem[] }>("/api/admin/users"),
          apiFetch<{ logs: AuditLogItem[] }>("/api/admin/audit-logs?limit=100"),
        ]);
        if (uRes.ok) setAdminUsers(uRes.data.users || []);
        if (aRes.ok) setAuditLogs(aRes.data.logs || []);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  const fetchFilteredConsultations = async (q: string, status: string) => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status !== "all") params.set("status", status);
    const res = await apiFetch<{ consultations: ConsultationItem[] }>(
      `/api/consultations?${params.toString()}`
    );
    if (res.ok) setConsultations(res.data.consultations || []);
  };

  const handleCreateConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || creatingConsult) return;
    setCreatingConsult(true);
    setBanner(null);
    try {
      const res = await apiFetch<{
        error?: string;
        consultation?: ConsultationItem;
      }>("/api/consultations", {
        method: "POST",
        body: JSON.stringify({
          name: user.fullName,
          email: user.email,
          phone: user.phone || "",
          projectName: newConsult.projectName,
          consultationType: newConsult.consultationType,
          message: newConsult.message,
        }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to create consultation." });
        return;
      }
      setNewConsult((prev) => ({ ...prev, message: "" }));
      setBanner({
        type: "success",
        text: `Consultation ${res.data.consultation?.reference_code} saved to PostgreSQL.`,
      });
      await fetchFilteredConsultations(consultSearch, consultStatusFilter);
    } finally {
      setCreatingConsult(false);
    }
  };

  const handleUpdateConsultationStatus = async (id: string, status: string) => {
    const res = await apiFetch<{ error?: string }>(`/api/consultations/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Unable to update status." });
      return;
    }
    setBanner({ type: "success", text: `Consultation status updated to '${status}'.` });
    await fetchFilteredConsultations(consultSearch, consultStatusFilter);
  };

  const handleDeleteConsultation = async (id: string) => {
    const res = await apiFetch<{ error?: string }>(`/api/consultations/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Unable to cancel consultation." });
      return;
    }
    setBanner({ type: "success", text: "Consultation removed." });
    setConsultations((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || uploadingDoc) return;
    setUploadingDoc(true);
    setBanner(null);
    try {
      const formData = new FormData();
      formData.append("category", uploadCategory);
      formData.append("file", uploadFile);

      const res = await apiFetch<{ document?: DocumentItem; error?: string }>("/api/documents", {
        method: "POST",
        body: formData,
      });
      if (!res.ok || !res.data.document) {
        setBanner({ type: "error", text: res.data.error || "Document upload failed." });
        return;
      }
      setDocuments((prev) => [res.data.document!, ...prev]);
      setUploadFile(null);
      setBanner({ type: "success", text: "Document verified & stored securely." });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    const res = await apiFetch<{ error?: string }>(`/api/documents/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Unable to delete document." });
      return;
    }
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    setBanner({ type: "success", text: "Document deleted." });
  };

  const handleReviewDocument = async (id: string, status: string) => {
    const res = await apiFetch<{ error?: string }>(`/api/documents/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Review failed." });
      return;
    }
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)));
    setBanner({ type: "success", text: `Document marked '${status}'.` });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string; message?: string }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          fullName: profileForm.fullName,
          phone: profileForm.phone,
          mfaEnabled: profileForm.mfaEnabled,
          ...(user?.accountType === "customer"
            ? {
                residenceType: profileForm.residenceType,
                propertyInterest: profileForm.propertyInterest,
              }
            : {}),
          ...(user?.accountType === "vendor"
            ? {
                vendorCategory: profileForm.vendorCategory,
                annualTurnover: profileForm.annualTurnover,
              }
            : {}),
        }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Unable to save profile." });
        return;
      }
      setBanner({ type: "success", text: res.data.message || "Profile updated." });
      await loadPortalData();
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changingPassword) return;
    setChangingPassword(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string; message?: string }>(
        "/api/auth/change-password",
        {
          method: "POST",
          body: JSON.stringify(passwordForm),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Password update failed." });
        return;
      }
      setPasswordForm({ currentPassword: "", newPassword: "", confirmNewPassword: "" });
      setBanner({ type: "success", text: res.data.message || "Password updated." });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleMarkNotificationsRead = async (id?: string) => {
    await apiFetch("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify(id ? { id } : { markAll: true }),
    });
    setNotifications((prev) =>
      prev.map((n) => (!id || n.id === id ? { ...n, is_read: true } : n))
    );
    if (!id) setUnreadCount(0);
    else setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleAdminUserUpdate = async (
    targetId: string,
    payload: {
      roleName?: string;
      isActive?: boolean;
      unlockAccount?: boolean;
      kycStatus?: string;
      complianceStatus?: string;
    }
  ) => {
    const res = await apiFetch<{ error?: string }>(`/api/admin/users/${targetId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "User update failed." });
      return;
    }
    setBanner({ type: "success", text: "User RBAC/compliance record updated." });
    const [uRes, aRes] = await Promise.all([
      apiFetch<{ users: AdminUserItem[] }>("/api/admin/users"),
      apiFetch<{ logs: AuditLogItem[] }>(`/api/admin/audit-logs?limit=100${auditSeverity ? `&severity=${auditSeverity}` : ""}`),
    ]);
    if (uRes.ok) setAdminUsers(uRes.data.users || []);
    if (aRes.ok) setAuditLogs(aRes.data.logs || []);
  };

  const handleLogout = async () => {
    await apiFetch("/api/auth/logout", { method: "POST" });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("anuradha-auth-changed"));
    }
    router.push("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#06101E] text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-gold-400 border-t-transparent animate-spin" />
          <span className="font-mono text-xs uppercase tracking-widest text-gold-300">
            Verifying Encrypted Session...
          </span>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#06101E] text-navy-950 dark:text-white transition-colors">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#040A14]/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-full bg-slate-100 dark:bg-white/10 text-xs font-semibold hover:bg-gold-500 hover:text-navy-950 transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Website</span>
            </Link>
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-gold-500 shrink-0" />
              <span className="font-heading font-bold text-xs sm:text-sm tracking-wider uppercase truncate">
                Anuradha Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span className="font-semibold">{user.fullName}</span>
              <span className="uppercase font-mono text-[10px] px-2 py-0.5 rounded-full bg-gold-500/20 text-gold-600 dark:text-gold-300">
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[36px] rounded-full bg-rose-500/10 hover:bg-rose-500 text-rose-600 dark:text-rose-300 hover:text-white border border-rose-500/30 text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Status Banner */}
        {banner && (
          <div
            role="alert"
            className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm ${
              banner.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                : "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300"
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-mono uppercase opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { key: "consultations", label: "Consultations", icon: Building2 },
            { key: "documents", label: "Document Vault", icon: FileText },
            { key: "profile", label: "Profile & Security", icon: Lock },
            {
              key: "notifications",
              label: `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ""}`,
              icon: Bell,
            },
            ...(user.role === "admin"
              ? [{ key: "admin", label: "Admin RBAC & Audit", icon: Activity }]
              : []),
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key as TabKey)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  active
                    ? "gold-gradient-bg text-navy-950 shadow-glass-gold"
                    : "bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-gold-500/40"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: CONSULTATIONS */}
        {activeTab === "consultations" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 p-6 rounded-3xl bg-white dark:bg-[#0B1F3A]/85 border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
              <h2 className="font-heading text-lg font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-gold-500" />
                <span>New Consultation</span>
              </h2>
              <form onSubmit={handleCreateConsultation} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400 mb-1">
                    Project
                  </label>
                  <select
                    value={newConsult.projectName}
                    onChange={(e) =>
                      setNewConsult({ ...newConsult, projectName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06101E] border border-slate-200 dark:border-white/10 text-xs sm:text-sm"
                  >
                    {projectOptions.map((title) => (
                      <option key={title} value={title}>
                        {title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400 mb-1">
                    Consultation Type
                  </label>
                  <select
                    value={newConsult.consultationType}
                    onChange={(e) =>
                      setNewConsult({ ...newConsult, consultationType: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06101E] border border-slate-200 dark:border-white/10 text-xs sm:text-sm"
                  >
                    <option value="Private Site Walkthrough">Private Site Walkthrough</option>
                    <option value="Virtual Architectural Briefing">Virtual Architectural Briefing</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400 mb-1">
                    Architectural Brief / Notes
                  </label>
                  <textarea
                    rows={3}
                    value={newConsult.message}
                    onChange={(e) =>
                      setNewConsult({ ...newConsult, message: e.target.value })
                    }
                    placeholder="Specify floorplate preferences, tender scope, or target dates..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creatingConsult}
                  className="w-full py-3 rounded-xl gold-gradient-bg text-navy-950 font-heading font-bold text-xs uppercase tracking-wider shadow-glass-gold cursor-pointer disabled:opacity-50"
                >
                  {creatingConsult ? "Submitting..." : "Submit Consultation"}
                </button>
              </form>
            </div>

            <div className="lg:col-span-8 p-6 rounded-3xl bg-white dark:bg-[#0B1F3A]/85 border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-heading text-lg font-bold">
                  {user.permissions.includes("consultations:read_all")
                    ? "All Client Consultations"
                    : "Your Consultations"}
                </h2>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:flex-initial">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={consultSearch}
                      onChange={(e) => {
                        setConsultSearch(e.target.value);
                        fetchFilteredConsultations(e.target.value, consultStatusFilter);
                      }}
                      placeholder="Search ref or project..."
                      className="w-full sm:w-48 pl-8 pr-3 py-2 min-h-[38px] rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                  <select
                    value={consultStatusFilter}
                    onChange={(e) => {
                      setConsultStatusFilter(e.target.value);
                      fetchFilteredConsultations(consultSearch, e.target.value);
                    }}
                    className="w-full sm:w-auto min-h-[38px] px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#06101E] border border-slate-200 dark:border-white/10 text-xs"
                  >
                    <option value="all">All Statuses</option>
                    <option value="new">New</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="in_review">In Review</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              {consultations.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                  No consultation requests recorded yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {consultations.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-gold-600 dark:text-gold-400">
                            {c.reference_code}
                          </span>
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-navy-900/10 dark:bg-white/10">
                            {c.status}
                          </span>
                          <span className="text-xs text-slate-400">
                            {new Date(c.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="font-semibold text-sm">{c.project_name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {c.consultation_type} · {c.name} ({c.email})
                        </p>
                        {c.message && (
                          <p className="text-xs text-slate-600 dark:text-slate-300">{c.message}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {user.permissions.includes("consultations:manage") && (
                          <select
                            value={c.status}
                            onChange={(e) => handleUpdateConsultationStatus(c.id, e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#06101E] border border-slate-200 dark:border-white/10 text-xs"
                          >
                            <option value="new">new</option>
                            <option value="scheduled">scheduled</option>
                            <option value="in_review">in_review</option>
                            <option value="completed">completed</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteConsultation(c.id)}
                          aria-label="Delete consultation"
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: DOCUMENT VAULT */}
        {activeTab === "documents" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 p-6 rounded-3xl bg-white dark:bg-[#0B1F3A]/85 border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
              <h2 className="font-heading text-lg font-bold flex items-center gap-2">
                <Upload className="w-4 h-4 text-gold-500" />
                <span>Secure Document Upload</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Files are validated via cryptographic magic-byte inspection (PDF, PNG, JPEG, WEBP, max 5 MB) and stored outside public web roots.
              </p>
              <form onSubmit={handleUploadDocument} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400 mb-1">
                    Document Category
                  </label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06101E] border border-slate-200 dark:border-white/10 text-xs sm:text-sm"
                  >
                    <option value="kyc_id">Customer KYC / Government ID</option>
                    <option value="vendor_gst">Vendor GST Certificate</option>
                    <option value="vendor_cin">Vendor CIN / MSME Dossier</option>
                    <option value="architectural_brief">Architectural Brief / Site Plan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400 mb-1">
                    Select File *
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    required
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-gold-500/20 file:text-gold-600 dark:file:text-gold-300 file:font-semibold"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!uploadFile || uploadingDoc}
                  className="w-full py-3 rounded-xl gold-gradient-bg text-navy-950 font-heading font-bold text-xs uppercase tracking-wider shadow-glass-gold cursor-pointer disabled:opacity-50"
                >
                  {uploadingDoc ? "Scanning & Uploading..." : "Upload Document"}
                </button>
              </form>
            </div>

            <div className="lg:col-span-8 p-6 rounded-3xl bg-white dark:bg-[#0B1F3A]/85 border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
              <h2 className="font-heading text-lg font-bold">Stored Compliance Documents</h2>
              {documents.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                  No documents uploaded yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="font-semibold text-sm">{doc.original_filename}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {doc.category} · {(doc.size_bytes / 1024).toFixed(1)} KB ·{" "}
                          <span className="uppercase font-mono">{doc.status}</span>
                          {doc.owner_email ? ` · ${doc.owner_email}` : ""}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400 break-all max-w-md">
                          SHA-256: {doc.sha256_checksum}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {user.permissions.includes("documents:manage") && (
                          <select
                            value={doc.status}
                            onChange={(e) => handleReviewDocument(doc.id, e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#06101E] border border-slate-200 dark:border-white/10 text-xs"
                          >
                            <option value="pending_review">pending_review</option>
                            <option value="verified">verified</option>
                            <option value="rejected">rejected</option>
                          </select>
                        )}
                        <a
                          href={`/api/documents/${doc.id}`}
                          className="p-2 rounded-lg bg-slate-200/70 dark:bg-white/10 hover:bg-gold-500 hover:text-navy-950 transition-colors"
                          aria-label="Download document"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteDocument(doc.id)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          aria-label="Delete document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PROFILE & SECURITY */}
        {activeTab === "profile" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-[#0B1F3A]/85 border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
              <h2 className="font-heading text-lg font-bold flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-gold-500" />
                <span>Account & Compliance Profile</span>
              </h2>
              <form onSubmit={handleSaveProfile} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">
                    Email (Verified: {user.emailVerified ? "Yes" : "Pending"})
                  </label>
                  <input
                    type="text"
                    disabled
                    value={user.email}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm opacity-75"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm"
                  />
                </div>

                {user.accountType === "customer" && profile && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs space-y-1">
                    <p>
                      KYC Status:{" "}
                      <strong className="uppercase">{String(profile.kyc_status || "pending")}</strong>
                    </p>
                    <p>
                      Masked Govt ID:{" "}
                      <strong className="font-mono">{String(profile.govt_id_masked || "Not set")}</strong>
                    </p>
                  </div>
                )}

                {user.accountType === "vendor" && profile && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs space-y-1">
                    <p>
                      Company: <strong>{String(profile.company_name || "")}</strong>
                    </p>
                    <p>
                      GSTIN: <strong className="font-mono">{String(profile.gstin || "")}</strong> · Compliance:{" "}
                      <strong className="uppercase">{String(profile.compliance_status || "pending_review")}</strong>
                    </p>
                  </div>
                )}

                <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileForm.mfaEnabled}
                    onChange={(e) => setProfileForm({ ...profileForm, mfaEnabled: e.target.checked })}
                    className="w-4 h-4"
                  />
                  <span>Require Email 6-Digit MFA on Sign-In</span>
                </label>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full py-3 rounded-xl gold-gradient-bg text-navy-950 font-heading font-bold text-xs uppercase tracking-wider shadow-glass-gold cursor-pointer"
                >
                  {savingProfile ? "Saving..." : "Save Profile Settings"}
                </button>
              </form>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-[#0B1F3A]/85 border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
              <h2 className="font-heading text-lg font-bold flex items-center gap-2">
                <Lock className="w-4 h-4 text-gold-500" />
                <span>Update Security Password</span>
              </h2>
              <form onSubmit={handleChangePassword} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">
                    New Password (10+ chars, upper, lower, digit, symbol)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={10}
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={10}
                    value={passwordForm.confirmNewPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, confirmNewPassword: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="w-full py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-navy-950 font-heading font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  {changingPassword ? "Rotating Credentials..." : "Change Password & Rotate Session"}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 4: NOTIFICATIONS */}
        {activeTab === "notifications" && (
          <div className="p-6 rounded-3xl bg-white dark:bg-[#0B1F3A]/85 border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold">Security & Activity Notifications</h2>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleMarkNotificationsRead()}
                  className="px-3.5 py-1.5 rounded-full bg-gold-500/20 text-gold-600 dark:text-gold-300 text-xs font-bold cursor-pointer"
                >
                  Mark All Read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No notifications yet.</p>
            ) : (
              <div className="space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                      n.is_read
                        ? "bg-slate-50/50 dark:bg-white/[0.02] border-slate-200 dark:border-white/10 opacity-75"
                        : "bg-gold-500/10 border-gold-500/30"
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-sm">{n.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                      <p className="text-[10px] font-mono text-slate-400 mt-1">
                        {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={() => handleMarkNotificationsRead(n.id)}
                        className="text-xs font-bold text-gold-600 dark:text-gold-300 hover:underline shrink-0 cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: ADMIN RBAC & SECURITY AUDIT LOGS */}
        {activeTab === "admin" && user.role === "admin" && (
          <div className="space-y-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-[#0B1F3A]/85 border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-bold flex items-center gap-2">
                  <Users className="w-4 h-4 text-gold-500" />
                  <span>User & RBAC Governance</span>
                </h2>
                <button
                  type="button"
                  onClick={loadPortalData}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-500 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>
              <div className="md:hidden space-y-3">
                {adminUsers.map((u) => (
                  <div
                    key={u.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{u.full_name}</p>
                        <p className="text-slate-400 break-all text-[11px]">{u.email}</p>
                      </div>
                      <span className={`font-semibold shrink-0 ${u.is_active ? "text-emerald-500" : "text-rose-500"}`}>
                        {u.is_active ? "Active" : "Disabled"}
                        {u.locked_until && new Date(u.locked_until) > new Date() ? " (Locked)" : ""}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-white/10">
                      <span className="uppercase font-mono text-[10px] text-slate-500">{u.account_type}</span>
                      <select
                        value={u.role}
                        disabled={u.id === user.id}
                        onChange={(e) => handleAdminUserUpdate(u.id, { roleName: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#06101E] border border-slate-200 dark:border-white/10 text-xs"
                      >
                        <option value="customer">customer</option>
                        <option value="vendor">vendor</option>
                        <option value="advisor">advisor</option>
                        <option value="admin">admin</option>
                      </select>
                    </div>
                    {(u.id !== user.id || u.locked_until) && (
                      <div className="flex flex-wrap gap-2">
                        {u.id !== user.id && (
                          <button
                            type="button"
                            onClick={() => handleAdminUserUpdate(u.id, { isActive: !u.is_active })}
                            className="px-3 py-1.5 rounded-lg bg-slate-200/70 dark:bg-white/10 hover:bg-gold-500 hover:text-navy-950 font-medium cursor-pointer"
                          >
                            {u.is_active ? "Disable" : "Enable"}
                          </button>
                        )}
                        {u.locked_until && (
                          <button
                            type="button"
                            onClick={() => handleAdminUserUpdate(u.id, { unlockAccount: true })}
                            className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-500 font-medium cursor-pointer"
                          >
                            Unlock
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-white/10 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">User</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {adminUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold">{u.full_name}</div>
                          <div className="text-slate-400">{u.email}</div>
                        </td>
                        <td className="py-2.5 pr-3 uppercase font-mono">{u.account_type}</td>
                        <td className="py-2.5 pr-3">
                          <select
                            value={u.role}
                            disabled={u.id === user.id}
                            onChange={(e) =>
                              handleAdminUserUpdate(u.id, { roleName: e.target.value })
                            }
                            className="px-2 py-1 rounded bg-slate-100 dark:bg-[#06101E] border border-slate-200 dark:border-white/10"
                          >
                            <option value="customer">customer</option>
                            <option value="vendor">vendor</option>
                            <option value="advisor">advisor</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className={u.is_active ? "text-emerald-500" : "text-rose-500"}>
                            {u.is_active ? "Active" : "Disabled"}
                          </span>
                          {u.locked_until && new Date(u.locked_until) > new Date() && (
                            <span className="ml-2 text-amber-500 font-bold">(Locked)</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 flex items-center gap-2">
                          {u.id !== user.id && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAdminUserUpdate(u.id, { isActive: !u.is_active })
                              }
                              className="px-2 py-1 rounded bg-slate-200/70 dark:bg-white/10 hover:bg-gold-500 hover:text-navy-950 cursor-pointer"
                            >
                              {u.is_active ? "Disable" : "Enable"}
                            </button>
                          )}
                          {u.locked_until && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAdminUserUpdate(u.id, { unlockAccount: true })
                              }
                              className="px-2 py-1 rounded bg-amber-500/20 text-amber-500 cursor-pointer"
                            >
                              Unlock
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-[#0B1F3A]/85 border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-heading text-lg font-bold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-gold-500" />
                  <span>Append-Only Security Audit Logs</span>
                </h2>
                <select
                  value={auditSeverity}
                  onChange={async (e) => {
                    const sev = e.target.value;
                    setAuditSeverity(sev);
                    const res = await apiFetch<{ logs: AuditLogItem[] }>(
                      `/api/admin/audit-logs?limit=100${sev ? `&severity=${sev}` : ""}`
                    );
                    if (res.ok) setAuditLogs(res.data.logs || []);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#06101E] border border-slate-200 dark:border-white/10 text-xs"
                >
                  <option value="">All Severities</option>
                  <option value="info">info</option>
                  <option value="warning">warning</option>
                  <option value="critical">critical</option>
                </select>
              </div>
              <div className="md:hidden space-y-2.5 max-h-96 overflow-y-auto">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono text-[11px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-navy-950 dark:text-white break-all">{log.event_type}</span>
                      <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-navy-900/10 dark:bg-white/10 shrink-0">
                        {log.severity} · {log.status}
                      </span>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400 break-all">Actor: {log.actor_email || "-"}</p>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span>{new Date(log.created_at).toLocaleString()}</span>
                      <span>IP: {log.ip_address || "-"}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-white/10 font-mono uppercase text-[10px] text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Event</th>
                      <th className="py-2 pr-3">Severity</th>
                      <th className="py-2 pr-3">Actor</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5 font-mono text-[11px]">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td className="py-2 pr-3 font-semibold">{log.event_type}</td>
                        <td className="py-2 pr-3">{log.severity}</td>
                        <td className="py-2 pr-3">{log.actor_email || "-"}</td>
                        <td className="py-2 pr-3">{log.status}</td>
                        <td className="py-2 pr-3">{log.ip_address || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

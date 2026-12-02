"use client";

import React, { useEffect, useState } from "react";
import { Save, Settings, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import type { AdminSettingsData } from "@/lib/dashboard-data";
import { SkeletonGrid, ToastBanner } from "@/components/dashboard/ui";

export default function AdminSettingsClient({ initialData }: { initialData?: AdminSettingsData }) {
  const [loading, setLoading] = useState(!initialData);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [platformProfile, setPlatformProfile] = useState(
    initialData?.settings.platform_profile || {
      platformName: "Anuradha Construction Real Estate Marketplace",
      supportEmail: "concierge@anuradhaconstruction.com",
      supportPhone: "+91 40 2300 9000",
      city: "Hyderabad",
      country: "India",
      reraAuthority: "TS-RERA",
    }
  );
  const [securityConfig, setSecurityConfig] = useState(
    initialData?.settings.security_config || {
      requireMfaForAdmins: true,
      requireVendorApproval: true,
      requirePropertyApproval: true,
      sessionTimeoutMinutes: 30,
      maxLoginAttempts: 5,
    }
  );
  const [notifPrefs, setNotifPrefs] = useState(
    initialData?.settings.notification_preferences || {
      notifyAdminsOnVendorSignup: true,
      notifyAdminsOnPropertySubmit: true,
      notifyUsersOnPropertyStatusChange: true,
      sendEmailDigests: false,
    }
  );
  const [roles, setRoles] = useState(initialData?.roles || []);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) return;
    apiFetch<AdminSettingsData>("/api/admin/settings")
      .then((res) => {
        if (res.ok) {
          if (res.data.settings.platform_profile) setPlatformProfile(res.data.settings.platform_profile);
          if (res.data.settings.security_config) setSecurityConfig(res.data.settings.security_config);
          if (res.data.settings.notification_preferences) setNotifPrefs(res.data.settings.notification_preferences);
          setRoles(res.data.roles || []);
        }
      })
      .finally(() => setLoading(false));
  }, [initialData]);

  const saveSection = async (key: string, value: Record<string, unknown>) => {
    setSavingKey(key);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string }>("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ key, value }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to save settings." });
        return;
      }
      setBanner({ type: "success", text: `Saved ${key.replace(/_/g, " ")} configuration.` });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          Platform Settings & Governance
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Configure platform profile, RBAC permissions matrix, security enforcement, and notification policies.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading ? (
        <SkeletonGrid count={4} />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#D4A72C]" />
                <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>Platform Profile</h2>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[#64748B] mb-1">Platform Name</label>
                  <input
                    type="text"
                    value={platformProfile.platformName}
                    onChange={(e) => setPlatformProfile({ ...platformProfile, platformName: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#64748B] mb-1">Support Email</label>
                    <input
                      type="email"
                      value={platformProfile.supportEmail}
                      onChange={(e) => setPlatformProfile({ ...platformProfile, supportEmail: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#64748B] mb-1">Support Phone</label>
                    <input
                      type="text"
                      value={platformProfile.supportPhone}
                      onChange={(e) => setPlatformProfile({ ...platformProfile, supportPhone: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[#64748B] mb-1">RERA Authority</label>
                  <input
                    type="text"
                    value={platformProfile.reraAuthority}
                    onChange={(e) => setPlatformProfile({ ...platformProfile, reraAuthority: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E]"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={savingKey === "platform_profile"}
                onClick={() => saveSection("platform_profile", platformProfile)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Platform Profile</span>
              </button>
            </div>

            <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0F9D8A]" />
                <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                  Security & Approval Policies
                </h2>
              </div>
              <div className="space-y-2.5 text-xs">
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={securityConfig.requireVendorApproval}
                    onChange={(e) => setSecurityConfig({ ...securityConfig, requireVendorApproval: e.target.checked })}
                  />
                  <span>Require explicit Admin approval before Vendor Dashboard access</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={securityConfig.requirePropertyApproval}
                    onChange={(e) => setSecurityConfig({ ...securityConfig, requirePropertyApproval: e.target.checked })}
                  />
                  <span>Require individual Admin approval for every property listing</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={notifPrefs.notifyAdminsOnVendorSignup}
                    onChange={(e) => setNotifPrefs({ ...notifPrefs, notifyAdminsOnVendorSignup: e.target.checked })}
                  />
                  <span>Notify Admins immediately upon new vendor registration</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={notifPrefs.notifyUsersOnPropertyStatusChange}
                    onChange={(e) => setNotifPrefs({ ...notifPrefs, notifyUsersOnPropertyStatusChange: e.target.checked })}
                  />
                  <span>Notify wishlisted buyers on property availability status changes</span>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => saveSection("security_config", securityConfig)}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
                >
                  Save Security
                </button>
                <button
                  type="button"
                  onClick={() => saveSection("notification_preferences", notifPrefs)}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-[#0F9D8A] text-white text-xs font-semibold"
                >
                  Save Notifications
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
              Role-Based Access Control (RBAC) Matrix
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roles.map((r) => (
                <div key={r.role} className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 space-y-2">
                  <p className="text-sm font-bold uppercase text-[#0B1F3A] dark:text-[#D4A72C]">{r.role}</p>
                  <p className="text-xs text-[#64748B]">{r.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(r.permissions || []).filter(Boolean).map((p) => (
                      <span key={p} className="px-2 py-0.5 rounded bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/10 text-[10px] font-mono">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

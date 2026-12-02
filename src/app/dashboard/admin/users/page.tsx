"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Search, Users, X } from "lucide-react";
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

interface AdminUserRow {
  id: string;
  email: string;
  account_type: string;
  role: string;
  full_name: string;
  phone: string | null;
  city: string | null;
  email_verified: boolean;
  is_active: boolean;
  locked_until: string | null;
  kyc_status: string | null;
  enquiries_count: number;
  appointments_count: number;
  bookings_count: number;
  queries_count: number;
  created_at: string;
}

export default function AdminUsersPage() {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 250);
  const [status, setStatus] = useState("ALL");
  const [role, setRole] = useState("ALL");
  const [selected, setSelected] = useState<AdminUserRow | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<AdminUserRow | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
      if (status !== "ALL") sp.set("status", status);
      if (role !== "ALL") sp.set("role", role);
      const res = await apiFetch<{ users: AdminUserRow[] }>(`/api/admin/users?${sp.toString()}`);
      if (res.ok) {
        setUsers(res.data.users || []);
        setHasLoaded(true);
      }
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, status, role]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleActive = async () => {
    if (!confirmToggle) return;
    const nextActive = !confirmToggle.is_active;
    const res = await apiFetch<{ error?: string }>(`/api/admin/users/${confirmToggle.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: nextActive }),
    });
    setConfirmToggle(null);
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Failed to update account." });
      return;
    }
    setBanner({
      type: "success",
      text: `Account ${nextActive ? "reactivated" : "suspended"} successfully.`,
    });
    await load();
  };

  const handleUnlock = async (id: string) => {
    const res = await apiFetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ unlockAccount: true }),
    });
    if (res.ok) {
      setBanner({ type: "success", text: "Account unlocked." });
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          User Management
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Monitor registered users, inspect profile activity, unlock lockouts, and suspend or reactivate accounts.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, phone..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active Accounts</option>
          <option value="SUSPENDED">Suspended / Inactive</option>
        </select>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        >
          <option value="ALL">All Roles</option>
          <option value="customer">User (Buyer)</option>
          <option value="vendor">Vendor (Seller)</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      {loading && !hasLoaded ? (
        <SkeletonGrid count={4} />
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="No Users Found" description="No accounts match the selected filter." />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {users.map((u) => (
              <div key={u.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">{u.full_name}</p>
                    <p className="text-[#64748B] break-all">{u.email}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusBadge status={u.role === "customer" ? "USER" : u.role} />
                    <StatusBadge status={u.is_active ? "ACTIVE" : "SUSPENDED"} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <span>{u.enquiries_count} enq · {u.appointments_count} visits · {u.bookings_count} bkg</span>
                  <span className="text-[#64748B]">{formatDate(u.created_at)}</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelected(u)}
                    className="px-3 py-2 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-white/15"
                  >
                    Profile
                  </button>
                  {u.locked_until && (
                    <button
                      type="button"
                      onClick={() => handleUnlock(u.id)}
                      className="px-3 py-2 min-h-[36px] rounded-lg bg-amber-500 text-white"
                    >
                      Unlock
                    </button>
                  )}
                  {u.role !== "admin" && (
                    <button
                      type="button"
                      onClick={() => setConfirmToggle(u)}
                      className={`px-3 py-2 min-h-[36px] rounded-lg font-medium ${
                        u.is_active ? "border border-rose-300 text-rose-600" : "bg-[#0F9D8A] text-white"
                      }`}
                    >
                      {u.is_active ? "Suspend" : "Reactivate"}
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
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Activity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Registered</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#111827] dark:text-white">{u.full_name}</p>
                      <p className="text-[#64748B]">{u.email}</p>
                    </td>
                    <td className="py-3 px-4"><StatusBadge status={u.role === "customer" ? "USER" : u.role} /></td>
                    <td className="py-3 px-4">
                      {u.enquiries_count} enq · {u.appointments_count} visits · {u.bookings_count} bkg
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={u.is_active ? "ACTIVE" : "SUSPENDED"} />
                    </td>
                    <td className="py-3 px-4">{formatDate(u.created_at)}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelected(u)}
                        className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/15"
                      >
                        Profile
                      </button>
                      {u.locked_until && (
                        <button
                          type="button"
                          onClick={() => handleUnlock(u.id)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 text-white"
                        >
                          Unlock
                        </button>
                      )}
                      {u.role !== "admin" && (
                        <button
                          type="button"
                          onClick={() => setConfirmToggle(u)}
                          className={`px-2.5 py-1 rounded-lg font-medium ${
                            u.is_active
                              ? "border border-rose-300 text-rose-600"
                              : "bg-[#0F9D8A] text-white"
                          }`}
                        >
                          {u.is_active ? "Suspend" : "Reactivate"}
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

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-md w-full p-6 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold">User Profile & Activity</h3>
              <button type="button" onClick={() => setSelected(null)}><X className="w-5 h-5" /></button>
            </div>
            <p><strong>Name:</strong> {selected.full_name}</p>
            <p><strong>Email:</strong> {selected.email}</p>
            <p><strong>Phone:</strong> {selected.phone || "—"}</p>
            <p><strong>City:</strong> {selected.city || "—"}</p>
            <p><strong>Email Verified:</strong> {selected.email_verified ? "Yes" : "No"}</p>
            <p><strong>Enquiries:</strong> {selected.enquiries_count} · <strong>Appointments:</strong> {selected.appointments_count} · <strong>Bookings:</strong> {selected.bookings_count} · <strong>Support Queries:</strong> {selected.queries_count}</p>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        title={confirmToggle?.is_active ? "Suspend User Account" : "Reactivate User Account"}
        message={`Are you sure you want to ${confirmToggle?.is_active ? "suspend" : "reactivate"} ${confirmToggle?.email}?`}
        confirmLabel={confirmToggle?.is_active ? "Suspend" : "Reactivate"}
        confirmVariant={confirmToggle?.is_active ? "danger" : "primary"}
        onCancel={() => setConfirmToggle(null)}
        onConfirm={handleToggleActive}
      />
    </div>
  );
}

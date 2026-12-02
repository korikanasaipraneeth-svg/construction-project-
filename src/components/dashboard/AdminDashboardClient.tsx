"use client";

import React from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  Clock,
  Building2,
  ShieldAlert,
  MessageSquare,
  Calendar,
  Briefcase,
  Activity,
  LifeBuoy,
} from "lucide-react";
import type { AdminDashboardData } from "@/lib/dashboard-data";
import { KpiCard, StatusBadge, formatCurrency, formatDate } from "@/components/dashboard/ui";

export default function AdminDashboardClient({ initialData }: { initialData: AdminDashboardData }) {
  const {
    kpis,
    pendingVendors,
    pendingProperties,
    recentRegistrations,
    recentListings,
    recentEnquiries,
    recentComplaints,
    recentActivities,
    growthAnalytics: growth,
  } = initialData;

  return (
    <div className="space-y-8">
      <div className="bg-[#0B1F3A] text-white rounded-2xl p-6 sm:p-8 border border-white/10 shadow-elevation-2">
        <p className="text-xs uppercase tracking-[0.2em] text-[#D4A72C] font-semibold">
          Platform Administration
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
          Marketplace Governance & Operations
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Approve vendor registrations, verify individual property listings, resolve complaints, and monitor real-time platform metrics.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Users" value={kpis.totalUsers} icon={Users} accent="navy" />
        <KpiCard label="Total Vendors" value={kpis.totalVendors} icon={UserCheck} accent="teal" />
        <KpiCard label="Pending Vendor Approvals" value={kpis.pendingVendorApprovals} icon={Clock} accent="amber" />
        <KpiCard label="Total Properties" value={kpis.totalProperties} icon={Building2} accent="navy" />
        <KpiCard label="Pending Property Approvals" value={kpis.pendingPropertyApprovals} icon={ShieldAlert} accent="rose" />
        <KpiCard label="Total Enquiries" value={kpis.totalEnquiries} icon={MessageSquare} accent="gold" />
        <KpiCard label="Total Appointments" value={kpis.totalAppointments} icon={Calendar} accent="teal" />
        <KpiCard label="Total Bookings" value={kpis.totalBookings} icon={Briefcase} accent="gold" />
      </div>

      {/* Platform Growth Analytics */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
            Platform Growth Analytics (6 Months)
          </h2>
          <Link href="/dashboard/admin/analytics" className="text-xs font-semibold text-[#0F9D8A] hover:underline">
            Detailed Reports
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          {growth.map((g) => (
            <div key={g.month} className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 text-xs space-y-1">
              <p className="font-semibold">{g.month}</p>
              <p className="text-[#0B1F3A] dark:text-slate-200">Buyers: {g.users}</p>
              <p className="text-[#0F9D8A]">Vendors: {g.vendors}</p>
              <p className="text-[#D4A72C]">Listings: {g.properties}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Pending Approvals Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
              Pending Vendor Approvals
            </h2>
            <Link href="/dashboard/admin/vendors" className="text-xs font-semibold text-[#D4A72C] hover:underline">
              Review Queue
            </Link>
          </div>
          {pendingVendors.length === 0 ? (
            <p className="text-sm text-[#64748B]">All vendor applications have been reviewed.</p>
          ) : (
            <div className="space-y-2.5">
              {pendingVendors.map((v) => (
                <div key={v.id} className="p-3 rounded-xl border border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{v.company_name}</p>
                    <p className="text-[#64748B] truncate">{v.full_name} · {v.email}</p>
                  </div>
                  <StatusBadge status={v.approval_status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
              Pending Property Approvals
            </h2>
            <Link href="/dashboard/admin/properties" className="text-xs font-semibold text-[#D4A72C] hover:underline">
              Review Listings
            </Link>
          </div>
          {pendingProperties.length === 0 ? (
            <p className="text-sm text-[#64748B]">No pending property submissions.</p>
          ) : (
            <div className="space-y-2.5">
              {pendingProperties.map((p) => (
                <div key={p.id} className="p-3 rounded-xl border border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{p.title}</p>
                    <p className="text-[#64748B] truncate">{p.vendor_company} · {p.city} · {formatCurrency(p.total_price)}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Registrations, Listings, Enquiries, Complaints */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>Recent Registrations</h2>
          <div className="space-y-2 text-xs">
            {recentRegistrations.map((u) => (
              <div key={u.id} className="flex items-center justify-between py-2 border-b border-[#E2E8F0] dark:border-white/10 last:border-0">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{u.full_name}</p>
                  <p className="text-[#64748B] truncate">{u.email}</p>
                </div>
                <StatusBadge status={u.role} />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>Recent Property Listings</h2>
          <div className="space-y-2 text-xs">
            {recentListings.length === 0 ? (
              <p className="text-[#64748B]">No property listings yet.</p>
            ) : (
              recentListings.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2 border-b border-[#E2E8F0] dark:border-white/10 last:border-0">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{p.title}</p>
                    <p className="text-[#64748B] truncate">{p.vendor_company} · {p.city}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>Recent Enquiries</h2>
            <Link href="/dashboard/admin/enquiries" className="text-xs text-[#0F9D8A] font-semibold">View All</Link>
          </div>
          <div className="space-y-2 text-xs">
            {recentEnquiries.length === 0 ? (
              <p className="text-[#64748B]">No enquiries yet.</p>
            ) : (
              recentEnquiries.map((e) => (
                <div key={e.id} className="flex items-center justify-between py-2 border-b border-[#E2E8F0] dark:border-white/10 last:border-0">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{e.enquiry_code} · {e.property_title}</p>
                    <p className="text-[#64748B] truncate">{e.buyer_name}</p>
                  </div>
                  <StatusBadge status={e.status} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold flex items-center gap-1.5" style={{ fontFamily: "Manrope, sans-serif" }}>
              <LifeBuoy className="w-4 h-4 text-[#D4A72C]" /> Recent Complaints & Queries
            </h2>
            <Link href="/dashboard/admin/queries" className="text-xs text-[#0F9D8A] font-semibold">Manage</Link>
          </div>
          <div className="space-y-2 text-xs">
            {recentComplaints.length === 0 ? (
              <p className="text-[#64748B]">No support queries or complaints logged.</p>
            ) : (
              recentComplaints.map((q) => (
                <div key={q.id} className="flex items-center justify-between py-2 border-b border-[#E2E8F0] dark:border-white/10 last:border-0">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{q.query_code} · {q.subject}</p>
                    <p className="text-[#64748B] truncate">{q.category} · {q.creator_name}</p>
                  </div>
                  <StatusBadge status={q.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Platform Audit Activities */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#D4A72C]" />
          <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
            Recent Platform Activities (Audit Log)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-left text-[#64748B] uppercase border-b border-[#E2E8F0] dark:border-white/10">
              <tr>
                <th className="py-2 pr-4">Event</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Resource</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10">
              {recentActivities.map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 pr-4 font-mono font-semibold">{a.event_type}</td>
                  <td className="py-2.5 pr-4">{a.actor_email || "System"}</td>
                  <td className="py-2.5 pr-4">{a.target_resource || "—"}</td>
                  <td className="py-2.5 pr-4"><StatusBadge status={a.status} /></td>
                  <td className="py-2.5 pr-4 text-[#64748B]">{formatDate(a.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

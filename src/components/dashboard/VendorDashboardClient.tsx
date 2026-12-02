"use client";

import React from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  MessageSquare,
  Calendar,
  Briefcase,
  PlusCircle,
  ShieldCheck,
  Eye,
} from "lucide-react";
import type { VendorDashboardData } from "@/lib/dashboard-data";
import {
  EmptyState,
  KpiCard,
  StatusBadge,
  formatCurrency,
  formatDate,
} from "@/components/dashboard/ui";

export default function VendorDashboardClient({ initialData }: { initialData: VendorDashboardData }) {
  const {
    userSummary,
    kpis,
    statusOverview,
    propertyPerformance: performance,
    recentEnquiries,
    upcomingAppointments: upcomingVisits,
    recentBookings,
  } = initialData;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-[#0B1F3A] text-white rounded-2xl p-6 sm:p-8 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-elevation-2">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold border border-emerald-500/30 mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Approved Vendor</span>
          </div>
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight"
            style={{ fontFamily: "Manrope, sans-serif" }}
          >
            Welcome, {userSummary.fullName || "Vendor Partner"}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            {userSummary.vendorCompanyName || "Verified Real Estate Seller"} · Manage your property inventory, buyer leads, site visits, and bookings.
          </p>
        </div>

        <Link
          href="/dashboard/vendor/properties/new"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D4A72C] text-[#0B1F3A] font-semibold text-sm hover:bg-[#E6C864] transition-colors shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add New Property</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard label="Total Properties" value={kpis.totalProperties} icon={Building2} accent="navy" />
        <KpiCard label="Active Listings" value={kpis.activeListings} icon={CheckCircle2} accent="teal" />
        <KpiCard label="Total Enquiries" value={kpis.totalEnquiries} icon={MessageSquare} accent="gold" />
        <KpiCard label="Upcoming Visits" value={kpis.upcomingSiteVisits} icon={Calendar} accent="amber" />
        <KpiCard label="Active Bookings" value={kpis.activeBookings} icon={Briefcase} accent="navy" />
      </div>

      {/* Property Status Overview */}
      {statusOverview.length > 0 && (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#64748B] mb-3">
            Property Status Overview
          </h2>
          <div className="flex flex-wrap gap-3">
            {statusOverview.map((s) => (
              <div
                key={s.status}
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10"
              >
                <StatusBadge status={s.status} />
                <span className="text-sm font-bold">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Property Performance + Recent Enquiries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold" style={{ fontFamily: "Manrope, sans-serif" }}>
              Property Performance
            </h2>
            <Link href="/dashboard/vendor/analytics" className="text-xs font-medium text-[#0F9D8A] hover:underline">
              Full Analytics
            </Link>
          </div>
          {performance.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No Properties Listed Yet"
              description="Submit your first property listing for Admin review to start receiving buyer leads."
              action={
                <Link
                  href="/dashboard/vendor/properties/new"
                  className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
                >
                  Add Property
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {performance.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold truncate">{p.title}</p>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {p.category} · {p.enquiry_count} enquiries · {p.appointment_count} visits · {p.booking_count} bookings
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#D4A72C] shrink-0">
                    <Eye className="w-3.5 h-3.5" />
                    <span>{p.views_count}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold" style={{ fontFamily: "Manrope, sans-serif" }}>
              Recent Enquiries & Leads
            </h2>
            <Link href="/dashboard/vendor/leads" className="text-xs font-medium text-[#0F9D8A] hover:underline">
              Manage Leads
            </Link>
          </div>
          {recentEnquiries.length === 0 ? (
            <p className="text-sm text-[#64748B]">No buyer enquiries received yet.</p>
          ) : (
            <div className="space-y-3">
              {recentEnquiries.map((l) => (
                <div
                  key={l.id}
                  className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{l.customer_name}</p>
                    <p className="text-xs text-[#64748B] truncate">
                      {l.property_title} · {formatDate(l.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge status={l.priority} />
                    <StatusBadge status={l.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Appointments & Recent Bookings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold" style={{ fontFamily: "Manrope, sans-serif" }}>
              Upcoming Appointments
            </h2>
            <Link href="/dashboard/vendor/appointments" className="text-xs font-medium text-[#0F9D8A] hover:underline">
              View All
            </Link>
          </div>
          {upcomingVisits.length === 0 ? (
            <p className="text-sm text-[#64748B]">No upcoming site visits scheduled.</p>
          ) : (
            <div className="space-y-3">
              {upcomingVisits.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{a.property_title}</p>
                    <p className="text-xs text-[#64748B]">
                      {a.buyer_name} · {formatDate(a.scheduled_date)} ({a.time_slot})
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold" style={{ fontFamily: "Manrope, sans-serif" }}>
              Recent Bookings
            </h2>
            <Link href="/dashboard/vendor/bookings" className="text-xs font-medium text-[#0F9D8A] hover:underline">
              Manage Bookings
            </Link>
          </div>
          {recentBookings.length === 0 ? (
            <p className="text-sm text-[#64748B]">No property booking requests yet.</p>
          ) : (
            <div className="space-y-3">
              {recentBookings.map((b) => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {b.booking_code} · {b.property_title}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {b.buyer_name} · {formatCurrency(b.booking_amount)}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

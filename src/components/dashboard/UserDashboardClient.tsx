"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  MessageSquare,
  Calendar,
  Briefcase,
  Search,
  MapPin,
  ArrowRight,
  Building2,
  ShieldCheck,
  Sparkles,
  Clock,
} from "lucide-react";
import type { UserDashboardData } from "@/lib/dashboard-data";
import {
  EmptyState,
  KpiCard,
  StatusBadge,
  formatCurrency,
  formatDate,
} from "@/components/dashboard/ui";

const QUICK_CATEGORIES = [
  "All",
  "Residential Lands",
  "Open Plots",
  "Apartments",
  "Flats",
  "Villas",
  "Residential Ventures",
  "Commercial Properties",
];

export default function UserDashboardClient({ initialData }: { initialData: UserDashboardData }) {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");

  const {
    userSummary,
    kpis,
    recommendedProperties: recommended,
    recentlyViewedProperties: recentlyViewed,
    featuredProperties: featured,
    upcomingSiteVisits: upcomingVisits,
    recentActivity,
  } = initialData;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    router.push(q ? `/dashboard/user/explore?q=${encodeURIComponent(q)}` : "/dashboard/user/explore");
  };

  return (
    <div className="space-y-8">
      {/* Top Hero Welcome & Global Search */}
      <div className="bg-[#0B1F3A] text-white rounded-2xl p-6 sm:p-8 border border-white/10 shadow-elevation-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#D4A72C] font-semibold">
              Buyer Command Center
            </p>
            <h1
              className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ fontFamily: "Manrope, sans-serif" }}
            >
              Welcome back, {userSummary.fullName || "Valued Buyer"}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Discover Admin-verified lands, plots, apartments, villas, and commercial estates.
            </p>
          </div>

          <form onSubmit={handleSearch} className="w-full lg:max-w-md flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search property, city, locality..."
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-[#D4A72C]"
              />
            </div>
            <button
              type="submit"
              className="px-5 h-11 rounded-xl bg-[#D4A72C] text-[#0B1F3A] font-semibold text-sm hover:bg-[#E6C864] transition-colors shrink-0"
            >
              Search
            </button>
          </form>
        </div>

        {/* Quick Search Filters */}
        <div className="mt-5 flex flex-wrap gap-2">
          {QUICK_CATEGORIES.map((cat) => (
            <Link
              key={cat}
              href={
                cat === "All"
                  ? "/dashboard/user/explore"
                  : `/dashboard/user/explore?category=${encodeURIComponent(cat)}`
              }
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-white/10 hover:bg-[#D4A72C] hover:text-[#0B1F3A] border border-white/15 transition-colors"
            >
              {cat}
            </Link>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Wishlist Properties"
          value={kpis.wishlistCount}
          subtitle="Saved properties"
          icon={Heart}
          accent="rose"
        />
        <KpiCard
          label="Active Enquiries"
          value={kpis.activeEnquiries}
          subtitle="Open & responded threads"
          icon={MessageSquare}
          accent="teal"
        />
        <KpiCard
          label="Upcoming Appointments"
          value={kpis.upcomingAppointments}
          subtitle="Scheduled site visits"
          icon={Calendar}
          accent="gold"
        />
        <KpiCard
          label="Active Bookings"
          value={kpis.activeBookings}
          subtitle="In progress requests"
          icon={Briefcase}
          accent="navy"
        />
      </div>

      {/* Recommended & Featured Properties */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              className="text-lg font-bold text-[#111827] dark:text-white"
              style={{ fontFamily: "Manrope, sans-serif" }}
            >
              Recommended Properties
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Admin-approved & published properties from verified owners
            </p>
          </div>
          <Link
            href="/dashboard/user/explore"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] dark:text-[#D4A72C] hover:underline"
          >
            <span>Explore All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recommended.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No Published Properties Available Yet"
            description="Verified vendors are onboarding listings. Once approved by Admin, properties will appear here."
            action={
              <Link
                href="/dashboard/user/explore"
                className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
              >
                Browse Marketplace
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recommended.map((p) => (
              <Link
                key={p.id}
                href={`/dashboard/user/properties/${p.id}`}
                className="group bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1 hover:shadow-elevation-2 transition-all flex flex-col"
              >
                <div className="h-40 bg-slate-200 dark:bg-navy-950 relative overflow-hidden">
                  {p.primary_image ? (
                    <img
                      src={p.primary_image}
                      alt={p.title}
                      width={800}
                      height={400}
                      decoding="sync"
                      fetchPriority="high"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-150"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <Building2 className="w-8 h-8" />
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0B1F3A]/85 text-white">
                    {p.category}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#111827] dark:text-white line-clamp-1">
                      {p.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-[#D4A72C] shrink-0" />
                      <span>
                        {p.locality}, {p.city}
                      </span>
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/10 flex items-center justify-between">
                    <span
                      className="text-sm font-bold text-[#0B1F3A] dark:text-[#D4A72C]"
                      style={{ fontFamily: "Manrope, sans-serif" }}
                    >
                      {formatCurrency(p.total_price)}
                    </span>
                    <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {p.total_area} {p.area_unit}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Featured + Recently Viewed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4A72C]" />
              <h2
                className="text-base font-semibold text-[#111827] dark:text-white"
                style={{ fontFamily: "Manrope, sans-serif" }}
              >
                Featured Properties
              </h2>
            </div>
            <Link href="/dashboard/user/explore?featured=true" className="text-xs font-medium text-[#0F9D8A] hover:underline">
              View All
            </Link>
          </div>
          {featured.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              No featured properties highlighted right now.
            </p>
          ) : (
            <div className="space-y-3">
              {featured.map((p) => (
                <Link
                  key={p.id}
                  href={`/dashboard/user/properties/${p.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E2E8F0] dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111827] dark:text-white truncate">{p.title}</p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                      {p.category} · {p.city} · {p.vendor_company}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-[#0B1F3A] dark:text-[#D4A72C]">
                      {formatCurrency(p.total_price)}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#0F9D8A] font-medium">
                      <ShieldCheck className="w-3 h-3" /> Verified
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0F9D8A]" />
            <h2
              className="text-base font-semibold text-[#111827] dark:text-white"
              style={{ fontFamily: "Manrope, sans-serif" }}
            >
              Recently Viewed Properties
            </h2>
          </div>
          {recentlyViewed.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Properties you inspect in Explore Properties will appear here automatically.
            </p>
          ) : (
            <div className="space-y-3">
              {recentlyViewed.map((p) => (
                <Link
                  key={p.id}
                  href={`/dashboard/user/properties/${p.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E2E8F0] dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111827] dark:text-white truncate">{p.title}</p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                      {p.locality}, {p.city} · {p.total_area} {p.area_unit}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-[#0B1F3A] dark:text-[#D4A72C] shrink-0">
                    {formatCurrency(p.total_price)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Site Visits & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2
              className="text-base font-semibold text-[#111827] dark:text-white"
              style={{ fontFamily: "Manrope, sans-serif" }}
            >
              Upcoming Site Visits
            </h2>
            <Link href="/dashboard/user/appointments" className="text-xs font-medium text-[#0F9D8A] hover:underline">
              Manage Visits
            </Link>
          </div>
          {upcomingVisits.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No Upcoming Site Visits"
              description="Schedule a site walkthrough from any property listing page."
            />
          ) : (
            <div className="space-y-3">
              {upcomingVisits.map((v) => (
                <div
                  key={v.id}
                  className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111827] dark:text-white truncate">
                      {v.property_title}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {formatDate(v.scheduled_date)} · {v.time_slot} · {v.vendor_company}
                    </p>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2
              className="text-base font-semibold text-[#111827] dark:text-white"
              style={{ fontFamily: "Manrope, sans-serif" }}
            >
              Recent Activity
            </h2>
            <Link href="/dashboard/user/notifications" className="text-xs font-medium text-[#0F9D8A] hover:underline">
              All Notifications
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">No recent activity recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentActivity.map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#111827] dark:text-white truncate">{a.title}</p>
                    <span className="text-[11px] text-[#64748B] shrink-0">{formatDate(a.created_at)}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400 line-clamp-2">{a.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

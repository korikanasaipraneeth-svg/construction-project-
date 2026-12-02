"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Eye, Heart, MessageSquare } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import type { VendorAnalyticsData } from "@/lib/dashboard-data";
import { KpiCard, SkeletonGrid, StatusBadge } from "@/components/dashboard/ui";

export default function VendorAnalyticsClient({ initialData }: { initialData?: VendorAnalyticsData }) {
  const [loading, setLoading] = useState(!initialData);
  const [totals, setTotals] = useState(
    initialData?.totals || { totalViews: 0, totalEnquiries: 0, totalWishlists: 0 }
  );
  const [propertyWise, setPropertyWise] = useState(initialData?.propertyWise || []);
  const [monthly, setMonthly] = useState(initialData?.monthlyPerformance || []);

  useEffect(() => {
    if (initialData) return;
    apiFetch<VendorAnalyticsData>("/api/vendor/analytics")
      .then((res) => {
        if (res.ok) {
          setTotals(res.data.totals);
          setPropertyWise(res.data.propertyWise || []);
          setMonthly(res.data.monthlyPerformance || []);
        }
      })
      .finally(() => setLoading(false));
  }, [initialData]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          Vendor Analytics
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Actual recorded views, buyer enquiries, wishlist saves, and monthly performance metrics.
        </p>
      </div>

      {loading ? (
        <SkeletonGrid count={4} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KpiCard label="Total Property Views" value={totals.totalViews} icon={Eye} accent="gold" />
            <KpiCard label="Total Enquiries" value={totals.totalEnquiries} icon={MessageSquare} accent="teal" />
            <KpiCard label="Total Wishlist Saves" value={totals.totalWishlists} icon={Heart} accent="rose" />
          </div>

          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#D4A72C]" />
              <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                6-Month Activity Trend
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {monthly.map((m) => (
                <div
                  key={m.month}
                  className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 text-xs space-y-1"
                >
                  <p className="font-semibold text-[#111827] dark:text-white">{m.month}</p>
                  <p className="text-[#0F9D8A]">Enquiries: {m.enquiries}</p>
                  <p className="text-[#D4A72C]">Visits: {m.appointments}</p>
                  <p className="text-[#64748B]">Bookings: {m.bookings}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
            <div className="p-4 sm:p-5 border-b border-[#E2E8F0] dark:border-white/10">
              <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                Property-Wise Engagement
              </h2>
            </div>
            <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
              {propertyWise.map((p) => (
                <div key={p.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">{p.title}</p>
                      <p className="text-[#64748B]">{p.property_code} · {p.category}</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                    <div><span className="text-[#64748B] block">Views</span><strong className="text-[#111827] dark:text-white">{p.views_count}</strong></div>
                    <div><span className="text-[#64748B] block">Enquiries</span><strong className="text-[#111827] dark:text-white">{p.enquiries_count}</strong></div>
                    <div><span className="text-[#64748B] block">Wishlists</span><strong className="text-[#111827] dark:text-white">{p.wishlists_count}</strong></div>
                    <div><span className="text-[#64748B] block">Visits</span><strong className="text-[#111827] dark:text-white">{p.appointments_count}</strong></div>
                    <div><span className="text-[#64748B] block">Bookings</span><strong className="text-[#111827] dark:text-white">{p.bookings_count}</strong></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                  <tr>
                    <th className="py-3 px-4">Property</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Views</th>
                    <th className="py-3 px-4">Enquiries</th>
                    <th className="py-3 px-4">Wishlists</th>
                    <th className="py-3 px-4">Visits</th>
                    <th className="py-3 px-4">Bookings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                  {propertyWise.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold">{p.title}</p>
                        <p className="text-[#64748B]">{p.property_code} · {p.category}</p>
                      </td>
                      <td className="py-3 px-4"><StatusBadge status={p.status} /></td>
                      <td className="py-3 px-4 font-semibold">{p.views_count}</td>
                      <td className="py-3 px-4">{p.enquiries_count}</td>
                      <td className="py-3 px-4">{p.wishlists_count}</td>
                      <td className="py-3 px-4">{p.appointments_count}</td>
                      <td className="py-3 px-4">{p.bookings_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

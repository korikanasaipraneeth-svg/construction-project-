"use client";

import React, { useEffect, useState } from "react";
import { Users, UserCheck, Building2, CheckCircle2, Clock, MessageSquare, Calendar, Briefcase } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import type { AdminAnalyticsData } from "@/lib/dashboard-data";
import { KpiCard, SkeletonGrid } from "@/components/dashboard/ui";

export default function AdminAnalyticsClient({ initialData }: { initialData?: AdminAnalyticsData }) {
  const [loading, setLoading] = useState(!initialData);
  const [summary, setSummary] = useState(
    initialData?.summary || {
      totalUsers: 0,
      approvedVendors: 0,
      totalProperties: 0,
      activeListings: 0,
      pendingApprovals: 0,
      totalEnquiries: 0,
      totalAppointments: 0,
      totalBookings: 0,
    }
  );
  const [categories, setCategories] = useState(initialData?.categoryDistribution || []);
  const [locations, setLocations] = useState(initialData?.locationDistribution || []);
  const [trends, setTrends] = useState(initialData?.monthlyTrends || []);

  useEffect(() => {
    if (initialData) return;
    apiFetch<AdminAnalyticsData>("/api/admin/analytics")
      .then((res) => {
        if (res.ok) {
          setSummary(res.data.summary);
          setCategories(res.data.categoryDistribution || []);
          setLocations(res.data.locationDistribution || []);
          setTrends(res.data.monthlyTrends || []);
        }
      })
      .finally(() => setLoading(false));
  }, [initialData]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          Analytics & Reports
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Live database metrics across registrations, vendor approvals, property distribution, and transaction workflows.
        </p>
      </div>

      {loading ? (
        <SkeletonGrid count={8} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Registered Users" value={summary.totalUsers} icon={Users} accent="navy" />
            <KpiCard label="Approved Vendors" value={summary.approvedVendors} icon={UserCheck} accent="teal" />
            <KpiCard label="Total Properties" value={summary.totalProperties} icon={Building2} accent="navy" />
            <KpiCard label="Active Listings" value={summary.activeListings} icon={CheckCircle2} accent="teal" />
            <KpiCard label="Pending Approvals" value={summary.pendingApprovals} icon={Clock} accent="amber" />
            <KpiCard label="Total Enquiries" value={summary.totalEnquiries} icon={MessageSquare} accent="gold" />
            <KpiCard label="Total Appointments" value={summary.totalAppointments} icon={Calendar} accent="teal" />
            <KpiCard label="Total Bookings" value={summary.totalBookings} icon={Briefcase} accent="gold" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                Property Category Distribution
              </h2>
              {categories.length === 0 ? (
                <p className="text-xs text-[#64748B]">No property records yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {categories.map((c) => (
                    <div key={c.category} className="space-y-1 text-xs">
                      <div className="flex justify-between font-medium">
                        <span>{c.category}</span>
                        <span>{c.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#D4A72C] rounded-full"
                          style={{
                            width: `${Math.min(100, Math.round((c.count / Math.max(summary.totalProperties, 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                Location-Wise Property Distribution
              </h2>
              {locations.length === 0 ? (
                <p className="text-xs text-[#64748B]">No location records yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {locations.map((l) => (
                    <div key={l.city} className="space-y-1 text-xs">
                      <div className="flex justify-between font-medium">
                        <span>{l.city}</span>
                        <span>{l.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#0F9D8A] rounded-full"
                          style={{
                            width: `${Math.min(100, Math.round((l.count / Math.max(summary.totalProperties, 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
            <div className="p-4 sm:p-5 border-b border-[#E2E8F0] dark:border-white/10">
              <h2 className="text-base font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                Monthly Platform Trends
              </h2>
            </div>
            <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
              {trends.map((t) => (
                <div key={t.month} className="p-4 space-y-2 text-xs">
                  <p className="font-semibold text-sm text-[#111827] dark:text-white">{t.month}</p>
                  <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                    <div><span className="text-[#64748B] block">Users</span><strong>{t.users}</strong></div>
                    <div><span className="text-[#64748B] block">Vendors</span><strong>{t.vendors}</strong></div>
                    <div><span className="text-[#64748B] block">Listings</span><strong>{t.properties}</strong></div>
                    <div><span className="text-[#64748B] block">Visits</span><strong>{t.appointments}</strong></div>
                    <div><span className="text-[#64748B] block">Bookings</span><strong>{t.bookings}</strong></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-[#64748B] uppercase">
                  <tr>
                    <th className="py-3 px-4">Month</th>
                    <th className="py-3 px-4">New Users</th>
                    <th className="py-3 px-4">New Vendors</th>
                    <th className="py-3 px-4">New Listings</th>
                    <th className="py-3 px-4">Appointments</th>
                    <th className="py-3 px-4">Bookings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10">
                  {trends.map((t) => (
                    <tr key={t.month}>
                      <td className="py-3 px-4 font-semibold">{t.month}</td>
                      <td className="py-3 px-4">{t.users}</td>
                      <td className="py-3 px-4">{t.vendors}</td>
                      <td className="py-3 px-4">{t.properties}</td>
                      <td className="py-3 px-4">{t.appointments}</td>
                      <td className="py-3 px-4">{t.bookings}</td>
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

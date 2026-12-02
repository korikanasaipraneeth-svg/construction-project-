"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Briefcase, Search } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { EmptyState, SkeletonGrid, StatusBadge, ToastBanner, formatCurrency, formatDate } from "@/components/dashboard/ui";

interface AdminBookingRow {
  id: string;
  booking_code: string;
  property_title: string;
  property_code: string;
  buyer_name: string;
  vendor_company: string;
  booking_amount: number;
  status: string;
  payment_status: string;
  dispute_flag: boolean;
  dispute_notes: string | null;
  created_at: string;
}

export default function AdminBookingsPage() {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 250);
  const [status, setStatus] = useState("ALL");
  const [disputesOnly, setDisputesOnly] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
      if (status !== "ALL") sp.set("status", status);
      if (disputesOnly) sp.set("disputes", "true");
      const res = await apiFetch<{ bookings: AdminBookingRow[] }>(`/api/admin/bookings?${sp.toString()}`);
      if (res.ok) {
        setBookings(res.data.bookings || []);
        setHasLoaded(true);
      }
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, status, disputesOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleDispute = async (b: AdminBookingRow) => {
    const res = await apiFetch(`/api/admin/bookings/${b.id}`, {
      method: "PATCH",
      body: JSON.stringify({ disputeFlag: !b.dispute_flag }),
    });
    if (res.ok) {
      setBanner({ type: "success", text: `Updated dispute flag for ${b.booking_code}.` });
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          Booking Management
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Monitor booking progress, cancellation requests, refunds, and resolve booking disputes.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search booking ID, buyer, vendor, property..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="REQUESTED">Requested</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="PAYMENT_PENDING">Payment Pending</option>
          <option value="PAYMENT_COMPLETED">Payment Completed</option>
          <option value="DOCUMENTATION">Documentation</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="REFUND_PROCESSING">Refund Processing</option>
        </select>
        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={disputesOnly}
            onChange={(e) => setDisputesOnly(e.target.checked)}
          />
          <span>Disputes Only</span>
        </label>
      </div>

      {loading && !hasLoaded ? (
        <SkeletonGrid count={4} />
      ) : bookings.length === 0 ? (
        <EmptyState icon={Briefcase} title="No Bookings Found" description="No booking records match the filter." />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {bookings.map((b) => (
              <div key={b.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#D4A72C]">{b.booking_code}</span>
                    <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">{b.property_title}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusBadge status={b.status} />
                    <StatusBadge status={b.payment_status} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <div>
                    <span className="text-[#64748B] block">Buyer / Vendor</span>
                    <span className="font-semibold block">{b.buyer_name}</span>
                    <span className="text-[#64748B]">{b.vendor_company}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Amount · Date</span>
                    <span className="font-bold text-[#D4A72C]">{formatCurrency(b.booking_amount)}</span>
                    <p className="text-[10px] text-[#64748B]">{formatDate(b.created_at)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleDispute(b)}
                  className={`w-full py-2 min-h-[38px] rounded-lg border text-xs font-medium ${
                    b.dispute_flag ? "border-rose-400 text-rose-600 bg-rose-50" : "border-[#E2E8F0] dark:border-white/15"
                  }`}
                >
                  {b.dispute_flag ? "Clear Dispute" : "Flag Dispute"}
                </button>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                <tr>
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Buyer / Vendor</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Dispute</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-mono font-semibold">{b.booking_code}</td>
                    <td className="py-3 px-4">{b.property_title}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold">{b.buyer_name}</p>
                      <p className="text-[#64748B]">{b.vendor_company}</p>
                    </td>
                    <td className="py-3 px-4 font-semibold">{formatCurrency(b.booking_amount)}</td>
                    <td className="py-3 px-4"><StatusBadge status={b.status} /></td>
                    <td className="py-3 px-4"><StatusBadge status={b.payment_status} /></td>
                    <td className="py-3 px-4">{formatDate(b.created_at)}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleDispute(b)}
                        className={`px-2.5 py-1 rounded-lg border text-xs ${
                          b.dispute_flag ? "border-rose-400 text-rose-600 bg-rose-50" : "border-[#E2E8F0]"
                        }`}
                      >
                        {b.dispute_flag ? "Clear Dispute" : "Flag Dispute"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Briefcase } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import {
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatCurrency,
  formatDate,
} from "@/components/dashboard/ui";

interface VendorBooking {
  id: string;
  booking_code: string;
  property_title: string;
  property_code: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
  booking_amount: number;
  token_amount: number | null;
  status: string;
  payment_status: string;
  receipt_number: string | null;
  created_at: string;
}

export default function VendorBookingsPage() {
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<VendorBooking[]>([]);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ bookings: VendorBooking[] }>("/api/vendor/bookings");
      if (res.ok) setBookings(res.data.bookings || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id: string, status: string) => {
    setBanner(null);
    const res = await apiFetch<{ error?: string }>(`/api/vendor/bookings/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Update failed." });
      return;
    }
    setBanner({ type: "success", text: `Booking updated to ${status}.` });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          Property Bookings
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Review buyer booking requests, confirm reservations, and manage documentation stages.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading ? (
        <SkeletonGrid count={4} />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No Property Bookings Yet"
          description="Incoming booking requests for your published properties will appear here."
        />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {bookings.map((b) => (
              <div key={b.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#D4A72C]">{b.booking_code}</span>
                    <p className="font-semibold text-sm text-[#111827] dark:text-white">{b.buyer_name}</p>
                    <p className="text-[#64748B] break-all">{b.buyer_phone || b.buyer_email}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusBadge status={b.status} />
                    <StatusBadge status={b.payment_status} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <div>
                    <span className="text-[#64748B] block">Property</span>
                    <span className="font-medium text-[#111827] dark:text-white">{b.property_title}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Amount · Date</span>
                    <span className="font-bold text-[#D4A72C]">{formatCurrency(b.booking_amount)}</span>
                    <p className="text-[10px] text-[#64748B]">{formatDate(b.created_at)}</p>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">
                    Update Workflow Status
                  </label>
                  <select
                    value={b.status}
                    onChange={(e) => updateStatus(b.id, e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
                  >
                    <option value="REQUESTED">REQUESTED</option>
                    <option value="CONFIRMED">CONFIRMED</option>
                    <option value="PAYMENT_PENDING">PAYMENT_PENDING</option>
                    <option value="PAYMENT_COMPLETED">PAYMENT_COMPLETED</option>
                    <option value="DOCUMENTATION">DOCUMENTATION</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                <tr>
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Buyer</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="py-3 px-4 font-mono font-semibold">{b.booking_code}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold">{b.buyer_name}</p>
                      <p className="text-[#64748B]">{b.buyer_phone || b.buyer_email}</p>
                    </td>
                    <td className="py-3 px-4">{b.property_title}</td>
                    <td className="py-3 px-4 font-semibold">{formatCurrency(b.booking_amount)}</td>
                    <td className="py-3 px-4"><StatusBadge status={b.status} /></td>
                    <td className="py-3 px-4"><StatusBadge status={b.payment_status} /></td>
                    <td className="py-3 px-4">{formatDate(b.created_at)}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <select
                        value={b.status}
                        onChange={(e) => updateStatus(b.id, e.target.value)}
                        className="h-8 px-2 rounded-lg border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
                      >
                        <option value="REQUESTED">REQUESTED</option>
                        <option value="CONFIRMED">CONFIRMED</option>
                        <option value="PAYMENT_PENDING">PAYMENT_PENDING</option>
                        <option value="PAYMENT_COMPLETED">PAYMENT_COMPLETED</option>
                        <option value="DOCUMENTATION">DOCUMENTATION</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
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

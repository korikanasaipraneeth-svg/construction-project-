"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Briefcase, ExternalLink } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import {
  ConfirmDialog,
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatCurrency,
  formatDate,
} from "@/components/dashboard/ui";

interface BookingRow {
  id: string;
  booking_code: string;
  property_id: string;
  property_title: string;
  property_code: string;
  category: string;
  city: string;
  locality: string;
  property_status: string;
  vendor_name: string;
  vendor_company: string;
  booking_amount: number;
  token_amount: number | null;
  status: string;
  payment_status: string;
  receipt_number: string | null;
  vendor_notes: string | null;
  created_at: string;
}

export default function UserBookingsPage() {
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [cancelTarget, setCancelTarget] = useState<BookingRow | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ bookings: BookingRow[] }>("/api/user/bookings");
      if (res.ok) setBookings(res.data.bookings || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancelBooking = async (reason: string) => {
    if (!cancelTarget) return;
    const res = await apiFetch<{ error?: string }>(`/api/user/bookings/${cancelTarget.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "CANCELLED", cancellationReason: reason }),
    });
    setCancelTarget(null);
    if (res.ok) {
      setBanner({ type: "success", text: "Booking cancellation recorded." });
      await load();
    } else {
      setBanner({ type: "error", text: res.data.error || "Unable to cancel booking." });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          My Bookings
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Track booking requests, documentation progress, and receipts. Note: submitting a booking request does not represent legal property transfer until confirmed and documented.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading ? (
        <SkeletonGrid count={4} />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No Property Bookings Yet"
          description="Submit a booking request from any verified property listing page to reserve and begin documentation."
          action={
            <Link
              href="/dashboard/user/explore"
              className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
            >
              Explore Properties
            </Link>
          }
        />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {bookings.map((b) => (
              <div key={b.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#D4A72C]">{b.booking_code}</span>
                    {b.receipt_number && (
                      <p className="text-[10px] text-[#0F9D8A]">Receipt: {b.receipt_number}</p>
                    )}
                    <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">
                      {b.property_title}
                    </p>
                    <p className="text-[#64748B]">{b.locality}, {b.city}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusBadge status={b.status} />
                    <StatusBadge status={b.payment_status} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <div>
                    <span className="text-[#64748B] block">Amount</span>
                    <span className="font-bold text-[#111827] dark:text-white">{formatCurrency(b.booking_amount)}</span>
                    {b.token_amount && (
                      <p className="text-[10px] text-[#64748B]">Token: {formatCurrency(b.token_amount)}</p>
                    )}
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Vendor</span>
                    <span className="font-medium">{b.vendor_company || b.vendor_name}</span>
                    <p className="text-[10px] text-[#64748B]">{formatDate(b.created_at)}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href={`/dashboard/user/properties/${b.property_id}`}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-white/15 font-medium"
                  >
                    <span>View</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                  {["REQUESTED", "CONFIRMED", "PAYMENT_PENDING"].includes(b.status) && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(b)}
                      className="px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                    >
                      Cancel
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
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Booking Status</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="py-3 px-4 font-mono font-semibold">
                      <p>{b.booking_code}</p>
                      {b.receipt_number && (
                        <p className="text-[10px] text-[#0F9D8A]">Receipt: {b.receipt_number}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#111827] dark:text-white">{b.property_title}</p>
                      <p className="text-[#64748B]">{b.locality}, {b.city}</p>
                    </td>
                    <td className="py-3 px-4">{b.vendor_company || b.vendor_name}</td>
                    <td className="py-3 px-4 font-semibold">
                      {formatCurrency(b.booking_amount)}
                      {b.token_amount && (
                        <p className="text-[10px] text-[#64748B]">Token: {formatCurrency(b.token_amount)}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={b.payment_status} />
                    </td>
                    <td className="py-3 px-4">{formatDate(b.created_at)}</td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <Link
                        href={`/dashboard/user/properties/${b.property_id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/15"
                      >
                        <span>View</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                      {["REQUESTED", "CONFIRMED", "PAYMENT_PENDING"].includes(b.status) && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(b)}
                          className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600"
                        >
                          Cancel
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

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Booking Request"
        message={`Cancel booking ${cancelTarget?.booking_code} for ${cancelTarget?.property_title}?`}
        confirmLabel="Cancel Booking"
        requireReason={true}
        reasonLabel="Cancellation Reason"
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleCancelBooking}
      />
    </div>
  );
}

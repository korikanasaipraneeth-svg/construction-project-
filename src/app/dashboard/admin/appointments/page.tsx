"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Calendar } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { EmptyState, SkeletonGrid, StatusBadge, formatDate } from "@/components/dashboard/ui";

interface AdminAppointmentRow {
  id: string;
  appointment_code: string;
  property_title: string;
  city: string;
  buyer_name: string;
  vendor_company: string;
  scheduled_date_text: string;
  time_slot: string;
  status: string;
  has_complaint: boolean;
  complaint_note: string | null;
}

export default function AdminAppointmentsPage() {
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<AdminAppointmentRow[]>([]);
  const [status, setStatus] = useState("ALL");
  const [date, setDate] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (status !== "ALL") sp.set("status", status);
      if (date) sp.set("date", date);
      const res = await apiFetch<{ appointments: AdminAppointmentRow[] }>(
        `/api/admin/appointments?${sp.toString()}`
      );
      if (res.ok) setAppointments(res.data.appointments || []);
    } finally {
      setLoading(false);
    }
  }, [status, date]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Appointment Management
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Track site visit confirmations, cancellations, completed visits, and appointment complaints.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full sm:w-auto h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-sm"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full sm:w-auto h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="REQUESTED">Requested</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="RESCHEDULED">Rescheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="NO_SHOW">No Show</option>
          </select>
        </div>
      </div>

      {loading ? (
        <SkeletonGrid count={4} />
      ) : appointments.length === 0 ? (
        <EmptyState icon={Calendar} title="No Appointments Found" description="No appointments match the current filter." />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {appointments.map((a) => (
              <div key={a.id} className="p-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#D4A72C]">{a.appointment_code}</span>
                    <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">{a.property_title}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <div>
                    <span className="text-[#64748B] block">Buyer</span>
                    <span className="font-medium">{a.buyer_name}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Vendor</span>
                    <span className="font-medium">{a.vendor_company}</span>
                  </div>
                </div>
                <p className="text-[11px] text-[#64748B]">{formatDate(a.scheduled_date_text)} · {a.time_slot}</p>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Buyer</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">Date & Slot</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 px-4 font-mono font-semibold">{a.appointment_code}</td>
                    <td className="py-3 px-4">{a.property_title}</td>
                    <td className="py-3 px-4">{a.buyer_name}</td>
                    <td className="py-3 px-4">{a.vendor_company}</td>
                    <td className="py-3 px-4">{formatDate(a.scheduled_date_text)} · {a.time_slot}</td>
                    <td className="py-3 px-4"><StatusBadge status={a.status} /></td>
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

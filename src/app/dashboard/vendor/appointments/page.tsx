"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Calendar, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import {
  ConfirmDialog,
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatDate,
} from "@/components/dashboard/ui";

interface VendorAppointment {
  id: string;
  appointment_code: string;
  property_title: string;
  city: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
  scheduled_date_text: string;
  time_slot: string;
  visit_message: string | null;
  status: string;
}

const TIME_SLOTS = [
  "09:30 AM - 10:30 AM",
  "11:00 AM - 12:00 PM",
  "02:00 PM - 03:00 PM",
  "04:00 PM - 05:00 PM",
];

export default function VendorAppointmentsPage() {
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<VendorAppointment[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<VendorAppointment | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<VendorAppointment | null>(null);
  const [reschedForm, setReschedForm] = useState({ scheduledDate: "", timeSlot: TIME_SLOTS[0], note: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (statusFilter !== "ALL") sp.set("status", statusFilter);
      const res = await apiFetch<{ appointments: VendorAppointment[] }>(
        `/api/vendor/appointments?${sp.toString()}`
      );
      if (res.ok) setAppointments(res.data.appointments || []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (
    id: string,
    action: "CONFIRM" | "COMPLETE" | "NO_SHOW" | "REJECT",
    note?: string
  ) => {
    setBanner(null);
    const res = await apiFetch<{ error?: string }>(`/api/vendor/appointments/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ action, note }),
    });
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Action failed." });
      return;
    }
    setBanner({ type: "success", text: `Appointment updated (${action}).` });
    await load();
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    const res = await apiFetch<{ error?: string }>(`/api/vendor/appointments/${rescheduleTarget.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        action: "RESCHEDULE",
        scheduledDate: reschedForm.scheduledDate,
        timeSlot: reschedForm.timeSlot,
        note: reschedForm.note,
      }),
    });
    setRescheduleTarget(null);
    if (!res.ok) {
      setBanner({ type: "error", text: res.data.error || "Unable to suggest slot." });
      return;
    }
    setBanner({ type: "success", text: "Suggested alternative date sent to buyer." });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Site Visit Appointments
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Confirm buyer site visits, suggest alternative dates, and track completed walkthroughs.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-sm"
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

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading ? (
        <SkeletonGrid count={4} />
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No Site Visit Requests"
          description="When buyers request site walkthroughs on your published properties, they will appear here."
        />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {appointments.map((a) => (
              <div key={a.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#D4A72C]">{a.appointment_code}</span>
                    <p className="font-semibold text-sm text-[#111827] dark:text-white">{a.buyer_name}</p>
                    <p className="text-[#64748B] break-all">{a.buyer_phone || a.buyer_email}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <div className="text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl space-y-1">
                  <p className="font-semibold text-[#111827] dark:text-white">{a.property_title}</p>
                  <p className="text-[#64748B]">{formatDate(a.scheduled_date_text)} · {a.time_slot}</p>
                  {a.visit_message && <p className="text-[#64748B]">{a.visit_message}</p>}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {["REQUESTED", "RESCHEDULED"].includes(a.status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleAction(a.id, "CONFIRM")}
                        className="px-3 py-2 min-h-[36px] rounded-lg bg-[#0F9D8A] text-white font-medium"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTarget(a);
                          setReschedForm({
                            scheduledDate: a.scheduled_date_text,
                            timeSlot: a.time_slot,
                            note: "",
                          });
                        }}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-white/15"
                      >
                        Suggest Slot
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectTarget(a)}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {a.status === "CONFIRMED" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleAction(a.id, "COMPLETE")}
                        className="px-3 py-2 min-h-[36px] rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A]"
                      >
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(a.id, "NO_SHOW")}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                      >
                        No-Show
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                <tr>
                  <th className="py-3 px-4">Appointment</th>
                  <th className="py-3 px-4">Buyer</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {appointments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="py-3 px-4 font-mono font-semibold">{a.appointment_code}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold">{a.buyer_name}</p>
                      <p className="text-[#64748B]">{a.buyer_phone || a.buyer_email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold">{a.property_title}</p>
                      {a.visit_message && <p className="text-[#64748B] truncate max-w-[200px]">{a.visit_message}</p>}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium">{formatDate(a.scheduled_date_text)}</p>
                      <p className="text-[#64748B]">{a.time_slot}</p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {["REQUESTED", "RESCHEDULED"].includes(a.status) && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAction(a.id, "CONFIRM")}
                            className="px-2.5 py-1 rounded-lg bg-[#0F9D8A] text-white font-medium"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(a);
                              setReschedForm({
                                scheduledDate: a.scheduled_date_text,
                                timeSlot: a.time_slot,
                                note: "",
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/15"
                          >
                            Suggest Slot
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectTarget(a)}
                            className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {a.status === "CONFIRMED" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAction(a.id, "COMPLETE")}
                            className="px-2.5 py-1 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A]"
                          >
                            Mark Completed
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction(a.id, "NO_SHOW")}
                            className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600"
                          >
                            No-Show
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleReschedule}
            className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold">Suggest Alternative Slot</h3>
              <button type="button" onClick={() => setRescheduleTarget(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="date"
              required
              min={new Date().toISOString().slice(0, 10)}
              value={reschedForm.scheduledDate}
              onChange={(e) => setReschedForm({ ...reschedForm, scheduledDate: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
            <select
              value={reschedForm.timeSlot}
              onChange={(e) => setReschedForm({ ...reschedForm, timeSlot: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            >
              {TIME_SLOTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <textarea
              rows={3}
              value={reschedForm.note}
              onChange={(e) => setReschedForm({ ...reschedForm, note: e.target.value })}
              placeholder="Note to buyer..."
              className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold">
                Send Proposal
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject Site Visit"
        message={`Provide a reason for rejecting ${rejectTarget?.appointment_code}.`}
        confirmLabel="Reject Visit"
        requireReason={true}
        reasonLabel="Rejection Reason"
        onCancel={() => setRejectTarget(null)}
        onConfirm={(reason) => {
          const id = rejectTarget?.id;
          setRejectTarget(null);
          if (id) handleAction(id, "REJECT", reason);
        }}
      />
    </div>
  );
}

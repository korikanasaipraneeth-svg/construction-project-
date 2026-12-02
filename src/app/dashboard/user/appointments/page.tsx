"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Calendar, Plus, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import {
  ConfirmDialog,
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatDate,
} from "@/components/dashboard/ui";

interface AppointmentRow {
  id: string;
  appointment_code: string;
  property_id: string;
  property_title: string;
  city: string;
  locality: string;
  vendor_name: string;
  vendor_company: string;
  scheduled_date: string;
  time_slot: string;
  visit_message: string | null;
  vendor_response_note: string | null;
  status: string;
}

interface PropertyOption {
  id: string;
  title: string;
  city: string;
}

const TIME_SLOTS = [
  "09:30 AM - 10:30 AM",
  "11:00 AM - 12:00 PM",
  "02:00 PM - 03:00 PM",
  "04:00 PM - 05:00 PM",
];

export default function UserAppointmentsPage() {
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRow | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AppointmentRow | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    propertyId: "",
    scheduledDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    timeSlot: TIME_SLOTS[0],
    visitMessage: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, pRes] = await Promise.all([
        apiFetch<{ appointments: AppointmentRow[] }>("/api/user/appointments"),
        apiFetch<{ properties: PropertyOption[] }>("/api/properties?limit=48"),
      ]);
      if (aRes.ok) setAppointments(aRes.data.appointments || []);
      if (pRes.ok) {
        const list = pRes.data.properties || [];
        setProperties(list);
        if (list.length > 0) {
          setForm((prev) => (prev.propertyId ? prev : { ...prev, propertyId: list[0].id }));
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ appointment?: { appointment_code: string }; error?: string }>(
        "/api/user/appointments",
        {
          method: "POST",
          body: JSON.stringify(form),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to request appointment." });
        return;
      }
      setShowModal(false);
      setBanner({
        type: "success",
        text: `Appointment ${res.data.appointment?.appointment_code} requested!`,
      });
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string }>(
        `/api/user/appointments/${rescheduleTarget.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "RESCHEDULE",
            scheduledDate: form.scheduledDate,
            timeSlot: form.timeSlot,
            note: form.visitMessage,
          }),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Unable to reschedule." });
        return;
      }
      setRescheduleTarget(null);
      setBanner({ type: "success", text: "Appointment rescheduled." });
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (reason: string) => {
    if (!cancelTarget) return;
    const res = await apiFetch<{ error?: string }>(`/api/user/appointments/${cancelTarget.id}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "CANCEL", note: reason }),
    });
    setCancelTarget(null);
    if (res.ok) {
      setBanner({ type: "success", text: "Appointment cancelled." });
      await load();
    } else {
      setBanner({ type: "error", text: res.data.error || "Failed to cancel." });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            My Appointments
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Schedule site visits, reschedule time slots, and track confirmations from property owners.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          disabled={properties.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold disabled:opacity-40"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule Site Visit</span>
        </button>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading ? (
        <SkeletonGrid count={4} />
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No Site Visits Scheduled"
          description="Book an on-site property walkthrough with a verified vendor."
        />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {appointments.map((a) => (
              <div key={a.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#D4A72C]">{a.appointment_code}</span>
                    <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">
                      {a.property_title}
                    </p>
                    <p className="text-[#64748B]">{a.locality}, {a.city}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <div>
                    <span className="text-[#64748B] block">Vendor</span>
                    <span className="font-medium text-[#111827] dark:text-white">{a.vendor_company || a.vendor_name}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Schedule</span>
                    <span className="font-medium">{formatDate(a.scheduled_date)} · {a.time_slot}</span>
                  </div>
                </div>
                {a.vendor_response_note && (
                  <p className="text-[11px] text-[#0F9D8A]">Note: {a.vendor_response_note}</p>
                )}
                {["REQUESTED", "CONFIRMED", "RESCHEDULED"].includes(a.status) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleTarget(a);
                        setForm((prev) => ({
                          ...prev,
                          scheduledDate: a.scheduled_date.slice(0, 10),
                          timeSlot: a.time_slot,
                          visitMessage: a.visit_message || "",
                        }));
                      }}
                      className="px-3 py-2 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-white/15 font-medium"
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTarget(a)}
                      className="px-3 py-2 min-h-[36px] rounded-lg border border-rose-300 text-rose-600"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                <tr>
                  <th className="py-3 px-4">Appointment ID</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {appointments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                    <td className="py-3 px-4 font-mono font-semibold">{a.appointment_code}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#111827] dark:text-white">{a.property_title}</p>
                      <p className="text-[#64748B]">{a.locality}, {a.city}</p>
                      {a.vendor_response_note && (
                        <p className="mt-1 text-[11px] text-[#0F9D8A]">Note: {a.vendor_response_note}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">{a.vendor_company || a.vendor_name}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium">{formatDate(a.scheduled_date)}</p>
                      <p className="text-[#64748B]">{a.time_slot}</p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {["REQUESTED", "CONFIRMED", "RESCHEDULED"].includes(a.status) && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(a);
                              setForm((prev) => ({
                                ...prev,
                                scheduledDate: a.scheduled_date.slice(0, 10),
                                timeSlot: a.time_slot,
                                visitMessage: a.visit_message || "",
                              }));
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/15 font-medium"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancelTarget(a)}
                            className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600"
                          >
                            Cancel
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

      {/* Schedule / Reschedule Modal */}
      {(showModal || rescheduleTarget) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={rescheduleTarget ? handleReschedule : handleCreate}
            className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                {rescheduleTarget ? `Reschedule ${rescheduleTarget.appointment_code}` : "Schedule Site Visit"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setRescheduleTarget(null);
                }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {!rescheduleTarget && (
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Property</label>
                <select
                  value={form.propertyId}
                  onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.city})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Visit Date</label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                  value={form.scheduledDate}
                  onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Time Slot</label>
                <select
                  value={form.timeSlot}
                  onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                >
                  {TIME_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Message</label>
              <textarea
                rows={3}
                value={form.visitMessage}
                onChange={(e) => setForm({ ...form, visitMessage: e.target.value })}
                placeholder="Notes for the property owner..."
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setRescheduleTarget(null);
                }}
                className="px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
              >
                {submitting ? "Saving..." : rescheduleTarget ? "Confirm Reschedule" : "Request Visit"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Appointment"
        message={`Cancel site visit ${cancelTarget?.appointment_code} for ${cancelTarget?.property_title}?`}
        confirmLabel="Cancel Visit"
        requireReason={true}
        reasonLabel="Cancellation Reason"
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleCancel}
      />
    </div>
  );
}

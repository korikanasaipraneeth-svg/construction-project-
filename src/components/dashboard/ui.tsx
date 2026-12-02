"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Info, X, AlertCircle } from "lucide-react";

export function formatCurrency(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return "₹0";
  if (num >= 10000000) {
    return `₹${(num / 10000000).toFixed(2)} Cr`;
  }
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(2)} L`;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const STATUS_STYLES: Record<string, string> = {
  APPROVED: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  ACCEPTED: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  PUBLISHED: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  CONFIRMED: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  COMPLETED: "bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/30",
  PAYMENT_COMPLETED: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  PAID: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  CONVERTED: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  RESOLVED: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  RESPONDED: "bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/30",
  ACTIVE: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  PENDING: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
  PENDING_APPROVAL: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
  REQUESTED: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
  PAYMENT_PENDING: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
  DOCUMENTS_REQUIRED: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35",
  RESCHEDULED: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
  RESERVED: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35",
  DOCUMENTATION: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35",
  IN_PROGRESS: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
  OPEN: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
  NEW: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
  CONTACTED: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35",
  INTERESTED: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35",
  NEGOTIATION: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
  SOLD: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  RENTED: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  DRAFT: "bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-400/30",
  CLOSED: "bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-400/30",
  WITHDRAWN: "bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-400/30",
  REJECTED: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35",
  SUSPENDED: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35",
  CANCELLED: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35",
  REMOVED: "bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-400/30",
  NO_SHOW: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35",
  LOST: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35",
  ESCALATED: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35",
  CRITICAL: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40",
  HIGH: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35",
  URGENT: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40",
  MEDIUM: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
  LOW: "bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-400/30",
  REFUND_PROCESSING: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35",
};

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const key = (status || "UNKNOWN").toUpperCase();
  const cls =
    STATUS_STYLES[key] ||
    "bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-400/30";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border tracking-wide ${cls}`}
    >
      {key.replace(/_/g, " ")}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  subtitle,
  icon: Icon,
  accent = "navy",
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "navy" | "gold" | "teal" | "amber" | "rose";
}) {
  const accentMap = {
    navy: "bg-[#0B1F3A]/8 text-[#0B1F3A] dark:bg-white/10 dark:text-white border-[#0B1F3A]/10",
    gold: "bg-[#D4A72C]/15 text-[#916F13] dark:text-[#F5E3A1] border-[#D4A72C]/30",
    teal: "bg-[#0F9D8A]/12 text-[#0B7F6F] dark:text-teal-300 border-[#0F9D8A]/25",
    amber: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
    rose: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
  };

  return (
    <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 shadow-elevation-1 hover:shadow-elevation-2 transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#64748B] dark:text-slate-400 uppercase tracking-wider truncate">
            {label}
          </p>
          <p
            className="mt-2 text-2xl sm:text-3xl font-semibold text-[#111827] dark:text-white tracking-tight"
            style={{ fontFamily: "Manrope, sans-serif" }}
          >
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400 truncate">{subtitle}</p>
          )}
        </div>
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${accentMap[accent]}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-[#0B1F3A]/50 border border-dashed border-[#E2E8F0] dark:border-white/15 rounded-2xl p-10 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-2xl bg-[#0B1F3A]/5 dark:bg-white/10 flex items-center justify-center text-[#0B1F3A] dark:text-[#D4A72C] mb-4">
        <Icon className="w-6 h-6" />
      </div>
      <h3
        className="text-base font-semibold text-[#111827] dark:text-white"
        style={{ fontFamily: "Manrope, sans-serif" }}
      >
        {title}
      </h3>
      <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400 max-w-md">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ToastBanner({
  banner,
  onClose,
}: {
  banner: { type: "success" | "error" | "info"; text: string } | null;
  onClose?: () => void;
}) {
  if (!banner) return null;
  const styles =
    banner.type === "success"
      ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200"
      : banner.type === "error"
      ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-700/50 text-rose-800 dark:text-rose-200"
      : "bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-700/50 text-sky-800 dark:text-sky-200";
  const Icon =
    banner.type === "success" ? CheckCircle2 : banner.type === "error" ? AlertCircle : Info;

  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${styles}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0" />
        <span className="truncate">{banner.text}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function SkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-[#0B1F3A]/60 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 animate-pulse"
        >
          <div className="h-3 w-24 bg-slate-200 dark:bg-white/10 rounded mb-3" />
          <div className="h-7 w-16 bg-slate-200 dark:bg-white/10 rounded mb-2" />
          <div className="h-3 w-32 bg-slate-100 dark:bg-white/5 rounded" />
        </div>
      ))}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  requireReason = false,
  reasonLabel = "Reason / Note",
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmVariant?: "danger" | "primary";
  requireReason?: boolean;
  reasonLabel?: string;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState("");
  React.useEffect(() => {
    if (open) setReason("");
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              className="text-base font-semibold text-[#111827] dark:text-white"
              style={{ fontFamily: "Manrope, sans-serif" }}
            >
              {title}
            </h3>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-300">{message}</p>
          </div>
        </div>

        {requireReason && (
          <div className="mt-4">
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
              {reasonLabel} *
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Enter details..."
              className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A72C]"
            />
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-medium border border-[#E2E8F0] dark:border-white/15 text-[#64748B] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={requireReason && !reason.trim()}
            onClick={() => onConfirm(reason.trim())}
            className={`px-4 py-2 rounded-xl text-sm font-medium text-white transition-colors disabled:opacity-50 ${
              confirmVariant === "danger"
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-[#0B1F3A] hover:bg-[#132D52] dark:bg-[#D4A72C] dark:text-[#0B1F3A]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

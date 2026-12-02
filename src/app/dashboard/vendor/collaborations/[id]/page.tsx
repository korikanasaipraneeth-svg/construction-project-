"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Mail,
  Phone,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { EmptyState, SkeletonGrid, StatusBadge, ToastBanner, formatCurrency, formatDate } from "@/components/dashboard/ui";

interface WorkspacePayload {
  collaboration: {
    id: string;
    collaborationCode: string;
    status: string;
    roleInCollaboration: "OWNER" | "REQUESTER";
    purpose: string;
    buyerRequirement: string;
    buyerBudgetRange: string | null;
    requiredPropertyType: string | null;
    preferredLocation: string | null;
    message: string | null;
    responseNote: string | null;
    shareOwnerContact: boolean;
    createdAt: string;
    property: {
      id: string;
      propertyCode: string;
      title: string;
      category: string;
      listingPurpose: string;
      city: string;
      locality: string;
      state: string;
      totalArea: number;
      areaUnit: string;
      totalPrice: number;
      status: string;
      description?: string;
    };
    participants: {
      owner: {
        userId: string;
        name: string;
        company: string;
        email: string | null;
        phone: string | null;
        businessAddress: string | null;
      };
      requester: {
        userId: string;
        name: string;
        company: string;
        email: string | null;
        phone: string | null;
      };
    };
  };
  activities: {
    id: string;
    actor_user_id: string;
    actor_name: string;
    actor_company: string;
    activity_type: string;
    content: string;
    document_id: string | null;
    original_filename: string | null;
    created_at: string;
  }[];
  myDocuments: { id: string; original_filename: string; category: string }[];
}

export default function CollaborationWorkspacePage() {
  const params = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<WorkspacePayload | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [shareOwnerContact, setShareOwnerContact] = useState(true);
  const [msgText, setMsgText] = useState("");
  const [selectedDocId, setSelectedDocId] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<WorkspacePayload & { error?: string }>(
        `/api/vendor/collaborations/${params.id}`
      );
      if (!res.ok || !res.data.collaboration) {
        setError(res.data.error || "Unable to load collaboration workspace.");
        return;
      }
      setData(res.data);
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusAction = async (
    action: "ACCEPT" | "REJECT" | "CANCEL" | "COMPLETE" | "CLOSE"
  ) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string }>(`/api/vendor/collaborations/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          action,
          ...(action === "ACCEPT" ? { shareOwnerContact } : {}),
        }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Unable to update collaboration." });
        return;
      }
      setBanner({ type: "success", text: `Collaboration updated (${action}).` });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handlePostActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgText.trim()) return;
    setBusy(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ error?: string }>(
        `/api/vendor/collaborations/${params.id}/activities`,
        {
          method: "POST",
          body: JSON.stringify({
            activityType: selectedDocId ? "DOCUMENT_SHARE" : "MESSAGE",
            content: msgText.trim(),
            documentId: selectedDocId || null,
          }),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to post update." });
        return;
      }
      setMsgText("");
      setSelectedDocId("");
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Link
          href="/dashboard/vendor/collaborations"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0B1F3A] dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Collaborations</span>
        </Link>
        <SkeletonGrid count={4} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Workspace Access Restricted"
        description={error || "Collaboration not found."}
        action={
          <Link href="/dashboard/vendor/collaborations" className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold">
            Back to Collaborations
          </Link>
        }
      />
    );
  }

  const { collaboration: col, activities, myDocuments } = data;
  const isActive = ["ACCEPTED", "ACTIVE"].includes(col.status);

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/vendor/collaborations"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0B1F3A] dark:hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Collaborations</span>
      </Link>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Header */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 flex flex-wrap items-start justify-between gap-4 shadow-elevation-1">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono font-bold text-[#D4A72C]">{col.collaborationCode}</span>
            <StatusBadge status={col.status} />
            <span className="text-xs text-[#64748B]">Created {formatDate(col.createdAt)}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            {col.property.title}
          </h1>
          <p className="text-xs text-[#64748B]">
            {col.property.propertyCode} · {col.property.category} · {col.property.locality}, {col.property.city}, {col.property.state} · {formatCurrency(col.property.totalPrice)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {col.status === "PENDING" && col.roleInCollaboration === "OWNER" && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-300 mr-2">
                <input
                  type="checkbox"
                  checked={shareOwnerContact}
                  onChange={(e) => setShareOwnerContact(e.target.checked)}
                />
                <span>Share my contact info on accept</span>
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleStatusAction("ACCEPT")}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                <Check className="w-4 h-4" />
                <span>Accept Collaboration</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleStatusAction("REJECT")}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold"
              >
                <X className="w-4 h-4" />
                <span>Reject</span>
              </button>
            </div>
          )}

          {col.status === "PENDING" && col.roleInCollaboration === "REQUESTER" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusAction("CANCEL")}
              className="px-4 py-2 rounded-xl border border-amber-400 text-amber-700 text-xs font-semibold"
            >
              Cancel Request
            </button>
          )}

          {isActive && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleStatusAction("COMPLETE")}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#0F9D8A] text-white text-xs font-semibold"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark Completed</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleStatusAction("CLOSE")}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
              >
                Close
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Requirement & Participants */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Buyer Requirement & Scope
            </h2>
            <p className="text-xs"><strong>Purpose:</strong> {col.purpose}</p>
            {col.buyerBudgetRange && <p className="text-xs"><strong>Budget:</strong> {col.buyerBudgetRange}</p>}
            {col.preferredLocation && <p className="text-xs"><strong>Preferred Location:</strong> {col.preferredLocation}</p>}
            <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">{col.buyerRequirement}</p>
            {col.property.description && (
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/10">
                <p className="text-[11px] font-semibold uppercase text-[#64748B] mb-1">Property Brief</p>
                <p className="text-xs text-[#64748B] dark:text-slate-300">{col.property.description}</p>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Collaboration Participants
            </h2>

            {[
              { label: "Listing Mediator", p: col.participants.owner },
              { label: "Requesting Mediator", p: col.participants.requester },
            ].map(({ label, p }) => (
              <div key={p.userId} className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] space-y-1 text-xs">
                <p className="text-[10px] uppercase tracking-wider text-[#D4A72C] font-semibold">{label}</p>
                <p className="font-bold text-sm text-[#111827] dark:text-white">{p.name}</p>
                <p className="text-[#64748B]">{p.company}</p>
                {p.email || p.phone ? (
                  <div className="pt-1 space-y-0.5">
                    {p.email && <p className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#D4A72C]" /> {p.email}</p>}
                    {p.phone && <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#0F9D8A]" /> {p.phone}</p>}
                  </div>
                ) : (
                  <p className="flex items-center gap-1 text-[11px] text-[#64748B] pt-1">
                    <Lock className="w-3 h-3 text-[#D4A72C]" />
                    <span>Contact protected until authorized</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Activity Timeline & Messaging */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-elevation-1">
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
              Collaboration Activity & Document Sharing
            </h2>

            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {activities.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#111827] dark:text-white">
                      {a.actor_name} ({a.actor_company})
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      {a.activity_type} · {formatDate(a.created_at)}
                    </span>
                  </div>
                  <p className="text-[#334155] dark:text-slate-300">{a.content}</p>
                  {a.document_id && a.original_filename && (
                    <a
                      href={`/api/vendor/collaborations/${col.id}/documents/${a.document_id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-[11px] font-semibold mt-1"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{a.original_filename}</span>
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>

          {isActive ? (
            <form onSubmit={handlePostActivity} className="pt-4 border-t border-[#E2E8F0] dark:border-white/10 space-y-3">
              <textarea
                rows={2}
                required
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Send a collaboration update, buyer match summary, or site visit coordination note..."
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full sm:w-auto sm:max-w-xs h-10 sm:h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
                >
                  <option value="">Optional: Share one of your vault documents...</option>
                  {myDocuments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.original_filename} ({d.category})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 min-h-[40px] rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post Update</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="p-3 rounded-xl bg-slate-100 dark:bg-white/5 text-xs text-[#64748B] text-center">
              Workspace messaging is active only while collaboration status is ACCEPTED / ACTIVE.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

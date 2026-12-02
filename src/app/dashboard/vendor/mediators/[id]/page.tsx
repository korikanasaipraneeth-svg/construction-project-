"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Check,
  Handshake,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { EmptyState, SkeletonGrid, StatusBadge, ToastBanner, formatCurrency } from "@/components/dashboard/ui";

interface MediatorDetail {
  userId: string;
  mediatorCode: string;
  displayName: string;
  companyName: string;
  vendorType: string;
  vendorCategory: string;
  bio: string | null;
  experienceYears: number;
  specializations: string[];
  verified: boolean;
  identityVerified: boolean;
  reraRegistration: string | null;
  workingLocations: { id: string; state: string; district: string; city: string; area: string; locality: string }[];
  activeListingCount: number;
  connectionStatus: string;
  connectionId: string | null;
  contactPrivacy: string;
  contactInfo: {
    email: string | null;
    phone: string | null;
    businessAddress: string | null;
    unlockedReason: string | null;
  };
  publicListings: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    listing_purpose: string;
    city: string;
    locality: string;
    total_area: number;
    area_unit: string;
    total_price: number;
    status: string;
  }[];
  mutualConnections: {
    userId: string;
    mediatorCode: string;
    displayName: string;
    companyName: string;
  }[];
}

export default function MediatorProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mediator, setMediator] = useState<MediatorDetail | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [collabModalProp, setCollabModalProp] = useState<MediatorDetail["publicListings"][number] | null>(null);
  const [collabForm, setCollabForm] = useState({
    purpose: "Buyer Match",
    buyerRequirement: "",
    buyerBudgetRange: "",
    requiredPropertyType: "",
    preferredLocation: "",
    message: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ mediator?: MediatorDetail; error?: string }>(
        `/api/vendor/mediators/${params.id}`
      );
      if (!res.ok || !res.data.mediator) {
        setError(res.data.error || "Mediator profile not found.");
        return;
      }
      setMediator(res.data.mediator);
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleConnect = async () => {
    if (!mediator) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ error?: string }>("/api/vendor/connections", {
        method: "POST",
        body: JSON.stringify({ recipientId: mediator.userId }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Unable to send connection request." });
        return;
      }
      setBanner({ type: "success", text: "Connection request sent." });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleConnAction = async (action: "ACCEPT" | "REJECT" | "CANCEL" | "REMOVE") => {
    if (!mediator?.connectionId) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ error?: string }>(`/api/vendor/connections/${mediator.connectionId}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Action failed." });
        return;
      }
      setBanner({ type: "success", text: `Connection updated (${action}).` });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitCollab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collabModalProp) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ collaboration?: { id: string; collaboration_code: string }; error?: string }>(
        "/api/vendor/collaborations",
        {
          method: "POST",
          body: JSON.stringify({
            propertyId: collabModalProp.id,
            ...collabForm,
          }),
        }
      );
      if (!res.ok || !res.data.collaboration) {
        setBanner({ type: "error", text: res.data.error || "Failed to submit collaboration request." });
        return;
      }
      setCollabModalProp(null);
      setBanner({
        type: "success",
        text: `Collaboration request ${res.data.collaboration.collaboration_code} sent.`,
      });
      router.push(`/dashboard/vendor/collaborations/${res.data.collaboration.id}`);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Link
          href="/dashboard/vendor/mediators"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0B1F3A] dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Mediator Network</span>
        </Link>
        <SkeletonGrid count={4} />
      </div>
    );
  }
  if (error || !mediator) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Profile Unavailable"
        description={error || "Mediator profile could not be loaded."}
        action={
          <Link href="/dashboard/vendor/mediators" className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold">
            Back to Discovery
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/vendor/mediators"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0B1F3A] dark:hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Mediator Network</span>
      </Link>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Header Card */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 flex flex-wrap items-start justify-between gap-4 shadow-elevation-1">
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono text-[#64748B]">{mediator.mediatorCode}</span>
            <StatusBadge status={mediator.verified ? "APPROVED" : "PENDING"} />
            <StatusBadge status={mediator.connectionStatus} />
            {mediator.reraRegistration && (
              <span className="text-xs font-mono text-[#0F9D8A]">RERA: {mediator.reraRegistration}</span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            {mediator.displayName}
          </h1>
          <p className="text-sm font-medium text-[#D4A72C]">
            {mediator.companyName} · {mediator.vendorType}
          </p>
          {mediator.bio && <p className="text-sm text-[#64748B] dark:text-slate-300 max-w-2xl">{mediator.bio}</p>}
        </div>

        <div className="flex items-center gap-2">
          {(mediator.connectionStatus === "CONNECT" || mediator.connectionStatus === "REQUEST_REJECTED") && (
            <button
              type="button"
              disabled={busy}
              onClick={handleConnect}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
            >
              <UserPlus className="w-4 h-4" />
              <span>Connect</span>
            </button>
          )}
          {mediator.connectionStatus === "REQUEST_SENT" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleConnAction("CANCEL")}
              className="px-4 py-2.5 rounded-xl border border-amber-400 text-amber-700 dark:text-amber-300 text-xs font-semibold"
            >
              Cancel Pending Request
            </button>
          )}
          {mediator.connectionStatus === "ACCEPT_REJECT" && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleConnAction("ACCEPT")}
                className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                <Check className="w-4 h-4" />
                <span>Accept</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleConnAction("REJECT")}
                className="px-4 py-2.5 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold"
              >
                Reject
              </button>
            </>
          )}
          {mediator.connectionStatus === "CONNECTED" && (
            <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <UserCheck className="w-4 h-4" />
              <span>Connected Mediator</span>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Contact & Privacy Card */}
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#64748B]">
            Authorized Contact Details
          </h2>

          {mediator.contactInfo.email || mediator.contactInfo.phone ? (
            <div className="space-y-2.5 text-sm">
              {mediator.contactInfo.email && (
                <p className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#D4A72C]" />
                  <span>{mediator.contactInfo.email}</span>
                </p>
              )}
              {mediator.contactInfo.phone && (
                <p className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#0F9D8A]" />
                  <span>{mediator.contactInfo.phone}</span>
                </p>
              )}
              {mediator.contactInfo.businessAddress && (
                <p className="text-xs text-[#64748B]">{mediator.contactInfo.businessAddress}</p>
              )}
              <p className="text-[11px] text-emerald-600 dark:text-emerald-300">
                Unlocked: {mediator.contactInfo.unlockedReason}
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 text-xs text-[#64748B] space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-[#111827] dark:text-white">
                <Lock className="w-4 h-4 text-[#D4A72C]" />
                <span>Private Contact Protected</span>
              </div>
              <p>
                {mediator.contactPrivacy === "HIDDEN"
                  ? "This mediator keeps direct contact details private."
                  : mediator.contactPrivacy === "COLLABORATION_ONLY"
                  ? "Contact details unlock only after an active property collaboration is accepted."
                  : "Connect with this mediator to unlock authorized business contact details."}
              </p>
            </div>
          )}

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Working Locations ({mediator.workingLocations.length})
            </h3>
            {mediator.workingLocations.map((l) => (
              <p key={l.id} className="text-xs flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0F9D8A] shrink-0" />
                <span>{l.area}, {l.locality} · {l.city}, {l.state}</span>
              </p>
            ))}
          </div>

          {mediator.mutualConnections.length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Mutual Connections ({mediator.mutualConnections.length})
              </h3>
              {mediator.mutualConnections.map((mc) => (
                <Link
                  key={mc.userId}
                  href={`/dashboard/vendor/mediators/${mc.userId}`}
                  className="block text-xs text-[#0B1F3A] dark:text-[#D4A72C] hover:underline"
                >
                  {mc.displayName} · {mc.companyName}
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Public Property Listings */}
        <div id="listings" className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
              Published Property Listings ({mediator.publicListings.length})
            </h2>
            {mediator.connectionStatus !== "CONNECTED" && (
              <span className="text-xs text-[#64748B]">
                Connect first to request property collaboration
              </span>
            )}
          </div>

          {mediator.publicListings.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No Public Listings"
              description="This mediator currently has no published properties available for collaboration."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mediator.publicListings.map((p) => (
                <div
                  key={p.id}
                  className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-4 space-y-2.5 shadow-elevation-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-[#64748B]">{p.property_code}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <h3 className="text-sm font-bold text-[#111827] dark:text-white line-clamp-1">{p.title}</h3>
                  <p className="text-xs text-[#64748B]">
                    {p.category} · {p.locality}, {p.city} · {p.total_area} {p.area_unit}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-white/10">
                    <span className="text-sm font-bold text-[#D4A72C]">{formatCurrency(p.total_price)}</span>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/dashboard/vendor/properties/${p.id}`}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-white/10"
                      >
                        View Details
                      </Link>
                      {mediator.connectionStatus === "CONNECTED" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCollabModalProp(p);
                            setCollabForm({
                              purpose: "Buyer Match",
                              buyerRequirement: "",
                              buyerBudgetRange: "",
                              requiredPropertyType: p.category,
                              preferredLocation: `${p.locality}, ${p.city}`,
                              message: "",
                            });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
                        >
                          <Handshake className="w-3.5 h-3.5" />
                          <span>Request Collaboration</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#64748B]">Connection required</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Property Collaboration Request Modal */}
      {collabModalProp && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitCollab}
            className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Request Collaboration · {collabModalProp.property_code}</h3>
              <button type="button" onClick={() => setCollabModalProp(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-300">
              Property: <strong>{collabModalProp.title}</strong> ({collabModalProp.city}). Do not include private buyer phone/email details in initial requirements.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Purpose</label>
                <input
                  type="text"
                  required
                  value={collabForm.purpose}
                  onChange={(e) => setCollabForm({ ...collabForm, purpose: e.target.value })}
                  className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Buyer Budget Range</label>
                <input
                  type="text"
                  value={collabForm.buyerBudgetRange}
                  onChange={(e) => setCollabForm({ ...collabForm, buyerBudgetRange: e.target.value })}
                  placeholder="e.g., ₹2 Cr – ₹3 Cr"
                  className="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Buyer Requirement Summary *</label>
              <textarea
                rows={3}
                required
                minLength={10}
                value={collabForm.buyerRequirement}
                onChange={(e) => setCollabForm({ ...collabForm, buyerRequirement: e.target.value })}
                placeholder="Describe buyer timeline, unit specs, financing readiness..."
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Note to Listing Mediator</label>
              <textarea
                rows={2}
                value={collabForm.message}
                onChange={(e) => setCollabForm({ ...collabForm, message: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCollabModalProp(null)} className="px-4 py-2 rounded-xl border text-xs">
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold disabled:opacity-50"
              >
                Submit Collaboration Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

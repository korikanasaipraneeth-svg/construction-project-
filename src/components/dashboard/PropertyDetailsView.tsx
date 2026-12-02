"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Edit3,
  FileText,
  Heart,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Briefcase,
  Layers,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import {
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatCurrency,
} from "@/components/dashboard/ui";
import PropertyVideoPlayer from "@/components/dashboard/PropertyVideoPlayer";

interface MediaItem {
  id: string;
  media_type: "IMAGE" | "VIDEO" | "FLOOR_PLAN" | "BROCHURE";
  url: string;
  caption: string | null;
  is_primary: boolean;
}

interface PropertyDetail {
  id: string;
  property_code: string;
  title: string;
  category: string;
  listing_purpose: string;
  property_type: string;
  country: string;
  state: string;
  district: string | null;
  city: string;
  locality: string;
  pincode: string | null;
  full_address: string;
  latitude: number | null;
  longitude: number | null;
  total_area: number;
  area_unit: string;
  plot_dimensions: string | null;
  facing: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  floors: string | null;
  construction_status: string | null;
  total_price: number;
  price_per_sqft: number | null;
  negotiable: boolean;
  maintenance_charges: number | null;
  amenities: string[];
  description: string;
  highlights: string[];
  nearby_facilities: string[];
  status: string;
  vendor_name: string;
  vendor_company: string;
  vendor_type: string;
  vendor_rera: string | null;
  vendor_phone: string | null;
  vendor_verified: boolean;
  property_verified: boolean;
  in_wishlist: boolean;
  is_owner?: boolean;
  media: MediaItem[];
  booked_slots: { scheduled_date: string; time_slot: string }[];
}

const TIME_SLOTS = [
  "09:30 AM - 10:30 AM",
  "11:00 AM - 12:00 PM",
  "02:00 PM - 03:00 PM",
  "04:00 PM - 05:00 PM",
];

export default function PropertyDetailsView({
  viewerRole = "customer",
}: {
  viewerRole?: "customer" | "vendor";
}) {
  const params = useParams();
  const router = useRouter();
  const propertyId = String(params.id || "");
  const backHref =
    viewerRole === "vendor" ? "/dashboard/vendor/properties" : "/dashboard/user/explore";
  const backLabel =
    viewerRole === "vendor" ? "Back to My Properties" : "Back to Explore Properties";

  const [loading, setLoading] = useState(true);
  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Customer Action Modals / Drawers
  const [activeAction, setActiveAction] = useState<"enquiry" | "visit" | "booking" | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [enquiryForm, setEnquiryForm] = useState({ subject: "", message: "" });
  const [visitForm, setVisitForm] = useState({
    scheduledDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    timeSlot: TIME_SLOTS[0],
    visitMessage: "",
  });
  const [bookingForm, setBookingForm] = useState({ tokenAmount: "", buyerNotes: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ property: PropertyDetail; error?: string }>(
        `/api/properties/${propertyId}`
      );
      if (res.ok && res.data.property) {
        setProperty(res.data.property);
        const imgs = (res.data.property.media || []).filter((m) => m.media_type === "IMAGE");
        if (imgs.length > 0) setActiveImage(imgs[0].url);
        setEnquiryForm((prev) => ({
          ...prev,
          subject: prev.subject || `Enquiry regarding ${res.data.property.title}`,
        }));
      } else {
        setProperty(null);
      }
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    if (propertyId) load();
  }, [propertyId, load]);

  const toggleWishlist = async () => {
    if (!property || viewerRole !== "customer") return;
    if (property.in_wishlist) {
      const res = await apiFetch(`/api/user/wishlist/${property.id}`, { method: "DELETE" });
      if (res.ok) {
        setProperty({ ...property, in_wishlist: false });
        setBanner({ type: "success", text: "Removed from your wishlist." });
      }
    } else {
      const res = await apiFetch("/api/user/wishlist", {
        method: "POST",
        body: JSON.stringify({ propertyId: property.id }),
      });
      if (res.ok) {
        setProperty({ ...property, in_wishlist: true });
        setBanner({ type: "success", text: "Added to your wishlist." });
      }
    }
  };

  const handleSubmitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ enquiry?: { enquiry_code: string }; error?: string }>(
        "/api/user/enquiries",
        {
          method: "POST",
          body: JSON.stringify({
            propertyId: property.id,
            subject: enquiryForm.subject,
            message: enquiryForm.message,
          }),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to send enquiry." });
        return;
      }
      setActiveAction(null);
      setEnquiryForm({ subject: `Enquiry regarding ${property.title}`, message: "" });
      setBanner({
        type: "success",
        text: `Enquiry ${res.data.enquiry?.enquiry_code} sent to vendor!`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleScheduleVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ appointment?: { appointment_code: string }; error?: string }>(
        "/api/user/appointments",
        {
          method: "POST",
          body: JSON.stringify({
            propertyId: property.id,
            scheduledDate: visitForm.scheduledDate,
            timeSlot: visitForm.timeSlot,
            visitMessage: visitForm.visitMessage,
          }),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to schedule site visit." });
        return;
      }
      setActiveAction(null);
      setBanner({
        type: "success",
        text: `Site visit ${res.data.appointment?.appointment_code} requested!`,
      });
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ booking?: { booking_code: string }; error?: string }>(
        "/api/user/bookings",
        {
          method: "POST",
          body: JSON.stringify({
            propertyId: property.id,
            bookingAmount: Number(property.total_price),
            tokenAmount: bookingForm.tokenAmount ? Number(bookingForm.tokenAmount) : null,
            buyerNotes: bookingForm.buyerNotes,
          }),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Booking request failed." });
        return;
      }
      setActiveAction(null);
      setBanner({
        type: "success",
        text: `Booking request ${res.data.booking?.booking_code} submitted for vendor confirmation!`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748B] hover:text-[#111827] dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{backLabel}</span>
          </Link>
        </div>
        <SkeletonGrid count={4} />
      </div>
    );
  }

  if (!property) {
    return (
      <EmptyState
        icon={Building2}
        title="Property Not Available"
        description="This property may be unpublished, pending approval, or removed."
        action={
          <Link
            href={backHref}
            className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
          >
            {backLabel}
          </Link>
        }
      />
    );
  }

  const images = property.media.filter((m) => m.media_type === "IMAGE");
  const propertyVideo = property.media.find((m) => m.media_type === "VIDEO") || null;
  const floorPlans = property.media.filter((m) => m.media_type === "FLOOR_PLAN");
  const brochures = property.media.filter((m) => m.media_type === "BROCHURE");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748B] hover:text-[#111827] dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Properties</span>
        </button>

        {viewerRole === "customer" ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleWishlist}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                property.in_wishlist
                  ? "bg-rose-600 text-white border-rose-600"
                  : "border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A]"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${property.in_wishlist ? "fill-current" : ""}`} />
              <span>{property.in_wishlist ? "Wishlisted" : "Add to Wishlist"}</span>
            </button>
            <Link
              href="/dashboard/user/explore"
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A]"
            >
              Compare Properties
            </Link>
          </div>
        ) : property.is_owner && property.status !== "SUSPENDED" ? (
          <Link
            href={`/dashboard/vendor/properties/${property.id}/edit`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Listing</span>
          </Link>
        ) : null}
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Main Hero & Gallery + Pricing/Actions Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
            <div className="h-72 sm:h-96 bg-slate-200 dark:bg-navy-950 relative">
              {activeImage ? (
                <img src={activeImage} alt={property.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400">
                  <Building2 className="w-16 h-16" />
                </div>
              )}
              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#0B1F3A]/90 text-white">
                  {property.category} · {property.listing_purpose}
                </span>
                <StatusBadge status={property.status} />
              </div>
            </div>

            {images.length > 1 && (
              <div className="p-3 flex gap-2 overflow-x-auto bg-[#F8FAFC] dark:bg-[#06101E]">
                {images.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImage(img.url)}
                    className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 ${
                      activeImage === img.url ? "border-[#D4A72C]" : "border-transparent opacity-70"
                    }`}
                  >
                    <img src={img.url} alt={img.caption || property.title} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Single Property Walkthrough Video */}
          {propertyVideo && (
            <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-3 shadow-elevation-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Property Walkthrough Video
              </h2>
              <PropertyVideoPlayer
                url={propertyVideo.url}
                caption={propertyVideo.caption}
                title={property.title}
              />
            </div>
          )}

          {/* Overview & Description */}
          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#64748B]">{property.property_code}</p>
                <h1
                  className="mt-1 text-2xl font-bold text-[#111827] dark:text-white"
                  style={{ fontFamily: "Manrope, sans-serif" }}
                >
                  {property.title}
                </h1>
                <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#D4A72C]" />
                  <span>{property.full_address}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {property.vendor_verified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified Vendor
                  </span>
                )}
                {property.property_verified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D4A72C]/15 text-[#916F13] dark:text-[#F5E3A1] text-xs font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" /> Admin Approved
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-[#111827] dark:text-slate-200 leading-relaxed whitespace-pre-line">
              {property.description}
            </p>

            {/* Specifications Grid */}
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#64748B] mb-3">
                Property Specifications
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10">
                  <p className="text-[#64748B]">Total Area</p>
                  <p className="mt-0.5 font-semibold text-sm">{property.total_area} {property.area_unit}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10">
                  <p className="text-[#64748B]">Property Type</p>
                  <p className="mt-0.5 font-semibold text-sm">{property.property_type}</p>
                </div>
                {property.plot_dimensions && (
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10">
                    <p className="text-[#64748B]">Dimensions</p>
                    <p className="mt-0.5 font-semibold text-sm">{property.plot_dimensions}</p>
                  </div>
                )}
                {property.facing && (
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10">
                    <p className="text-[#64748B]">Facing</p>
                    <p className="mt-0.5 font-semibold text-sm">{property.facing}</p>
                  </div>
                )}
                {property.bedrooms !== null && (
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10">
                    <p className="text-[#64748B]">Bedrooms / Baths</p>
                    <p className="mt-0.5 font-semibold text-sm">
                      {property.bedrooms} Bed / {property.bathrooms ?? 0} Bath
                    </p>
                  </div>
                )}
                {property.construction_status && (
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10">
                    <p className="text-[#64748B]">Status</p>
                    <p className="mt-0.5 font-semibold text-sm">{property.construction_status}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Amenities & Highlights */}
            {(property.amenities?.length > 0 || property.highlights?.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                {property.amenities?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                      Amenities
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {property.amenities.map((a) => (
                        <span
                          key={a}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F9D8A]/10 text-[#0B7F6F] dark:text-teal-300 text-xs font-medium"
                        >
                          <CheckCircle2 className="w-3 h-3" /> {a}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {property.highlights?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                      Key Highlights & Nearby
                    </h3>
                    <ul className="space-y-1 text-xs text-[#111827] dark:text-slate-300 list-disc pl-4">
                      {[...property.highlights, ...(property.nearby_facilities || [])].map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Floor Plans & Brochures */}
            {(floorPlans.length > 0 || brochures.length > 0) && (
              <div className="pt-4 border-t border-[#E2E8F0] dark:border-white/10 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Floor Plans & Brochures
                </h3>
                <div className="flex flex-wrap gap-2">
                  {floorPlans.map((fp) => (
                    <a
                      key={fp.id}
                      href={fp.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-medium hover:bg-slate-50 dark:hover:bg-white/10"
                    >
                      <Layers className="w-4 h-4 text-[#0F9D8A]" />
                      <span>{fp.caption || "Floor Plan"}</span>
                    </a>
                  ))}
                  {brochures.map((b) => (
                    <a
                      key={b.id}
                      href={b.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-medium hover:bg-slate-50 dark:hover:bg-white/10"
                    >
                      <FileText className="w-4 h-4 text-[#0B1F3A] dark:text-[#D4A72C]" />
                      <span>{b.caption || "Download Brochure"}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Action Sidebar */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-5 shadow-elevation-1">
            <div>
              <p className="text-xs font-medium text-[#64748B]">Total Listing Price</p>
              <p
                className="text-3xl font-bold text-[#0B1F3A] dark:text-[#D4A72C] mt-1"
                style={{ fontFamily: "Manrope, sans-serif" }}
              >
                {formatCurrency(property.total_price)}
              </p>
              <div className="mt-1 flex flex-wrap gap-2 text-xs text-[#64748B]">
                {property.price_per_sqft && (
                  <span>₹{Number(property.price_per_sqft).toLocaleString("en-IN")} / {property.area_unit}</span>
                )}
                {property.negotiable && (
                  <span className="text-[#0F9D8A] font-semibold">· Negotiable</span>
                )}
              </div>
              {property.maintenance_charges && (
                <p className="text-xs text-[#64748B] mt-1">
                  Maintenance: {formatCurrency(property.maintenance_charges)} / month
                </p>
              )}
            </div>

            {viewerRole === "customer" && (
              <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setActiveAction("enquiry");
                    window.setTimeout(() => document.getElementById("property-action-drawer")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90"
                >
                  <MessageSquare className="w-4 h-4 shrink-0" />
                  <span>Submit Enquiry / Contact Vendor</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveAction("visit");
                    window.setTimeout(() => document.getElementById("property-action-drawer")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0F9D8A] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Schedule Site Visit</span>
                </button>

                {property.status === "PUBLISHED" && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAction("booking");
                      window.setTimeout(() => document.getElementById("property-action-drawer")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
                    }}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border border-[#0B1F3A] dark:border-[#D4A72C] text-[#0B1F3A] dark:text-[#D4A72C] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#0B1F3A]/5"
                  >
                    <Briefcase className="w-4 h-4 shrink-0" />
                    <span>Request Booking</span>
                  </button>
                )}
              </div>
            )}

            {/* Vendor Card */}
            <div className="pt-4 border-t border-[#E2E8F0] dark:border-white/10 space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-[#64748B]">Property Owner / Vendor</p>
              <p className="text-sm font-semibold text-[#111827] dark:text-white">{property.vendor_company}</p>
              <p className="text-[#64748B] dark:text-slate-300">
                Signatory: {property.vendor_name} ({property.vendor_type})
              </p>
              {property.vendor_rera && (
                <p className="font-mono text-[#0F9D8A]">RERA: {property.vendor_rera}</p>
              )}
              {property.vendor_phone && (
                <p className="text-[#111827] dark:text-white font-medium">Contact: {property.vendor_phone}</p>
              )}
            </div>

            {/* Map Coordinates Info */}
            <div className="pt-4 border-t border-[#E2E8F0] dark:border-white/10 text-xs space-y-1">
              <p className="font-bold uppercase tracking-wider text-[#64748B]">Location Details</p>
              <p>{property.locality}, {property.city}, {property.state} {property.pincode || ""}</p>
              {property.latitude && property.longitude && (
                <p className="font-mono text-[#64748B]">
                  GPS: {property.latitude.toFixed(5)}, {property.longitude.toFixed(5)}
                </p>
              )}
            </div>
          </div>

          {/* Inline Action Form Drawer (Customer only) */}
          {viewerRole === "customer" && (
            <div id="property-action-drawer">
              {activeAction === "enquiry" && (
                <form
                  onSubmit={handleSubmitEnquiry}
                  className="bg-white dark:bg-[#0B1F3A] border border-[#D4A72C] rounded-2xl p-5 space-y-3 shadow-lg"
                >
                  <h3 className="text-sm font-bold text-[#111827] dark:text-white">Contact Vendor</h3>
                  <input
                    type="text"
                    required
                    value={enquiryForm.subject}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, subject: e.target.value })}
                    placeholder="Subject"
                    className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                  />
                  <textarea
                    rows={4}
                    required
                    value={enquiryForm.message}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, message: e.target.value })}
                    placeholder="Ask about pricing, payment schedule, legal documents, or availability..."
                    className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                  />
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setActiveAction(null)} className="px-3 py-1.5 text-xs">
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
                    >
                      {submitting ? "Sending..." : "Send Enquiry"}
                    </button>
                  </div>
                </form>
              )}

              {activeAction === "visit" && (
                <form
                  onSubmit={handleScheduleVisit}
                  className="bg-white dark:bg-[#0B1F3A] border border-[#0F9D8A] rounded-2xl p-5 space-y-3 shadow-lg"
                >
                  <h3 className="text-sm font-bold text-[#111827] dark:text-white">Schedule Site Visit</h3>
                  <div>
                    <label className="block text-xs text-[#64748B] mb-1">Preferred Date</label>
                    <input
                      type="date"
                      required
                      min={new Date().toISOString().slice(0, 10)}
                      value={visitForm.scheduledDate}
                      onChange={(e) => setVisitForm({ ...visitForm, scheduledDate: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#64748B] mb-1">Time Slot</label>
                    <select
                      value={visitForm.timeSlot}
                      onChange={(e) => setVisitForm({ ...visitForm, timeSlot: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                    >
                      {TIME_SLOTS.map((slot) => {
                        const isTaken = property.booked_slots?.some(
                          (b) => b.scheduled_date === visitForm.scheduledDate && b.time_slot === slot
                        );
                        return (
                          <option key={slot} value={slot} disabled={isTaken}>
                            {slot} {isTaken ? "(Booked)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    value={visitForm.visitMessage}
                    onChange={(e) => setVisitForm({ ...visitForm, visitMessage: e.target.value })}
                    placeholder="Any specific visit preferences..."
                    className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                  />
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setActiveAction(null)} className="px-3 py-1.5 text-xs">
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-4 py-2 rounded-xl bg-[#0F9D8A] text-white text-xs font-semibold"
                    >
                      {submitting ? "Requesting..." : "Request Visit"}
                    </button>
                  </div>
                </form>
              )}

              {activeAction === "booking" && (
                <form
                  onSubmit={handleRequestBooking}
                  className="bg-white dark:bg-[#0B1F3A] border border-[#D4A72C] rounded-2xl p-5 space-y-3 shadow-lg"
                >
                  <h3 className="text-sm font-bold text-[#111827] dark:text-white">Request Property Booking</h3>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-300">
                    Submitting a booking request initiates formal review with the property owner. It does not finalize legal transfer or mark the property sold until confirmed and documented.
                  </p>
                  <div>
                    <label className="block text-xs text-[#64748B] mb-1">Proposed Token / Reservation Amount (₹, optional)</label>
                    <input
                      type="number"
                      min={0}
                      value={bookingForm.tokenAmount}
                      onChange={(e) => setBookingForm({ ...bookingForm, tokenAmount: e.target.value })}
                      placeholder="e.g. 500000"
                      className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={bookingForm.buyerNotes}
                    onChange={(e) => setBookingForm({ ...bookingForm, buyerNotes: e.target.value })}
                    placeholder="Financing plan, preferred timeline, or legal notes..."
                    className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                  />
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setActiveAction(null)} className="px-3 py-1.5 text-xs">
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
                    >
                      {submitting ? "Submitting..." : "Submit Booking Request"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

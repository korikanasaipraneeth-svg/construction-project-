"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Save,
  Send,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { apiFetch, getCsrfTokenFromCookie } from "@/lib/client-api";
import { ToastBanner, formatCurrency } from "./ui";

const STEPS = [
  "Basic Info",
  "Location",
  "Specifications",
  "Pricing",
  "Amenities",
  "Description",
  "Media",
  "Documents",
  "Preview & Submit",
];

const CATEGORIES = [
  "Residential Lands",
  "Open Plots",
  "Apartments",
  "Flats",
  "Villas",
  "Residential Ventures",
  "Commercial Properties",
  "Agricultural Lands",
];

const DEFAULT_AMENITIES = [
  "24/7 Water Supply",
  "3-Phase Electricity",
  "Covered Parking",
  "Blacktop Road Access",
  "24/7 Gated Security",
  "Clubhouse & Pool",
  "Rainwater Harvesting",
  "Landscaped Parks",
  "Power Backup",
  "Underground Cabling",
];

export interface PropertyWizardInitialData {
  id?: string;
  title?: string;
  category?: string;
  listing_purpose?: string;
  property_type?: string;
  country?: string;
  state?: string;
  district?: string;
  city?: string;
  locality?: string;
  pincode?: string;
  full_address?: string;
  latitude?: number | null;
  longitude?: number | null;
  total_area?: number;
  area_unit?: string;
  plot_dimensions?: string;
  facing?: string;
  bedrooms?: number | null;
  bathrooms?: number | null;
  floors?: string;
  construction_status?: string;
  total_price?: number;
  price_per_sqft?: number | null;
  negotiable?: boolean;
  maintenance_charges?: number | null;
  amenities?: string[];
  description?: string;
  highlights?: string[];
  nearby_facilities?: string[];
}

export default function PropertyWizard({
  mode = "create",
  initialData,
  initialMedia = [],
}: {
  mode?: "create" | "edit";
  initialData?: PropertyWizardInitialData;
  initialMedia?: {
    mediaType: "IMAGE" | "VIDEO" | "FLOOR_PLAN" | "BROCHURE";
    url?: string;
    previewUrl?: string;
    documentId?: string;
    caption?: string;
    isPrimary?: boolean;
  }[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState<number | null>(null);
  const [videoUploadError, setVideoUploadError] = useState<string | null>(null);
  const [lastFailedVideoFile, setLastFailedVideoFile] = useState<File | null>(null);
  const [unsavedVideoDocIds, setUnsavedVideoDocIds] = useState<Set<string>>(() => new Set());
  const videoXhrRef = useRef<XMLHttpRequest | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [form, setForm] = useState({
    title: initialData?.title || "",
    category: initialData?.category || "Apartments",
    listingPurpose: initialData?.listing_purpose || "SALE",
    propertyType: initialData?.property_type || "Luxury Residence",
    country: initialData?.country || "India",
    state: initialData?.state || "Telangana",
    district: initialData?.district || "Hyderabad",
    city: initialData?.city || "Hyderabad",
    locality: initialData?.locality || "",
    pincode: initialData?.pincode || "",
    fullAddress: initialData?.full_address || "",
    latitude: initialData?.latitude != null ? String(initialData.latitude) : "",
    longitude: initialData?.longitude != null ? String(initialData.longitude) : "",
    totalArea: initialData?.total_area ? String(initialData.total_area) : "",
    areaUnit: initialData?.area_unit || "Sq.Ft",
    plotDimensions: initialData?.plot_dimensions || "",
    facing: initialData?.facing || "East",
    bedrooms: initialData?.bedrooms != null ? String(initialData.bedrooms) : "",
    bathrooms: initialData?.bathrooms != null ? String(initialData.bathrooms) : "",
    floors: initialData?.floors || "",
    constructionStatus: initialData?.construction_status || "Ready to Move",
    totalPrice: initialData?.total_price ? String(initialData.total_price) : "",
    pricePerSqft: initialData?.price_per_sqft != null ? String(initialData.price_per_sqft) : "",
    negotiable: Boolean(initialData?.negotiable),
    maintenanceCharges:
      initialData?.maintenance_charges != null ? String(initialData.maintenance_charges) : "",
    amenities: initialData?.amenities || ["24/7 Water Supply", "3-Phase Electricity"],
    customAmenity: "",
    description: initialData?.description || "",
    highlightsText: (initialData?.highlights || []).join("\n"),
    nearbyText: (initialData?.nearby_facilities || []).join("\n"),
  });

  const [media, setMedia] = useState<
    {
      mediaType: "IMAGE" | "VIDEO" | "FLOOR_PLAN" | "BROCHURE";
      url?: string;
      previewUrl?: string;
      documentId?: string;
      caption?: string;
      isPrimary?: boolean;
      label?: string;
    }[]
  >(initialMedia);
  const [mediaUrlInput, setMediaUrlInput] = useState({
    mediaType: "IMAGE" as "IMAGE" | "VIDEO" | "FLOOR_PLAN" | "BROCHURE",
    url: "",
    caption: "",
  });

  const [documents, setDocuments] = useState<
    {
      documentId: string;
      docType: "OWNERSHIP" | "LEGAL" | "APPROVAL_CERTIFICATE" | "SUPPORTING";
      title: string;
      filename?: string;
    }[]
  >([]);
  const [docMeta, setDocMeta] = useState({
    docType: "OWNERSHIP" as "OWNERSHIP" | "LEGAL" | "APPROVAL_CERTIFICATE" | "SUPPORTING",
    title: "",
  });

  const toggleAmenity = (item: string) => {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(item)
        ? prev.amenities.filter((a) => a !== item)
        : [...prev.amenities, item],
    }));
  };

  const handleUploadMediaFile = async (
    file: File,
    mediaType: "IMAGE" | "FLOOR_PLAN" | "BROCHURE"
  ) => {
    setUploadingMedia(true);
    setBanner(null);
    try {
      const fd = new FormData();
      fd.append("category", "property_media");
      fd.append("file", file);
      const res = await apiFetch<{ document?: { id: string; original_filename: string }; error?: string }>(
        "/api/documents",
        { method: "POST", body: fd }
      );
      if (!res.ok || !res.data.document) {
        setBanner({ type: "error", text: res.data.error || "Media upload failed." });
        return;
      }
      setMedia((prev) => [
        ...prev,
        {
          mediaType,
          documentId: res.data.document!.id,
          caption: res.data.document!.original_filename,
          label: res.data.document!.original_filename,
          isPrimary: prev.filter((m) => m.mediaType === "IMAGE").length === 0 && mediaType === "IMAGE",
        },
      ]);
      setBanner({ type: "success", text: `Uploaded ${res.data.document.original_filename}` });
    } finally {
      setUploadingMedia(false);
    }
  };

  const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
  const existingVideo = media.find((m) => m.mediaType === "VIDEO") || null;

  const handleCancelVideoUpload = () => {
    videoXhrRef.current?.abort();
    videoXhrRef.current = null;
    setVideoUploadProgress(null);
    setVideoUploadError("Video upload cancelled.");
  };

  const handleRemoveVideo = async () => {
    if (!existingVideo) return;
    if (existingVideo.previewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(existingVideo.previewUrl);
    }
    const docIdToDelete =
      existingVideo.documentId && unsavedVideoDocIds.has(existingVideo.documentId)
        ? existingVideo.documentId
        : null;

    setMedia((prev) => prev.filter((m) => m.mediaType !== "VIDEO"));
    setVideoUploadError(null);
    setLastFailedVideoFile(null);

    if (docIdToDelete) {
      await apiFetch(`/api/documents/${docIdToDelete}`, { method: "DELETE" }).catch(() => {});
      setUnsavedVideoDocIds((prev) => {
        const next = new Set(prev);
        next.delete(docIdToDelete);
        return next;
      });
    }
    setBanner({ type: "success", text: "Property video removed." });
  };

  const handleUploadVideoFile = (file: File) => {
    if (videoUploadProgress !== null) return; // Prevent duplicate concurrent upload
    setBanner(null);
    setVideoUploadError(null);

    if (file.size <= 0) {
      setVideoUploadError("Selected video file is empty.");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setVideoUploadError("Video exceeds maximum allowed size of 50 MB.");
      return;
    }
    const lowerName = file.name.toLowerCase();
    const validType =
      file.type === "video/mp4" ||
      file.type === "video/webm" ||
      lowerName.endsWith(".mp4") ||
      lowerName.endsWith(".webm");
    if (!validType) {
      setVideoUploadError("Unsupported video format. Please select an MP4 or WebM video.");
      return;
    }

    setLastFailedVideoFile(file);
    setVideoUploadProgress(0);

    const fd = new FormData();
    fd.append("category", "property_media");
    fd.append("mediaKind", "VIDEO");
    fd.append("file", file);

    const xhr = new XMLHttpRequest();
    videoXhrRef.current = xhr;
    xhr.open("POST", "/api/documents", true);
    xhr.withCredentials = true;
    const csrf = getCsrfTokenFromCookie();
    if (csrf) {
      xhr.setRequestHeader("X-CSRF-Token", csrf);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        setVideoUploadProgress(Math.min(Math.round((evt.loaded / evt.total) * 100), 99));
      }
    };

    xhr.onload = async () => {
      videoXhrRef.current = null;
      setVideoUploadProgress(null);

      let parsed: { document?: { id: string; original_filename: string }; error?: string } = {};
      try {
        parsed = JSON.parse(xhr.responseText || "{}");
      } catch {
        parsed = {};
      }

      if (xhr.status < 200 || xhr.status >= 300 || !parsed.document) {
        setVideoUploadError(parsed.error || `Video upload failed (${xhr.status || "error"}).`);
        return;
      }

      const newDoc = parsed.document;
      const blobPreview = URL.createObjectURL(file);

      // Clean up any previous unsaved uploaded video before replacing
      const prevUnsavedId =
        existingVideo?.documentId && unsavedVideoDocIds.has(existingVideo.documentId)
          ? existingVideo.documentId
          : null;
      if (existingVideo?.previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(existingVideo.previewUrl);
      }

      setUnsavedVideoDocIds((prev) => {
        const next = new Set(prev);
        if (prevUnsavedId) next.delete(prevUnsavedId);
        next.add(newDoc.id);
        return next;
      });

      setMedia((prev) => [
        ...prev.filter((m) => m.mediaType !== "VIDEO"),
        {
          mediaType: "VIDEO",
          documentId: newDoc.id,
          previewUrl: blobPreview,
          caption: newDoc.original_filename,
          label: newDoc.original_filename,
          isPrimary: false,
        },
      ]);

      if (prevUnsavedId) {
        void apiFetch(`/api/documents/${prevUnsavedId}`, { method: "DELETE" }).catch(() => {});
      }

      setLastFailedVideoFile(null);
      setBanner({ type: "success", text: `Uploaded video ${newDoc.original_filename}` });
    };

    xhr.onerror = () => {
      videoXhrRef.current = null;
      setVideoUploadProgress(null);
      setVideoUploadError("Network error while uploading video. Please try again.");
    };

    xhr.onabort = () => {
      videoXhrRef.current = null;
      setVideoUploadProgress(null);
    };

    xhr.send(fd);
  };

  const handleUploadPropertyDoc = async (file: File) => {
    setUploadingDoc(true);
    setBanner(null);
    try {
      const catMap = {
        OWNERSHIP: "property_ownership",
        LEGAL: "property_legal",
        APPROVAL_CERTIFICATE: "property_approval",
        SUPPORTING: "property_supporting",
      };
      const fd = new FormData();
      fd.append("category", catMap[docMeta.docType]);
      fd.append("file", file);
      const res = await apiFetch<{ document?: { id: string; original_filename: string }; error?: string }>(
        "/api/documents",
        { method: "POST", body: fd }
      );
      if (!res.ok || !res.data.document) {
        setBanner({ type: "error", text: res.data.error || "Document upload failed." });
        return;
      }
      setDocuments((prev) => [
        ...prev,
        {
          documentId: res.data.document!.id,
          docType: docMeta.docType,
          title: docMeta.title.trim() || res.data.document!.original_filename,
          filename: res.data.document!.original_filename,
        },
      ]);
      setDocMeta((prev) => ({ ...prev, title: "" }));
      setBanner({ type: "success", text: `Attached document ${res.data.document.original_filename}` });
    } finally {
      setUploadingDoc(false);
    }
  };

  const validateCurrentStep = (): string | null => {
    if (step === 0 && form.title.trim().length < 4) return "Property title must be at least 4 characters.";
    if (step === 1 && (!form.state.trim() || !form.city.trim() || !form.locality.trim() || form.fullAddress.trim().length < 5)) {
      return "State, city, locality, and full address are required.";
    }
    if (step === 2 && (!form.totalArea || Number(form.totalArea) <= 0)) {
      return "Total area must be greater than zero.";
    }
    if (step === 3 && (form.totalPrice === "" || Number(form.totalPrice) < 0)) {
      return "Please enter a valid total price.";
    }
    if (step === 5 && form.description.trim().length < 20) {
      return "Property description must be at least 20 characters.";
    }
    return null;
  };

  const handleSubmit = async (submitForApproval: boolean) => {
    const errMsg = validateCurrentStep();
    if (errMsg) {
      setBanner({ type: "error", text: errMsg });
      return;
    }

    setSubmitting(true);
    setBanner(null);
    try {
      const payload = {
        title: form.title,
        category: form.category,
        listingPurpose: form.listingPurpose,
        propertyType: form.propertyType,
        country: form.country,
        state: form.state,
        district: form.district,
        city: form.city,
        locality: form.locality,
        pincode: form.pincode,
        fullAddress: form.fullAddress,
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
        totalArea: Number(form.totalArea),
        areaUnit: form.areaUnit,
        plotDimensions: form.plotDimensions,
        facing: form.facing,
        bedrooms: form.bedrooms !== "" ? Number(form.bedrooms) : null,
        bathrooms: form.bathrooms !== "" ? Number(form.bathrooms) : null,
        floors: form.floors,
        constructionStatus: form.constructionStatus,
        totalPrice: Number(form.totalPrice),
        pricePerSqft: form.pricePerSqft !== "" ? Number(form.pricePerSqft) : null,
        negotiable: form.negotiable,
        maintenanceCharges: form.maintenanceCharges !== "" ? Number(form.maintenanceCharges) : null,
        amenities: form.amenities,
        description: form.description,
        highlights: form.highlightsText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        nearbyFacilities: form.nearbyText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        media: media.map((m) => ({
          mediaType: m.mediaType,
          url: m.url || null,
          documentId: m.documentId || null,
          caption: m.caption || null,
          isPrimary: Boolean(m.isPrimary),
        })),
        documents: documents.map((d) => ({
          documentId: d.documentId,
          docType: d.docType,
          title: d.title,
        })),
        submitForApproval,
      };

      const endpoint =
        mode === "edit" && initialData?.id
          ? `/api/vendor/properties/${initialData.id}`
          : "/api/vendor/properties";
      const method = mode === "edit" && initialData?.id ? "PATCH" : "POST";

      const res = await apiFetch<{ error?: string }>(endpoint, {
        method,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Failed to save property." });
        return;
      }

      setBanner({
        type: "success",
        text: submitForApproval
          ? "Property submitted for Admin approval!"
          : "Property saved as draft.",
      });
      router.push("/dashboard/vendor/properties");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          {mode === "edit" ? "Edit Property Listing" : "Add New Property Listing"}
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Complete all 9 steps to submit your property. New properties remain unpublished until explicitly approved by Platform Admin.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Stepper */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-3 sm:p-4 space-y-2">
        <div className="flex sm:hidden items-center justify-between text-xs px-1">
          <span className="font-mono uppercase text-[11px] text-[#D4A72C] font-semibold">
            Step {step + 1} of {STEPS.length}
          </span>
          <span className="font-semibold text-[#111827] dark:text-white">{STEPS[step]}</span>
        </div>
        <div className="overflow-x-auto no-scrollbar snap-x">
          <div className="flex items-center gap-2 min-w-max">
            {STEPS.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className={`snap-start flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors ${
                  step === idx
                    ? "bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A]"
                    : idx < step
                    ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    : "text-[#64748B] hover:bg-slate-100 dark:hover:bg-white/10"
                }`}
              >
                <span className="w-5 h-5 rounded-full border border-current flex items-center justify-center text-[10px]">
                  {idx < step ? <Check className="w-3 h-3" /> : idx + 1}
                </span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Step Card */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-4 sm:p-6 space-y-5 shadow-elevation-1">
        {step === 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">Property Title *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Emerald Crest 4BHK Sky Villa"
                className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Property Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Listing Purpose *</label>
              <select
                value={form.listingPurpose}
                onChange={(e) => setForm({ ...form, listingPurpose: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              >
                <option value="SALE">For Sale</option>
                <option value="RENT">For Rent</option>
                <option value="LEASE">For Commercial Lease</option>
                <option value="JOINT_VENTURE">Joint Venture</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">Property Type *</label>
              <input
                type="text"
                value={form.propertyType}
                onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
                placeholder="e.g. Gated Community Villa, HMDA Approved Open Plot, Grade-A Office"
                className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Country *</label>
              <input
                type="text"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">State *</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">District</label>
              <input
                type="text"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">City *</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Locality *</label>
              <input
                type="text"
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
                placeholder="e.g. Jubilee Hills"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">PIN Code</label>
              <input
                type="text"
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#64748B] mb-1">Full Address *</label>
              <input
                type="text"
                value={form.fullAddress}
                onChange={(e) => setForm({ ...form, fullAddress: e.target.value })}
                placeholder="Plot / Door No, Street, Landmark, City, State"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Latitude (Optional)</label>
              <input
                type="number"
                step="any"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                placeholder="17.4239"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Longitude (Optional)</label>
              <input
                type="number"
                step="any"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                placeholder="78.4738"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Total Area *</label>
              <input
                type="number"
                min={1}
                step="any"
                value={form.totalArea}
                onChange={(e) => setForm({ ...form, totalArea: e.target.value })}
                placeholder="e.g. 2400"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Area Unit *</label>
              <select
                value={form.areaUnit}
                onChange={(e) => setForm({ ...form, areaUnit: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              >
                <option value="Sq.Ft">Sq.Ft</option>
                <option value="Sq.Yds">Sq.Yds</option>
                <option value="Acres">Acres</option>
                <option value="Hectares">Hectares</option>
                <option value="Sq.Meters">Sq.Meters</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Plot Dimensions</label>
              <input
                type="text"
                value={form.plotDimensions}
                onChange={(e) => setForm({ ...form, plotDimensions: e.target.value })}
                placeholder="e.g. 40 x 60 ft"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Facing</label>
              <select
                value={form.facing}
                onChange={(e) => setForm({ ...form, facing: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              >
                <option value="East">East</option>
                <option value="North">North</option>
                <option value="North-East">North-East</option>
                <option value="West">West</option>
                <option value="South">South</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Bedrooms (if applicable)</label>
              <input
                type="number"
                min={0}
                value={form.bedrooms}
                onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Bathrooms</label>
              <input
                type="number"
                min={0}
                value={form.bathrooms}
                onChange={(e) => setForm({ ...form, bathrooms: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Floors</label>
              <input
                type="text"
                value={form.floors}
                onChange={(e) => setForm({ ...form, floors: e.target.value })}
                placeholder="e.g. G + 2 or Floor 14 of 28"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Construction Status</label>
              <input
                type="text"
                value={form.constructionStatus}
                onChange={(e) => setForm({ ...form, constructionStatus: e.target.value })}
                placeholder="Ready to Move / Under Construction / Developed Layout"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Total Price (₹) *</label>
              <input
                type="number"
                min={0}
                value={form.totalPrice}
                onChange={(e) => setForm({ ...form, totalPrice: e.target.value })}
                placeholder="e.g. 25000000"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Price Per Sq.Ft / Unit (Optional)</label>
              <input
                type="number"
                min={0}
                value={form.pricePerSqft}
                onChange={(e) => setForm({ ...form, pricePerSqft: e.target.value })}
                placeholder="Auto-calculated if Sq.Ft"
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Maintenance Charges (₹/month)</label>
              <input
                type="number"
                min={0}
                value={form.maintenanceCharges}
                onChange={(e) => setForm({ ...form, maintenanceCharges: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <label className="flex items-center gap-3 p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 self-end cursor-pointer">
              <input
                type="checkbox"
                checked={form.negotiable}
                onChange={(e) => setForm({ ...form, negotiable: e.target.checked })}
                className="w-4 h-4"
              />
              <span className="text-sm font-medium">Price is Negotiable</span>
            </label>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {DEFAULT_AMENITIES.map((a) => {
                const active = form.amenities.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAmenity(a)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? "bg-[#0F9D8A] text-white border-[#0F9D8A]"
                        : "border-[#E2E8F0] dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10"
                    }`}
                  >
                    {a}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.customAmenity}
                onChange={(e) => setForm({ ...form, customAmenity: e.target.value })}
                placeholder="Add custom amenity..."
                className="flex-1 h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const val = form.customAmenity.trim();
                  if (val && !form.amenities.includes(val)) {
                    setForm({ ...form, amenities: [...form.amenities, val], customAmenity: "" });
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Complete Property Description *</label>
              <textarea
                rows={5}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe architectural highlights, legal status, layout advantages..."
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Key Highlights (one per line)</label>
                <textarea
                  rows={4}
                  value={form.highlightsText}
                  onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
                  placeholder="RERA Approved&#10;Corner Plot&#10;60ft Main Road Facing"
                  className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Nearby Facilities (one per line)</label>
                <textarea
                  rows={4}
                  value={form.nearbyText}
                  onChange={(e) => setForm({ ...form, nearbyText: e.target.value })}
                  placeholder="International Airport - 20 mins&#10;Metro Station - 5 mins"
                  className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-5">
            {/* Single Property Walkthrough Video (Max 1) */}
            <div className="p-4 sm:p-5 rounded-xl border border-[#D4A72C]/40 bg-[#F8FAFC] dark:bg-[#06101E]/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold flex items-center gap-1.5 text-[#111827] dark:text-white">
                    <Video className="w-4 h-4 text-[#D4A72C]" />
                    <span>Property Walkthrough Video (Optional · Max 1 Video)</span>
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Supported formats: MP4, WebM · Maximum size: 50 MB. One video per property.
                  </p>
                </div>
                {existingVideo && videoUploadProgress === null && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-xs font-medium hover:bg-slate-50 dark:hover:bg-white/10"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#0F9D8A]" />
                      <span>Replace Video</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveVideo}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 text-rose-600 text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}
              </div>

              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,.mp4,.webm"
                disabled={videoUploadProgress !== null}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) handleUploadVideoFile(f);
                }}
                className={existingVideo ? "hidden" : "w-full text-xs file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-[#0B1F3A] file:text-white dark:file:bg-[#D4A72C] dark:file:text-[#0B1F3A] file:font-semibold"}
              />

              {videoUploadProgress !== null && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0B1F3A] dark:text-[#D4A72C]">
                      Uploading video... {videoUploadProgress}%
                    </span>
                    <button
                      type="button"
                      onClick={handleCancelVideoUpload}
                      className="inline-flex items-center gap-1 text-rose-600 hover:underline"
                    >
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#0F9D8A] transition-all duration-200"
                      style={{ width: `${videoUploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {videoUploadError && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
                  <span>{videoUploadError}</span>
                  {lastFailedVideoFile && (
                    <button
                      type="button"
                      onClick={() => handleUploadVideoFile(lastFailedVideoFile)}
                      className="px-2.5 py-1 rounded-md bg-rose-600 text-white font-semibold"
                    >
                      Retry Upload
                    </button>
                  )}
                </div>
              )}

              {existingVideo && (
                <div className="space-y-2 pt-1">
                  {(existingVideo.previewUrl || existingVideo.url) ? (
                    <video
                      key={existingVideo.previewUrl || existingVideo.url}
                      controls
                      playsInline
                      preload="metadata"
                      src={existingVideo.previewUrl || existingVideo.url}
                      className="w-full max-h-64 rounded-xl bg-black border border-[#E2E8F0] dark:border-white/10"
                    />
                  ) : null}
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                    Attached Video: {existingVideo.label || existingVideo.caption || existingVideo.url}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-[#E2E8F0] dark:border-white/15 space-y-2">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#D4A72C]" /> Upload Property Photo / Floor Plan / Brochure
                </p>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf"
                  disabled={uploadingMedia}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const mt = f.type === "application/pdf" ? "BROCHURE" : "IMAGE";
                      handleUploadMediaFile(f, mt);
                    }
                  }}
                  className="w-full text-xs file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-[#0B1F3A] file:text-white"
                />
              </div>

              <div className="p-4 rounded-xl border border-[#E2E8F0] dark:border-white/15 space-y-2">
                <p className="text-xs font-semibold">Or Attach Media / Video URL</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={mediaUrlInput.mediaType}
                    onChange={(e) =>
                      setMediaUrlInput({
                        ...mediaUrlInput,
                        mediaType: e.target.value as "IMAGE" | "VIDEO" | "FLOOR_PLAN" | "BROCHURE",
                      })
                    }
                    className="h-10 sm:h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
                  >
                    <option value="IMAGE">Image</option>
                    <option value="VIDEO" disabled={Boolean(existingVideo)}>
                      Video {existingVideo ? "(1 Max Attached)" : ""}
                    </option>
                    <option value="FLOOR_PLAN">Floor Plan</option>
                    <option value="BROCHURE">Brochure</option>
                  </select>
                  <input
                    type="url"
                    value={mediaUrlInput.url}
                    onChange={(e) => setMediaUrlInput({ ...mediaUrlInput, url: e.target.value })}
                    placeholder="https://..."
                    className="flex-1 min-w-0 h-10 sm:h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!mediaUrlInput.url.trim()) return;
                      if (mediaUrlInput.mediaType === "VIDEO" && existingVideo) {
                        setBanner({
                          type: "error",
                          text: "Only one property video is allowed per property. Remove or replace the existing video first.",
                        });
                        return;
                      }
                      setMedia((prev) => [
                        ...prev,
                        {
                          mediaType: mediaUrlInput.mediaType,
                          url: mediaUrlInput.url.trim(),
                          caption: mediaUrlInput.caption || mediaUrlInput.mediaType,
                          isPrimary: prev.length === 0 && mediaUrlInput.mediaType === "IMAGE",
                        },
                      ]);
                      setMediaUrlInput({ ...mediaUrlInput, url: "", caption: "" });
                    }}
                    className="px-3 rounded-lg bg-[#0F9D8A] text-white text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            {media.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#64748B]">Attached Media ({media.length})</p>
                {media.map((m, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/10 text-xs"
                  >
                    <span className="truncate">
                      <strong>{m.mediaType}</strong>: {m.label || m.caption || m.url}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (m.mediaType === "VIDEO") {
                          void handleRemoveVideo();
                        } else {
                          setMedia((prev) => prev.filter((_, i) => i !== idx));
                        }
                      }}
                      className="text-rose-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <p className="text-xs text-[#64748B]">
              Attach ownership deeds, legal clearances, RERA/layout approval certificates, or supporting documents (PDF, PNG, JPEG).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={docMeta.docType}
                onChange={(e) =>
                  setDocMeta({
                    ...docMeta,
                    docType: e.target.value as "OWNERSHIP" | "LEGAL" | "APPROVAL_CERTIFICATE" | "SUPPORTING",
                  })
                }
                className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
              >
                <option value="OWNERSHIP">Ownership Document</option>
                <option value="LEGAL">Legal Clearance / EC</option>
                <option value="APPROVAL_CERTIFICATE">RERA / HMDA / DTCP Approval</option>
                <option value="SUPPORTING">Supporting Document</option>
              </select>
              <input
                type="text"
                value={docMeta.title}
                onChange={(e) => setDocMeta({ ...docMeta, title: e.target.value })}
                placeholder="Document title (e.g. Sale Deed)"
                className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
              />
              <label className="h-10 px-4 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingDoc ? "Uploading..." : "Upload File"}</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadPropertyDoc(f);
                  }}
                />
              </label>
            </div>
            {documents.map((d, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 rounded-xl border border-[#E2E8F0] dark:border-white/10 text-xs"
              >
                <span className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#D4A72C]" />
                  <strong>{d.docType}</strong>: {d.title}
                </span>
                <button
                  type="button"
                  onClick={() => setDocuments((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-rose-600"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {step === 8 && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 space-y-2 text-sm">
              <div className="flex items-center gap-2 text-emerald-600 font-semibold text-xs">
                <CheckCircle2 className="w-4 h-4" />
                <span>Listing Preview Ready</span>
              </div>
              <h3 className="text-lg font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
                {form.title || "Untitled Property"}
              </h3>
              <p className="text-xs text-[#64748B]">
                {form.category} · {form.listingPurpose} · {form.locality}, {form.city}, {form.state}
              </p>
              <p className="text-base font-bold text-[#D4A72C]">
                {formatCurrency(form.totalPrice)} · {form.totalArea} {form.areaUnit}
              </p>
              <p className="text-xs text-[#64748B] line-clamp-3">{form.description}</p>
              <p className="text-xs text-[#64748B]">
                Amenities: {form.amenities.length} · Media: {media.length} · Documents: {documents.length}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-white/10"
              >
                <Save className="w-4 h-4" />
                <span>Save as Draft</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold hover:opacity-90"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? "Submitting..." : "Submit for Admin Approval"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="pt-4 border-t border-[#E2E8F0] dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(s - 1, 0))}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-semibold disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          {step < STEPS.length - 1 && (
            <button
              type="button"
              onClick={() => {
                const err = validateCurrentStep();
                if (err) {
                  setBanner({ type: "error", text: err });
                  return;
                }
                setBanner(null);
                setStep((s) => Math.min(s + 1, STEPS.length - 1));
              }}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
            >
              <span>Next Step</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiFetch } from "@/lib/client-api";
import PropertyWizard, { PropertyWizardInitialData } from "@/components/dashboard/PropertyWizard";
import { SkeletonGrid } from "@/components/dashboard/ui";

export default function EditVendorPropertyPage() {
  const params = useParams();
  const id = String(params.id || "");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PropertyWizardInitialData | null>(null);
  const [media, setMedia] = useState<
    {
      mediaType: "IMAGE" | "VIDEO" | "FLOOR_PLAN" | "BROCHURE";
      url?: string;
      previewUrl?: string;
      documentId?: string;
      caption?: string;
      isPrimary?: boolean;
    }[]
  >([]);

  useEffect(() => {
    apiFetch<{
      property: PropertyWizardInitialData;
      media: {
        media_type: "IMAGE" | "VIDEO" | "FLOOR_PLAN" | "BROCHURE";
        url: string;
        document_id: string | null;
        caption: string | null;
        is_primary: boolean;
      }[];
    }>(`/api/vendor/properties/${id}`)
      .then((res) => {
        if (res.ok && res.data.property) {
          setData(res.data.property);
          setMedia(
            (res.data.media || []).map((m) => ({
              mediaType: m.media_type,
              url: m.document_id ? undefined : m.url,
              previewUrl: m.url,
              documentId: m.document_id || undefined,
              caption: m.caption || undefined,
              isPrimary: m.is_primary,
            }))
          );
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
            Edit Property Listing
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Update property specifications, media assets, and compliance details.
          </p>
        </div>
        <SkeletonGrid count={4} />
      </div>
    );
  }
  if (!data) return <p className="text-sm text-rose-600">Property not found or access denied.</p>;

  return <PropertyWizard mode="edit" initialData={data} initialMedia={media} />;
}

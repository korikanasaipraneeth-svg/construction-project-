import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getProfilePageData } from "@/lib/dashboard-data";
import ProfileSettingsPanel from "@/components/dashboard/ProfileSettingsPanel";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function VendorProfileContent() {
  const auth = await getServerAuthContext();
  if (!auth) redirect("/login");
  if (auth.user.role !== "vendor") redirect(getDashboardPathForUser(auth.user));
  if (auth.user.vendorApprovalStatus !== "APPROVED") redirect("/vendor/pending");

  const initialData = await getProfilePageData(auth.user);
  return <ProfileSettingsPanel mode="vendor" initialData={initialData} />;
}

export default function VendorProfilePage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          title="Vendor Profile & Compliance"
          subtitle="Manage account information, verification status, documents, and security settings."
          cards={4}
        />
      }
    >
      <VendorProfileContent />
    </Suspense>
  );
}

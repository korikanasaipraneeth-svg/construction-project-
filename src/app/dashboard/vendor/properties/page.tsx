import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/auth";
import { listVendorProperties } from "@/lib/vendor-properties";
import VendorPropertiesClient from "@/components/dashboard/VendorPropertiesClient";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function VendorPropertiesContent() {
  const auth = await getServerAuthContext();
  if (!auth) {
    redirect("/login");
  }
  if (auth.user.role !== "vendor" || auth.user.vendorApprovalStatus !== "APPROVED") {
    redirect("/vendor/pending");
  }

  const initial = await listVendorProperties(auth.user.id, { page: 1, limit: 12 });

  return (
    <VendorPropertiesClient
      initialProperties={initial.properties}
      initialPagination={initial.pagination}
    />
  );
}

export default function VendorPropertiesPage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          title="My Properties"
          subtitle="Manage drafts, pending approvals, published listings, and rejected resubmissions."
          cards={4}
        />
      }
    >
      <VendorPropertiesContent />
    </Suspense>
  );
}

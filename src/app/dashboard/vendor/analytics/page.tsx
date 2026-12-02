import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getVendorAnalyticsData } from "@/lib/dashboard-data";
import VendorAnalyticsClient from "@/components/dashboard/VendorAnalyticsClient";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function VendorAnalyticsContent() {
  const auth = await getServerAuthContext();
  if (!auth) redirect("/login");
  if (auth.user.role !== "vendor") redirect(getDashboardPathForUser(auth.user));
  if (auth.user.vendorApprovalStatus !== "APPROVED") redirect("/vendor/pending");

  const data = await getVendorAnalyticsData(auth.user.id);
  return <VendorAnalyticsClient initialData={data} />;
}

export default function VendorAnalyticsPage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          title="Vendor Analytics"
          subtitle="Actual recorded views, buyer enquiries, wishlist saves, and monthly performance metrics."
          cards={3}
        />
      }
    >
      <VendorAnalyticsContent />
    </Suspense>
  );
}

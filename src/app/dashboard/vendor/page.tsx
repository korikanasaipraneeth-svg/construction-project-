import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getVendorDashboardData } from "@/lib/dashboard-data";
import VendorDashboardClient from "@/components/dashboard/VendorDashboardClient";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function VendorDashboardContent() {
  const auth = await getServerAuthContext();
  if (!auth) {
    redirect("/login");
  }
  if (auth.user.role !== "vendor") {
    redirect(getDashboardPathForUser(auth.user));
  }
  if (auth.user.vendorApprovalStatus !== "APPROVED") {
    redirect("/vendor/pending");
  }

  const data = await getVendorDashboardData(
    auth.user.id,
    auth.user.fullName,
    auth.user.vendorCompanyName || ""
  );
  return <VendorDashboardClient initialData={data} />;
}

export default function VendorDashboardHomePage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          variant="hero"
          title="Welcome"
          subtitle="Manage your property inventory, buyer leads, site visits, and bookings."
          cards={5}
        />
      }
    >
      <VendorDashboardContent />
    </Suspense>
  );
}

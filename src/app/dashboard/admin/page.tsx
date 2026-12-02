import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getAdminDashboardData } from "@/lib/dashboard-data";
import AdminDashboardClient from "@/components/dashboard/AdminDashboardClient";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function AdminDashboardContent() {
  const auth = await getServerAuthContext();
  if (!auth) {
    redirect("/login");
  }
  if (auth.user.role !== "admin") {
    redirect(getDashboardPathForUser(auth.user));
  }

  const data = await getAdminDashboardData();
  return <AdminDashboardClient initialData={data} />;
}

export default function AdminDashboardHomePage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          variant="hero"
          title="Marketplace Governance & Operations"
          subtitle="Approve vendor registrations, verify individual property listings, resolve complaints, and monitor real-time platform metrics."
          cards={8}
        />
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}

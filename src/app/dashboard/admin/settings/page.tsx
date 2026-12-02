import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getAdminSettingsData } from "@/lib/dashboard-data";
import AdminSettingsClient from "@/components/dashboard/AdminSettingsClient";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function AdminSettingsContent() {
  const auth = await getServerAuthContext();
  if (!auth) redirect("/login");
  if (auth.user.role !== "admin") redirect(getDashboardPathForUser(auth.user));

  const data = await getAdminSettingsData();
  return <AdminSettingsClient initialData={data} />;
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          title="Platform Settings & Governance"
          subtitle="Configure platform profile, RBAC permissions matrix, security enforcement, and notification policies."
          cards={4}
        />
      }
    >
      <AdminSettingsContent />
    </Suspense>
  );
}

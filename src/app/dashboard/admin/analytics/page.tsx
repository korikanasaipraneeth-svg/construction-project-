import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getAdminAnalyticsData } from "@/lib/dashboard-data";
import AdminAnalyticsClient from "@/components/dashboard/AdminAnalyticsClient";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function AdminAnalyticsContent() {
  const auth = await getServerAuthContext();
  if (!auth) redirect("/login");
  if (auth.user.role !== "admin") redirect(getDashboardPathForUser(auth.user));

  const data = await getAdminAnalyticsData();
  return <AdminAnalyticsClient initialData={data} />;
}

export default function AdminAnalyticsPage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          title="Analytics & Reports"
          subtitle="Live database metrics across registrations, vendor approvals, property distribution, and transaction workflows."
          cards={8}
        />
      }
    >
      <AdminAnalyticsContent />
    </Suspense>
  );
}

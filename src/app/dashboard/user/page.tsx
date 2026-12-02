import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getUserDashboardData } from "@/lib/dashboard-data";
import UserDashboardClient from "@/components/dashboard/UserDashboardClient";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function UserDashboardContent() {
  const auth = await getServerAuthContext();
  if (!auth) {
    redirect("/login");
  }
  if (auth.user.role !== "customer") {
    redirect(getDashboardPathForUser(auth.user));
  }

  const data = await getUserDashboardData(auth.user.id, auth.user.fullName);
  return <UserDashboardClient initialData={data} />;
}

export default function UserDashboardHomePage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          variant="hero"
          title="Welcome back"
          subtitle="Discover Admin-verified lands, plots, apartments, villas, and commercial estates."
          cards={4}
        />
      }
    >
      <UserDashboardContent />
    </Suspense>
  );
}

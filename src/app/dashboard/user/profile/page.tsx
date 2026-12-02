import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getProfilePageData } from "@/lib/dashboard-data";
import ProfileSettingsPanel from "@/components/dashboard/ProfileSettingsPanel";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function UserProfileContent() {
  const auth = await getServerAuthContext();
  if (!auth) redirect("/login");
  if (auth.user.role !== "customer") redirect(getDashboardPathForUser(auth.user));

  const initialData = await getProfilePageData(auth.user);
  return <ProfileSettingsPanel mode="user" initialData={initialData} />;
}

export default function UserProfilePage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          title="My Profile & Security"
          subtitle="Manage account information, verification status, documents, and security settings."
          cards={4}
        />
      }
    >
      <UserProfileContent />
    </Suspense>
  );
}

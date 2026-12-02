import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import VendorDashboardShell from "@/components/dashboard/VendorDashboardShell";

export const dynamic = "force-dynamic";

export default async function VendorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getServerAuthContext({ includeCounts: true });
  if (!auth) {
    redirect("/login");
  }
  if (auth.user.role !== "vendor") {
    redirect(getDashboardPathForUser(auth.user));
  }
  // CRITICAL SECURITY RULE: Unapproved vendor can NEVER access Vendor Dashboard
  if (auth.user.vendorApprovalStatus !== "APPROVED") {
    redirect("/vendor/pending");
  }

  const unreadCount = auth.user.unreadNotifications ?? 0;
  const pendingConnectionRequests = auth.user.pendingConnectionRequests ?? 0;

  return (
    <VendorDashboardShell
      user={{
        id: auth.user.id,
        fullName: auth.user.fullName,
        email: auth.user.email,
        role: auth.user.role,
        avatarUrl: auth.user.avatarUrl,
        vendorCompanyName: auth.user.vendorCompanyName,
        vendorApprovalStatus: auth.user.vendorApprovalStatus,
      }}
      unreadNotifications={unreadCount}
      pendingConnectionRequests={pendingConnectionRequests}
    >
      {children}
    </VendorDashboardShell>
  );
}

import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import UserDashboardShell from "@/components/dashboard/UserDashboardShell";

export const dynamic = "force-dynamic";

export default async function UserDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getServerAuthContext({ includeCounts: true });
  if (!auth) {
    redirect("/login");
  }
  if (auth.user.role !== "customer") {
    redirect(getDashboardPathForUser(auth.user));
  }

  const unreadCount = auth.user.unreadNotifications ?? 0;

  return (
    <UserDashboardShell
      user={{
        id: auth.user.id,
        fullName: auth.user.fullName,
        email: auth.user.email,
        role: auth.user.role,
        avatarUrl: auth.user.avatarUrl,
      }}
      unreadNotifications={unreadCount}
    >
      {children}
    </UserDashboardShell>
  );
}

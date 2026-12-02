import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import AdminDashboardShell from "@/components/dashboard/AdminDashboardShell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getServerAuthContext({ includeCounts: true });
  if (!auth) {
    redirect("/login");
  }
  if (auth.user.role !== "admin") {
    redirect(getDashboardPathForUser(auth.user));
  }

  const unreadCount = auth.user.unreadNotifications ?? 0;

  return (
    <AdminDashboardShell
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
    </AdminDashboardShell>
  );
}

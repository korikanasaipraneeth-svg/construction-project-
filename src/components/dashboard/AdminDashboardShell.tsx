"use client";

import React, { useMemo } from "react";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Building2,
  MessageSquare,
  Calendar,
  Briefcase,
  LifeBuoy,
  BarChart3,
  Bell,
  Settings,
} from "lucide-react";
import DashboardShell, { DashboardShellUser, SidebarItem } from "./DashboardShell";

export default function AdminDashboardShell({
  user,
  unreadNotifications,
  children,
}: {
  user: DashboardShellUser;
  unreadNotifications: number;
  children: React.ReactNode;
}) {
  const navItems: SidebarItem[] = useMemo(
    () => [
      { label: "Dashboard", href: "/dashboard/admin", icon: LayoutDashboard },
      { label: "User Management", href: "/dashboard/admin/users", icon: Users },
      { label: "Vendor Management", href: "/dashboard/admin/vendors", icon: UserCheck },
      { label: "Property Management", href: "/dashboard/admin/properties", icon: Building2 },
      { label: "Enquiry Management", href: "/dashboard/admin/enquiries", icon: MessageSquare },
      { label: "Appointment Management", href: "/dashboard/admin/appointments", icon: Calendar },
      { label: "Booking Management", href: "/dashboard/admin/bookings", icon: Briefcase },
      { label: "Queries & Complaints", href: "/dashboard/admin/queries", icon: LifeBuoy },
      { label: "Analytics & Reports", href: "/dashboard/admin/analytics", icon: BarChart3 },
      {
        label: "Notifications",
        href: "/dashboard/admin/notifications",
        icon: Bell,
        badge: unreadNotifications,
      },
      { label: "Settings", href: "/dashboard/admin/settings", icon: Settings },
    ],
    [unreadNotifications]
  );

  return (
    <DashboardShell
      roleTitle="Platform Control Center"
      roleSubtitle="Platform Administrator"
      roleAccent="admin"
      navItems={navItems}
      user={user}
      unreadNotifications={unreadNotifications}
      notificationsHref="/dashboard/admin/notifications"
    >
      {children}
    </DashboardShell>
  );
}

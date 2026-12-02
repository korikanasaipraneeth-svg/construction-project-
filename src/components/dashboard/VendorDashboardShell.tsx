"use client";

import React, { useMemo } from "react";
import {
  LayoutDashboard,
  Building2,
  PlusCircle,
  Users,
  Calendar,
  Briefcase,
  BarChart3,
  Bell,
  UserCheck,
  Compass,
  UserPlus,
  Handshake,
} from "lucide-react";
import DashboardShell, { DashboardShellUser, SidebarItem } from "./DashboardShell";

export default function VendorDashboardShell({
  user,
  unreadNotifications,
  pendingConnectionRequests = 0,
  children,
}: {
  user: DashboardShellUser;
  unreadNotifications: number;
  pendingConnectionRequests?: number;
  children: React.ReactNode;
}) {
  const navItems: SidebarItem[] = useMemo(
    () => [
      { label: "Dashboard", href: "/dashboard/vendor", icon: LayoutDashboard },
      { label: "My Properties", href: "/dashboard/vendor/properties", icon: Building2 },
      { label: "Add Property", href: "/dashboard/vendor/properties/new", icon: PlusCircle },
      { label: "Leads & Enquiries", href: "/dashboard/vendor/leads", icon: Users },
      { label: "Appointments", href: "/dashboard/vendor/appointments", icon: Calendar },
      { label: "Bookings", href: "/dashboard/vendor/bookings", icon: Briefcase },
      { label: "Mediator Network", href: "/dashboard/vendor/mediators", icon: Compass },
      {
        label: "Connection Requests",
        href: "/dashboard/vendor/connections/requests",
        icon: UserPlus,
        badge: pendingConnectionRequests,
      },
      { label: "My Connections", href: "/dashboard/vendor/connections", icon: Users },
      { label: "Collaborations", href: "/dashboard/vendor/collaborations", icon: Handshake },
      { label: "Analytics", href: "/dashboard/vendor/analytics", icon: BarChart3 },
      {
        label: "Notifications",
        href: "/dashboard/vendor/notifications",
        icon: Bell,
        badge: unreadNotifications,
      },
      { label: "My Profile", href: "/dashboard/vendor/profile", icon: UserCheck },
    ],
    [pendingConnectionRequests, unreadNotifications]
  );

  return (
    <DashboardShell
      roleTitle="Verified Vendor Studio"
      roleSubtitle={user.vendorCompanyName || "Approved Property Seller"}
      roleAccent="vendor"
      navItems={navItems}
      user={user}
      unreadNotifications={unreadNotifications}
      notificationsHref="/dashboard/vendor/notifications"
    >
      {children}
    </DashboardShell>
  );
}

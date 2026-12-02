"use client";

import React, { useMemo } from "react";
import {
  LayoutDashboard,
  Compass,
  Heart,
  MessageSquare,
  Calendar,
  Briefcase,
  Bell,
  UserCheck,
} from "lucide-react";
import DashboardShell, { DashboardShellUser, SidebarItem } from "./DashboardShell";

export default function UserDashboardShell({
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
      { label: "Dashboard", href: "/dashboard/user", icon: LayoutDashboard },
      { label: "Explore Properties", href: "/dashboard/user/explore", icon: Compass },
      { label: "My Wishlist", href: "/dashboard/user/wishlist", icon: Heart },
      { label: "My Enquiries", href: "/dashboard/user/enquiries", icon: MessageSquare },
      { label: "My Appointments", href: "/dashboard/user/appointments", icon: Calendar },
      { label: "My Bookings", href: "/dashboard/user/bookings", icon: Briefcase },
      {
        label: "Notifications",
        href: "/dashboard/user/notifications",
        icon: Bell,
        badge: unreadNotifications,
      },
      { label: "My Profile", href: "/dashboard/user/profile", icon: UserCheck },
    ],
    [unreadNotifications]
  );

  return (
    <DashboardShell
      roleTitle="Buyer Marketplace"
      roleSubtitle="Verified Buyer Account"
      roleAccent="user"
      navItems={navItems}
      user={user}
      unreadNotifications={unreadNotifications}
      notificationsHref="/dashboard/user/notifications"
    >
      {children}
    </DashboardShell>
  );
}

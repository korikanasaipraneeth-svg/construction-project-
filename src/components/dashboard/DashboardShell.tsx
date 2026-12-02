"use client";

import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  X,
  Home,
} from "lucide-react";
import { useTheme } from "@/components/ThemeContext";
import { apiFetch } from "@/lib/client-api";

export interface SidebarItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export interface DashboardShellUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  avatarUrl?: string | null;
  vendorCompanyName?: string | null;
  vendorApprovalStatus?: string | null;
}

function isNavItemActive(pathname: string, href: string, navItems: SidebarItem[]): boolean {
  if (
    href === "/dashboard/user" ||
    href === "/dashboard/vendor" ||
    href === "/dashboard/admin"
  ) {
    return pathname === href;
  }
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  const moreSpecificMatch = navItems.some(
    (other) =>
      other.href !== href &&
      other.href.startsWith(`${href}/`) &&
      (pathname === other.href || pathname.startsWith(`${other.href}/`))
  );
  return !moreSpecificMatch;
}

interface DashboardSidebarProps {
  mobile?: boolean;
  collapsed: boolean;
  roleTitle: string;
  roleSubtitle: string;
  navItems: SidebarItem[];
  pathname: string;
  loggingOut: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onPrefetch: (href: string) => void;
  onLogout: () => void;
}

const DashboardSidebar = memo(function DashboardSidebar({
  mobile = false,
  collapsed,
  roleTitle,
  roleSubtitle,
  navItems,
  pathname,
  loggingOut,
  onToggleCollapse,
  onCloseMobile,
  onPrefetch,
  onLogout,
}: DashboardSidebarProps) {
  const expanded = !collapsed || mobile;

  return (
    <div className="flex flex-col h-full bg-[#0B1F3A] text-white border-r border-white/10">
      {/* Brand Header */}
      <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F5E3A1] to-[#D4A72C] flex items-center justify-center text-[#0B1F3A] font-bold text-xs shrink-0 shadow">
            AC
          </div>
          {expanded && (
            <div className="min-w-0">
              <p
                className="text-sm font-bold tracking-wide truncate text-white"
                style={{ fontFamily: "Manrope, sans-serif" }}
              >
                ANURADHA
              </p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#D4A72C] font-semibold truncate">
                {roleTitle}
              </p>
            </div>
          )}
        </Link>
        {!mobile ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hidden lg:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        ) : (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Role Identity Pill */}
      {expanded && (
        <div className="px-4 pt-3 pb-2">
          <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#D4A72C] shrink-0" />
            <span className="text-xs font-medium text-slate-200 truncate">{roleSubtitle}</span>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.href, navItems);
          return (
            <Link
              key={item.href}
              href={item.href}
              onMouseEnter={() => onPrefetch(item.href)}
              onFocus={() => onPrefetch(item.href)}
              onClick={() => mobile && onCloseMobile()}
              title={!expanded ? item.label : undefined}
              className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? "bg-[#D4A72C] text-[#0B1F3A] font-semibold shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#0B1F3A]" : "text-[#D4A72C]"}`} />
                {expanded && <span className="truncate">{item.label}</span>}
              </div>
              {expanded && item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    active ? "bg-[#0B1F3A] text-white" : "bg-[#D4A72C]/20 text-[#F5E3A1]"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="p-3 border-t border-white/10 space-y-1.5">
        <Link
          href="/"
          className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
        >
          <Home className="w-4 h-4 text-slate-400 shrink-0" />
          {expanded && <span>Public Showcase</span>}
        </Link>
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/15 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {expanded && <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>}
        </button>
      </div>
    </div>
  );
});

export default function DashboardShell({
  roleTitle,
  roleSubtitle,
  roleAccent,
  navItems,
  user,
  unreadNotifications = 0,
  notificationsHref,
  children,
}: {
  roleTitle: string;
  roleSubtitle: string;
  roleAccent: "user" | "vendor" | "admin";
  navItems: SidebarItem[];
  user: DashboardShellUser;
  unreadNotifications?: number;
  notificationsHref: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const handleToggleCollapse = useCallback(() => {
    setCollapsed((prev) => !prev);
  }, []);

  const handleCloseMobile = useCallback(() => {
    setMobileOpen(false);
  }, []);

  const handlePrefetch = useCallback(
    (href: string) => {
      router.prefetch(href);
    },
    [router]
  );

  const handleLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" }, false);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("anuradha-auth-changed"));
      }
      router.push("/login");
    } finally {
      setLoggingOut(false);
    }
  }, [router]);

  const badgeStyle =
    roleAccent === "admin"
      ? "bg-[#D4A72C]/20 text-[#916F13] dark:text-[#F5E3A1] border-[#D4A72C]/40"
      : roleAccent === "vendor"
      ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30"
      : "bg-[#0F9D8A]/15 text-[#0B7F6F] dark:text-teal-300 border-[#0F9D8A]/30";

  const initials = useMemo(
    () =>
      (user.fullName || user.email || "U")
        .split(" ")
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase(),
    [user.fullName, user.email]
  );

  return (
    <div
      className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#06101E] text-[#111827] dark:text-slate-100"
      style={{ fontFamily: "Inter, system-ui, sans-serif" }}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 sticky top-0 h-screen ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        <DashboardSidebar
          collapsed={collapsed}
          roleTitle={roleTitle}
          roleSubtitle={roleSubtitle}
          navItems={navItems}
          pathname={pathname}
          loggingOut={loggingOut}
          onToggleCollapse={handleToggleCollapse}
          onCloseMobile={handleCloseMobile}
          onPrefetch={handlePrefetch}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={handleCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <DashboardSidebar
              mobile
              collapsed={collapsed}
              roleTitle={roleTitle}
              roleSubtitle={roleSubtitle}
              navItems={navItems}
              pathname={pathname}
              loggingOut={loggingOut}
              onToggleCollapse={handleToggleCollapse}
              onCloseMobile={handleCloseMobile}
              onPrefetch={handlePrefetch}
              onLogout={handleLogout}
            />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0B1F3A]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-white/10 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-white/15 text-[#0B1F3A] dark:text-white shrink-0"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[#D4A72C] hidden sm:block shrink-0" />
              <span
                className={`px-2 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold border truncate max-w-[140px] sm:max-w-none ${badgeStyle}`}
              >
                {roleTitle}
              </span>
              {user.vendorCompanyName && (
                <span className="hidden md:inline text-xs font-medium text-[#64748B] dark:text-slate-300 truncate">
                  · {user.vendorCompanyName}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl border border-[#E2E8F0] dark:border-white/15 flex items-center justify-center text-[#0B1F3A] dark:text-[#D4A72C] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href={notificationsHref}
              onMouseEnter={() => handlePrefetch(notificationsHref)}
              className="relative w-10 h-10 sm:w-9 sm:h-9 rounded-xl border border-[#E2E8F0] dark:border-white/15 flex items-center justify-center text-[#0B1F3A] dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications > 99 ? "99+" : unreadNotifications}
                </span>
              )}
            </Link>

            <div className="flex items-center gap-2.5 pl-1.5 sm:pl-2 border-l border-[#E2E8F0] dark:border-white/10">
              <div className="w-9 h-9 rounded-full bg-[#0B1F3A] dark:bg-[#D4A72C] text-white dark:text-[#0B1F3A] font-bold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="hidden sm:block min-w-0 max-w-[160px]">
                <p className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                  {user.fullName}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                  {user.email}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

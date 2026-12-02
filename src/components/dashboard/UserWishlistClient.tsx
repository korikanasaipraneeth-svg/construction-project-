"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Building2, Heart, MapPin, Trash2, ExternalLink, AlertCircle } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import type { WishlistItem } from "@/lib/dashboard-data";
import {
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatCurrency,
} from "@/components/dashboard/ui";

export default function UserWishlistClient({ initialItems }: { initialItems?: WishlistItem[] }) {
  const [loading, setLoading] = useState(!initialItems);
  const [items, setItems] = useState<WishlistItem[]>(initialItems || []);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: WishlistItem[] }>("/api/user/wishlist");
      if (res.ok) setItems(res.data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialItems) return;
    load();
  }, [initialItems, load]);

  const handleRemove = async (propertyId: string, title: string) => {
    const res = await apiFetch(`/api/user/wishlist/${propertyId}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== propertyId));
      setBanner({ type: "success", text: `Removed "${title}" from wishlist.` });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          My Wishlist
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Track saved properties and receive automatic alerts if availability status changes.
        </p>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {loading ? (
        <SkeletonGrid count={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Your Wishlist Is Empty"
          description="Save properties while browsing Explore Properties to compare and track availability."
          action={
            <Link
              href="/dashboard/user/explore"
              className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
            >
              Explore Properties
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1 flex flex-col"
            >
              <div className="h-44 bg-slate-200 dark:bg-navy-950 relative">
                {item.primary_image ? (
                  <img
                    src={item.primary_image}
                    alt={item.title}
                    width={800}
                    height={440}
                    decoding={idx < 3 ? "sync" : "async"}
                    fetchPriority={idx < 3 ? "high" : "auto"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <Building2 className="w-10 h-10" />
                  </div>
                )}
                <div className="absolute top-3 left-3 flex gap-1.5">
                  <StatusBadge status={item.current_status} />
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  {item.status_changed && (
                    <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-[11px] flex items-center gap-1.5 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Availability status changed to {item.current_status}</span>
                    </div>
                  )}
                  <h3 className="text-base font-bold text-[#111827] dark:text-white line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#D4A72C]" />
                    <span>{item.locality}, {item.city}</span>
                  </p>
                  <p className="text-xs text-[#64748B]">{item.category} · {item.total_area} {item.area_unit}</p>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-[#0B1F3A] dark:text-[#D4A72C]">
                    {formatCurrency(item.total_price)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRemove(item.id, item.title)}
                      className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:hover:bg-rose-950/30"
                      aria-label="Remove from wishlist"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <Link
                      href={`/dashboard/user/properties/${item.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
                    >
                      <span>Details</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

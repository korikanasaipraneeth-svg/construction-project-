"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Search,
  MapPin,
  Heart,
  Grid3X3,
  List,
  ShieldCheck,
  Building2,
  BedDouble,
  Maximize2,
  SlidersHorizontal,
  GitCompare,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import {
  EmptyState,
  SkeletonGrid,
  StatusBadge,
  ToastBanner,
  formatCurrency,
} from "@/components/dashboard/ui";

const CATEGORIES = [
  "All",
  "Residential Lands",
  "Open Plots",
  "Apartments",
  "Flats",
  "Villas",
  "Residential Ventures",
  "Commercial Properties",
  "Agricultural Lands",
];

export interface ExplorePropertyItem {
  id: string;
  property_code: string;
  title: string;
  category: string;
  listing_purpose: string;
  property_type: string;
  city: string;
  locality: string;
  state: string;
  total_area: number;
  area_unit: string;
  plot_dimensions: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  total_price: number;
  price_per_sqft: number | null;
  status: string;
  is_featured: boolean;
  vendor_company: string;
  vendor_verified: boolean;
  property_verified: boolean;
  primary_image: string | null;
  in_wishlist: boolean;
}

export default function UserExploreClient({
  initialProperties,
  initialPagination,
  initialQuery = "",
  initialCategory = "All",
  initialFeatured = false,
}: {
  initialProperties?: ExplorePropertyItem[];
  initialPagination?: { page: number; totalPages: number; total: number };
  initialQuery?: string;
  initialCategory?: string;
  initialFeatured?: boolean;
}) {
  const [loading, setLoading] = useState(!initialProperties);
  const [properties, setProperties] = useState<ExplorePropertyItem[]>(initialProperties || []);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const [filters, setFilters] = useState({
    q: initialQuery,
    location: "",
    category: initialCategory,
    minPrice: "",
    maxPrice: "",
    minArea: "",
    maxArea: "",
    bedrooms: "",
    sort: "newest",
    featured: initialFeatured,
    page: 1,
  });

  const [pagination, setPagination] = useState(
    initialPagination || { page: 1, totalPages: 1, total: 0 }
  );
  const abortRef = useRef<AbortController | null>(null);
  const skipInitialFetchRef = useRef(Boolean(initialProperties));
  const [debouncedFilterKey, setDebouncedFilterKey] = useState(() =>
    JSON.stringify({
      q: initialQuery,
      location: "",
      minPrice: "",
      maxPrice: "",
      minArea: "",
      maxArea: "",
    })
  );

  useEffect(() => {
    const key = JSON.stringify({
      q: filters.q,
      location: filters.location,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      minArea: filters.minArea,
      maxArea: filters.maxArea,
    });
    if (key === debouncedFilterKey) return;
    const timer = window.setTimeout(() => setDebouncedFilterKey(key), 250);
    return () => window.clearTimeout(timer);
  }, [filters.q, filters.location, filters.minPrice, filters.maxPrice, filters.minArea, filters.maxArea, debouncedFilterKey]);

  const loadProperties = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const debounced = JSON.parse(debouncedFilterKey) as {
        q: string;
        location: string;
        minPrice: string;
        maxPrice: string;
        minArea: string;
        maxArea: string;
      };

      const sp = new URLSearchParams();
      if (debounced.q.trim()) sp.set("q", debounced.q.trim());
      if (debounced.location.trim()) sp.set("location", debounced.location.trim());
      if (filters.category !== "All") sp.set("category", filters.category);
      if (debounced.minPrice) sp.set("minPrice", debounced.minPrice);
      if (debounced.maxPrice) sp.set("maxPrice", debounced.maxPrice);
      if (debounced.minArea) sp.set("minArea", debounced.minArea);
      if (debounced.maxArea) sp.set("maxArea", debounced.maxArea);
      if (filters.bedrooms) sp.set("bedrooms", filters.bedrooms);
      if (filters.featured) sp.set("featured", "true");
      sp.set("sort", filters.sort);
      sp.set("page", String(filters.page));
      sp.set("limit", "12");

      const res = await apiFetch<{
        properties: ExplorePropertyItem[];
        pagination: { page: number; totalPages: number; total: number };
      }>(`/api/properties?${sp.toString()}`, { signal: controller.signal });

      if (controller.signal.aborted) return;

      if (res.ok) {
        setProperties(res.data.properties || []);
        if (res.data.pagination) setPagination(res.data.pagination);
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedFilterKey, filters.category, filters.bedrooms, filters.featured, filters.sort, filters.page]);

  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    loadProperties();
    return () => abortRef.current?.abort();
  }, [loadProperties]);

  const toggleWishlist = async (prop: ExplorePropertyItem) => {
    if (prop.in_wishlist) {
      const res = await apiFetch(`/api/user/wishlist/${prop.id}`, { method: "DELETE" });
      if (res.ok) {
        setProperties((prev) =>
          prev.map((p) => (p.id === prop.id ? { ...p, in_wishlist: false } : p))
        );
        setBanner({ type: "success", text: `Removed "${prop.title}" from wishlist.` });
      }
    } else {
      const res = await apiFetch<{ error?: string }>("/api/user/wishlist", {
        method: "POST",
        body: JSON.stringify({ propertyId: prop.id }),
      });
      if (res.ok) {
        setProperties((prev) =>
          prev.map((p) => (p.id === prop.id ? { ...p, in_wishlist: true } : p))
        );
        setBanner({ type: "success", text: `Saved "${prop.title}" to your wishlist.` });
      } else {
        setBanner({ type: "error", text: res.data.error || "Unable to save to wishlist." });
      }
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        setBanner({ type: "error", text: "You can compare up to 3 properties at once." });
        return prev;
      }
      return [...prev, id];
    });
  };

  const comparedItems = properties.filter((p) => compareIds.includes(p.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-[#111827] dark:text-white"
            style={{ fontFamily: "Manrope, sans-serif" }}
          >
            Explore Verified Properties
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Browse Admin-approved lands, open plots, apartments, villas, ventures, and commercial properties.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4A72C] text-[#0B1F3A] text-xs font-semibold"
            >
              <GitCompare className="w-4 h-4" />
              <span>Compare ({compareIds.length})</span>
            </button>
          )}
          <div className="inline-flex rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-lg ${viewMode === "grid" ? "bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A]" : "text-[#64748B]"}`}
              aria-label="Grid view"
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-lg ${viewMode === "list" ? "bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A]" : "text-[#64748B]"}`}
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Search & Filters Card */}
      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 space-y-4 shadow-elevation-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-300">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4A72C]" />
          <span>Search & Advanced Filters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
              placeholder="Property title or code..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
          </div>

          <div className="relative">
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.location}
              onChange={(e) => setFilters({ ...filters, location: e.target.value, page: 1 })}
              placeholder="City, locality, state..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
            />
          </div>

          <select
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === "All" ? "All Property Types" : c}
              </option>
            ))}
          </select>

          <select
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value, page: 1 })}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="price_asc">Sort: Price Low to High</option>
            <option value="price_desc">Sort: Price High to Low</option>
            <option value="relevance">Sort: Relevance & Views</option>
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
          <input
            type="number"
            min={0}
            value={filters.minPrice}
            onChange={(e) => setFilters({ ...filters, minPrice: e.target.value, page: 1 })}
            placeholder="Min Price (₹)"
            className="h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
          />
          <input
            type="number"
            min={0}
            value={filters.maxPrice}
            onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value, page: 1 })}
            placeholder="Max Price (₹)"
            className="h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
          />
          <input
            type="number"
            min={0}
            value={filters.minArea}
            onChange={(e) => setFilters({ ...filters, minArea: e.target.value, page: 1 })}
            placeholder="Min Area"
            className="h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
          />
          <input
            type="number"
            min={0}
            value={filters.maxArea}
            onChange={(e) => setFilters({ ...filters, maxArea: e.target.value, page: 1 })}
            placeholder="Max Area"
            className="h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
          />
          <select
            value={filters.bedrooms}
            onChange={(e) => setFilters({ ...filters, bedrooms: e.target.value, page: 1 })}
            className="col-span-2 sm:col-span-1 h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-xs"
          >
            <option value="">Any Bedrooms</option>
            <option value="1">1+ BHK</option>
            <option value="2">2+ BHK</option>
            <option value="3">3+ BHK</option>
            <option value="4">4+ BHK</option>
            <option value="5">5+ BHK</option>
          </select>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
        <span>Showing {properties.length} of {pagination.total} verified properties</span>
        <button
          type="button"
          onClick={() =>
            setFilters({
              q: "",
              location: "",
              category: "All",
              minPrice: "",
              maxPrice: "",
              minArea: "",
              maxArea: "",
              bedrooms: "",
              sort: "newest",
              featured: false,
              page: 1,
            })
          }
          className="text-[#0F9D8A] font-semibold hover:underline"
        >
          Reset Filters
        </button>
      </div>

      {loading ? (
        <SkeletonGrid count={8} />
      ) : properties.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No Matching Properties Found"
          description="Try broadening your search criteria or resetting price and category filters."
        />
      ) : (
        <div
          className={
            viewMode === "grid"
              ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
              : "space-y-4"
          }
        >
          {properties.map((p, idx) => (
            <div
              key={p.id}
              className={`bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1 hover:shadow-elevation-2 transition-all ${
                viewMode === "list" ? "flex flex-col sm:flex-row" : "flex flex-col"
              }`}
            >
              <div
                className={`bg-slate-200 dark:bg-navy-950 relative overflow-hidden shrink-0 ${
                  viewMode === "list" ? "sm:w-64 h-48 sm:h-auto" : "h-48"
                }`}
              >
                {p.primary_image ? (
                  <img
                    src={p.primary_image}
                    alt={p.title}
                    width={800}
                    height={480}
                    loading={idx < 3 ? "eager" : "lazy"}
                    decoding={idx < 3 ? "sync" : "async"}
                    fetchPriority={idx < 3 ? "high" : "auto"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <Building2 className="w-10 h-10" />
                  </div>
                )}
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0B1F3A]/90 text-white">
                    {p.category}
                  </span>
                  {p.is_featured && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#D4A72C] text-[#0B1F3A]">
                      Featured
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleWishlist(p)}
                  aria-label="Toggle wishlist"
                  className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center border transition-colors ${
                    p.in_wishlist
                      ? "bg-rose-600 text-white border-rose-500"
                      : "bg-white/90 text-[#0B1F3A] border-white/50 hover:bg-white"
                  }`}
                >
                  <Heart className={`w-4 h-4 ${p.in_wishlist ? "fill-current" : ""}`} />
                </button>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className="text-base font-bold text-[#111827] dark:text-white line-clamp-1"
                      style={{ fontFamily: "Manrope, sans-serif" }}
                    >
                      {p.title}
                    </h3>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#D4A72C] shrink-0" />
                    <span>
                      {p.locality}, {p.city}, {p.state}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#64748B] dark:text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <Maximize2 className="w-3.5 h-3.5 text-[#0F9D8A]" />
                      {p.total_area} {p.area_unit}
                    </span>
                    {p.bedrooms !== null && p.bedrooms > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <BedDouble className="w-3.5 h-3.5 text-[#D4A72C]" />
                        {p.bedrooms} Beds
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {p.vendor_verified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium">
                        <ShieldCheck className="w-3 h-3" /> Verified Vendor
                      </span>
                    )}
                    {p.property_verified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D4A72C]/15 text-[#916F13] dark:text-[#F5E3A1] text-[11px] font-medium">
                        <ShieldCheck className="w-3 h-3" /> Verified Property
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p
                      className="text-lg font-bold text-[#0B1F3A] dark:text-[#D4A72C]"
                      style={{ fontFamily: "Manrope, sans-serif" }}
                    >
                      {formatCurrency(p.total_price)}
                    </p>
                    {p.price_per_sqft && (
                      <p className="text-[11px] text-[#64748B]">
                        ₹{Number(p.price_per_sqft).toLocaleString("en-IN")} / {p.area_unit}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(p.id)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-medium border transition-colors ${
                        compareIds.includes(p.id)
                          ? "bg-[#D4A72C]/20 border-[#D4A72C] text-[#916F13] dark:text-[#F5E3A1]"
                          : "border-[#E2E8F0] dark:border-white/15 text-[#64748B] hover:bg-slate-50 dark:hover:bg-white/10"
                      }`}
                    >
                      Compare
                    </button>
                    <Link
                      href={`/dashboard/user/properties/${p.id}`}
                      className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold hover:opacity-90"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <button
            type="button"
            disabled={filters.page <= 1}
            onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            className="px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-medium disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs text-[#64748B]">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={filters.page >= pagination.totalPages}
            onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            className="px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 text-xs font-medium disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {showCompareModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 rounded-2xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-3 sm:pb-4 border-b border-[#E2E8F0] dark:border-white/10">
              <h2 className="text-base sm:text-lg font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
                Property Comparison ({comparedItems.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                aria-label="Close comparison modal"
                className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full text-sm mt-4">
                <thead>
                  <tr className="text-left border-b border-[#E2E8F0] dark:border-white/10">
                    <th className="py-2 pr-4 text-xs text-[#64748B]">Attribute</th>
                    {comparedItems.map((item) => (
                      <th key={item.id} className="py-2 px-3 font-semibold text-[#111827] dark:text-white">
                        {item.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#64748B]">Category</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="py-2.5 px-3">{item.category}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#64748B]">Location</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="py-2.5 px-3">{item.locality}, {item.city}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#64748B]">Total Price</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="py-2.5 px-3 font-bold text-[#D4A72C]">{formatCurrency(item.total_price)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#64748B]">Area</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="py-2.5 px-3">{item.total_area} {item.area_unit}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#64748B]">Bedrooms</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="py-2.5 px-3">{item.bedrooms ?? "N/A"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#64748B]">Vendor</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="py-2.5 px-3">{item.vendor_company}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { getAuthContext } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { sanitizeText } from "@/lib/security";
import {
  getCachedPropertiesResponse,
  setCachedPropertiesResponse,
} from "@/lib/public-cache";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthContext(request);
    const sp = request.nextUrl.searchParams;
    const isCustomer = auth?.user.role === "customer";
    const cacheKey = `${isCustomer ? auth.user.id : "public"}:${sp.toString()}`;
    const cached = getCachedPropertiesResponse(cacheKey);
    if (cached) {
      return cached;
    }

    const q = sanitizeText(sp.get("q") || "", 120);
    const location = sanitizeText(sp.get("location") || "", 120);
    const category = sanitizeText(sp.get("category") || "", 64);
    const listingPurpose = sanitizeText(sp.get("listingPurpose") || "", 32);
    const minPrice = sp.get("minPrice") ? Number(sp.get("minPrice")) : null;
    const maxPrice = sp.get("maxPrice") ? Number(sp.get("maxPrice")) : null;
    const minArea = sp.get("minArea") ? Number(sp.get("minArea")) : null;
    const maxArea = sp.get("maxArea") ? Number(sp.get("maxArea")) : null;
    const bedrooms = sp.get("bedrooms") ? Number(sp.get("bedrooms")) : null;
    const featured = sp.get("featured") === "true";
    const sort = sanitizeText(sp.get("sort") || "newest", 32);
    const page = Math.max(Number(sp.get("page") || "1") || 1, 1);
    const limit = Math.min(Math.max(Number(sp.get("limit") || "12") || 12, 1), 48);
    const offset = (page - 1) * limit;

    // Strict visibility rule: ONLY published/reserved properties from APPROVED & active vendors
    const conditions: string[] = [
      "p.deleted_at IS NULL",
      "p.status IN ('PUBLISHED', 'RESERVED')",
      "vp.approval_status = 'APPROVED'",
      "u.is_active = TRUE",
    ];
    const params: unknown[] = [];

    if (q) {
      params.push(`%${q}%`);
      conditions.push(
        `(p.title ILIKE $${params.length} OR p.locality ILIKE $${params.length} OR p.city ILIKE $${params.length} OR p.state ILIKE $${params.length} OR p.property_type ILIKE $${params.length} OR p.property_code ILIKE $${params.length})`
      );
    }

    if (location) {
      params.push(`%${location}%`);
      conditions.push(
        `(p.city ILIKE $${params.length} OR p.locality ILIKE $${params.length} OR p.district ILIKE $${params.length} OR p.state ILIKE $${params.length})`
      );
    }

    if (category && category !== "All") {
      params.push(category);
      conditions.push(`p.category = $${params.length}`);
    }

    if (listingPurpose && listingPurpose !== "ALL") {
      params.push(listingPurpose);
      conditions.push(`p.listing_purpose = $${params.length}`);
    }

    if (minPrice !== null && Number.isFinite(minPrice) && minPrice >= 0) {
      params.push(minPrice);
      conditions.push(`p.total_price >= $${params.length}`);
    }

    if (maxPrice !== null && Number.isFinite(maxPrice) && maxPrice > 0) {
      params.push(maxPrice);
      conditions.push(`p.total_price <= $${params.length}`);
    }

    if (minArea !== null && Number.isFinite(minArea) && minArea >= 0) {
      params.push(minArea);
      conditions.push(`p.total_area >= $${params.length}`);
    }

    if (maxArea !== null && Number.isFinite(maxArea) && maxArea > 0) {
      params.push(maxArea);
      conditions.push(`p.total_area <= $${params.length}`);
    }

    if (bedrooms !== null && Number.isFinite(bedrooms) && bedrooms >= 0) {
      params.push(bedrooms);
      conditions.push(`COALESCE(p.bedrooms, 0) >= $${params.length}`);
    }

    if (featured) {
      conditions.push(`p.is_featured = TRUE`);
    }

    const whereClause = `WHERE ${conditions.join(" AND ")}`;

    let orderBy = "p.is_featured DESC, p.published_at DESC NULLS LAST, p.created_at DESC";
    if (sort === "price_asc") {
      orderBy = "p.total_price ASC, p.created_at DESC";
    } else if (sort === "price_desc") {
      orderBy = "p.total_price DESC, p.created_at DESC";
    } else if (sort === "relevance") {
      orderBy = "p.is_featured DESC, p.views_count DESC, p.created_at DESC";
    }

    const listParams = [...params, limit, offset];
    const userIdParamIdx = isCustomer && auth ? listParams.push(auth.user.id) : null;

    const listRes = await query<Record<string, unknown> & { __total_count: number }>(
      `SELECT
         p.id, p.property_code, p.title, p.slug, p.category, p.listing_purpose, p.property_type,
         p.city, p.locality, p.state, p.country, p.total_area, p.area_unit, p.plot_dimensions,
         p.bedrooms, p.bathrooms, p.floors, p.facing, p.construction_status,
         p.total_price, p.price_per_sqft, p.negotiable, p.status, p.is_featured,
         p.views_count, p.published_at, p.created_at,
         vp.company_name AS vendor_company,
         (vp.approval_status = 'APPROVED') AS vendor_verified,
         (p.approved_at IS NOT NULL) AS property_verified,
         pm_img.primary_image,
         ${
           userIdParamIdx
             ? `EXISTS(SELECT 1 FROM wishlists w WHERE w.property_id = p.id AND w.user_id = $${userIdParamIdx}) AS in_wishlist,`
             : `FALSE AS in_wishlist,`
         }
         COUNT(*) OVER()::int AS __total_count
       FROM properties p
       JOIN users u ON u.id = p.vendor_id
       JOIN vendor_profiles vp ON vp.user_id = u.id
       LEFT JOIN LATERAL (
         SELECT CASE WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text ELSE pm.url END AS primary_image
         FROM property_media pm
         WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
         ORDER BY pm.is_primary DESC, pm.display_order ASC
         LIMIT 1
       ) pm_img ON TRUE
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      listParams
    );

    let total = Number(listRes.rows[0]?.__total_count || 0);
    if (listRes.rowCount === 0 && offset > 0) {
      const countRes = await query<{ total: string }>(
        `SELECT COUNT(*)::text AS total
         FROM properties p
         JOIN users u ON u.id = p.vendor_id
         JOIN vendor_profiles vp ON vp.user_id = u.id
         ${whereClause}`,
        params
      );
      total = Number(countRes.rows[0]?.total || "0");
    }

    const properties = listRes.rows.map(({ __total_count, ...rest }) => rest);

    return setCachedPropertiesResponse(cacheKey, {
      properties,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (err) {
    console.error("[api/properties GET] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to load properties." }, 500);
  }
}

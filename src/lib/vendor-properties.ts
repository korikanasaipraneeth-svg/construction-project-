import { query } from "./db";
import { sanitizeText } from "./security";
import { PROPERTY_CATEGORIES } from "./validation";

export interface VendorPropertyListItem {
  id: string;
  property_code: string;
  title: string;
  category: string;
  city: string;
  locality: string;
  total_area: number;
  area_unit: string;
  total_price: number;
  status: string;
  rejection_reason: string | null;
  views_count: number;
  enquiry_count: number;
  appointment_count: number;
  booking_count: number;
  primary_image: string | null;
  created_at: string;
}

export interface VendorPropertyListResult {
  properties: VendorPropertyListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const ALLOWED_CATEGORY_SET = new Set<string>(PROPERTY_CATEGORIES);
const ALLOWED_STATUS_SET = new Set<string>([
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "PUBLISHED",
  "REJECTED",
  "RESERVED",
  "SOLD",
  "RENTED",
  "SUSPENDED",
]);

export function isSafeMediaUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function listVendorProperties(
  vendorId: string,
  rawFilters: {
    q?: string | null;
    category?: string | null;
    location?: string | null;
    status?: string | null;
    page?: number | string | null;
    limit?: number | string | null;
  } = {}
): Promise<VendorPropertyListResult> {
  const q = sanitizeText(String(rawFilters.q || ""), 120);
  const rawCategory = sanitizeText(String(rawFilters.category || ""), 64);
  const location = sanitizeText(String(rawFilters.location || ""), 100);
  const rawStatus = sanitizeText(String(rawFilters.status || ""), 32).toUpperCase();

  const parsedPage = Number(rawFilters.page ?? 1);
  const parsedLimit = Number(rawFilters.limit ?? 12);
  const page = Number.isSafeInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const limit =
    Number.isSafeInteger(parsedLimit) && parsedLimit >= 1 ? Math.min(parsedLimit, 50) : 12;
  const offset = (page - 1) * limit;

  const conditions: string[] = ["p.vendor_id = $1", "p.deleted_at IS NULL"];
  const params: unknown[] = [vendorId];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(p.title ILIKE $${params.length} OR p.property_code ILIKE $${params.length} OR p.locality ILIKE $${params.length} OR p.city ILIKE $${params.length})`
    );
  }
  if (rawCategory && rawCategory !== "ALL" && ALLOWED_CATEGORY_SET.has(rawCategory)) {
    params.push(rawCategory);
    conditions.push(`p.category = $${params.length}`);
  }
  if (location) {
    params.push(`%${location}%`);
    conditions.push(
      `(p.city ILIKE $${params.length} OR p.locality ILIKE $${params.length} OR p.state ILIKE $${params.length})`
    );
  }
  if (rawStatus && rawStatus !== "ALL" && ALLOWED_STATUS_SET.has(rawStatus)) {
    params.push(rawStatus);
    conditions.push(`p.status = $${params.length}`);
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  const listRes = await query<
    Omit<VendorPropertyListItem, "total_area" | "total_price" | "created_at"> & {
      total_area: string | number;
      total_price: string | number;
      created_at: Date | string;
      __total_count: number;
    }
  >(
    `SELECT p.id,
            p.property_code,
            p.title,
            p.category,
            p.city,
            p.locality,
            p.total_area,
            p.area_unit,
            p.total_price,
            p.status,
            p.rejection_reason,
            p.views_count,
            p.created_at,
            pm_img.primary_image,
            COALESCE(eq.cnt, 0) AS enquiry_count,
            COALESCE(ap.cnt, 0) AS appointment_count,
            COALESCE(bk.cnt, 0) AS booking_count,
            COUNT(*) OVER()::int AS __total_count
     FROM properties p
     LEFT JOIN LATERAL (
       SELECT CASE
                WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text
                ELSE pm.url
              END AS primary_image
       FROM property_media pm
       WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
       ORDER BY pm.is_primary DESC, pm.display_order ASC
       LIMIT 1
     ) pm_img ON TRUE
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS cnt FROM enquiries e WHERE e.property_id = p.id
     ) eq ON TRUE
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS cnt FROM appointments a WHERE a.property_id = p.id
     ) ap ON TRUE
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS cnt FROM bookings b WHERE b.property_id = p.id
     ) bk ON TRUE
     ${whereClause}
     ORDER BY p.created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  let total = listRes.rows[0]?.__total_count ?? 0;
  if (listRes.rowCount === 0 && offset > 0) {
    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM properties p ${whereClause}`,
      params
    );
    total = countRes.rows[0]?.total ?? 0;
  }

  const properties: VendorPropertyListItem[] = listRes.rows.map((r) => ({
    id: r.id,
    property_code: r.property_code,
    title: r.title,
    category: r.category,
    city: r.city,
    locality: r.locality,
    total_area: Number(r.total_area),
    area_unit: r.area_unit,
    total_price: Number(r.total_price),
    status: r.status,
    rejection_reason: r.rejection_reason,
    views_count: Number(r.views_count || 0),
    enquiry_count: Number(r.enquiry_count || 0),
    appointment_count: Number(r.appointment_count || 0),
    booking_count: Number(r.booking_count || 0),
    primary_image: r.primary_image ?? null,
    created_at: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  }));

  return {
    properties,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

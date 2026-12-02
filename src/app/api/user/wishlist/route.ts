import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { invalidatePublicPropertiesCache } from "@/lib/public-cache";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const res = await query(
    `SELECT w.id AS wishlist_id, w.last_known_status, w.created_at AS saved_at,
            p.id, p.property_code, p.title, p.category, p.listing_purpose, p.city, p.locality,
            p.total_area, p.area_unit, p.bedrooms, p.total_price, p.status AS current_status,
            (w.last_known_status IS DISTINCT FROM p.status) AS status_changed,
            vp.company_name AS vendor_company,
            (vp.approval_status = 'APPROVED') AS vendor_verified,
            (SELECT CASE WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text ELSE pm.url END
             FROM property_media pm WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
             ORDER BY pm.is_primary DESC, pm.display_order ASC LIMIT 1) AS primary_image
     FROM wishlists w
     JOIN properties p ON p.id = w.property_id
     JOIN vendor_profiles vp ON vp.user_id = p.vendor_id
     WHERE w.user_id = $1 AND p.deleted_at IS NULL
     ORDER BY w.created_at DESC`,
    [auth.user.id]
  );

  // Sync last_known_status after user views wishlist
  await query(
    `UPDATE wishlists w
     SET last_known_status = p.status
     FROM properties p
     WHERE w.property_id = p.id AND w.user_id = $1 AND w.last_known_status IS DISTINCT FROM p.status`,
    [auth.user.id]
  );

  return jsonNoStore({ items: res.rows });
}

const addWishlistSchema = z.object({
  propertyId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 4 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = addWishlistSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: "Valid propertyId is required." }, 422);
  }

  const propRes = await query<{ id: string; status: string }>(
    `SELECT p.id, p.status
     FROM properties p
     JOIN users u ON u.id = p.vendor_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE p.id = $1 AND p.deleted_at IS NULL
       AND p.status IN ('PUBLISHED', 'RESERVED')
       AND vp.approval_status = 'APPROVED' AND u.is_active = TRUE
     LIMIT 1`,
    [validated.data.propertyId]
  );

  if (propRes.rowCount === 0) {
    return jsonNoStore({ error: "Property not available for wishlist." }, 404);
  }

  await query(
    `INSERT INTO wishlists (user_id, property_id, last_known_status)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, property_id) DO NOTHING`,
    [auth.user.id, propRes.rows[0].id, propRes.rows[0].status]
  );

  invalidatePublicPropertiesCache();

  return jsonNoStore({ saved: true, propertyId: propRes.rows[0].id }, 201);
}

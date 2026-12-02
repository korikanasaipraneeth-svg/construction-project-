import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { getAuthContext } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_VISIBLE_STATUSES = new Set(["PUBLISHED", "RESERVED", "SOLD", "RENTED"]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid property identifier." }, 400);
  }

  const auth = await getAuthContext(request);

  const propRes = await query<{
    id: string;
    vendor_id: string;
    status: string;
    vendor_approval_status: string;
    vendor_active: boolean;
    [key: string]: unknown;
  }>(
    `SELECT
       p.*,
       u.full_name AS vendor_name,
       u.email AS vendor_email,
       u.phone AS vendor_phone,
       u.is_active AS vendor_active,
       vp.company_name AS vendor_company,
       vp.vendor_type,
       vp.rera_registration AS vendor_rera,
       vp.business_address AS vendor_address,
       vp.approval_status AS vendor_approval_status,
       vp.identity_verified AS vendor_identity_verified
     FROM properties p
     JOIN users u ON u.id = p.vendor_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE p.id = $1 AND p.deleted_at IS NULL
     LIMIT 1`,
    [id]
  );

  if (propRes.rowCount === 0) {
    return jsonNoStore({ error: "Property not found." }, 404);
  }

  const prop = propRes.rows[0];
  const isOwner = auth?.user.id === prop.vendor_id;
  const isAdmin = auth?.user.role === "admin";
  const isPubliclyVisible =
    PUBLIC_VISIBLE_STATUSES.has(prop.status) &&
    prop.vendor_approval_status === "APPROVED" &&
    prop.vendor_active;

  if (!isPubliclyVisible && !isOwner && !isAdmin) {
    return jsonNoStore({ error: "Property is not available." }, 404);
  }

  const trackView = isPubliclyVisible && !isOwner && !isAdmin;

  const [mediaRes, wishlistRes, bookedSlotsRes] = await Promise.all([
    query(
      `SELECT id, media_type,
              CASE WHEN document_id IS NOT NULL THEN '/api/property-media/' || id::text ELSE url END AS url,
              caption, is_primary, display_order
       FROM property_media
       WHERE property_id = $1
       ORDER BY is_primary DESC, display_order ASC`,
      [id]
    ),
    auth?.user.id
      ? query(`SELECT 1 FROM wishlists WHERE user_id = $1 AND property_id = $2`, [auth.user.id, id])
      : Promise.resolve({ rowCount: 0, rows: [] }),
    query<{ scheduled_date: string; time_slot: string }>(
      `SELECT scheduled_date::text AS scheduled_date, time_slot
       FROM appointments
       WHERE property_id = $1
         AND scheduled_date >= CURRENT_DATE
         AND status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED')`,
      [id]
    ),
    ...(trackView
      ? [
          query(`UPDATE properties SET views_count = views_count + 1 WHERE id = $1`, [id]),
          ...(auth?.user.id
            ? [
                query(
                  `INSERT INTO property_views (property_id, user_id) VALUES ($1, $2)`,
                  [id, auth.user.id]
                ),
              ]
            : []),
        ]
      : []),
  ]);

  // Redact direct vendor email/phone unless user is admin, owner, or authenticated non-vendor customer
  const canSeeVendorPhone = Boolean(isAdmin || isOwner || (auth && auth.user.role !== "vendor"));
  const safeProperty = {
    ...prop,
    vendor_email: isAdmin || isOwner ? prop.vendor_email : undefined,
    vendor_phone: canSeeVendorPhone ? prop.vendor_phone : undefined,
    vendor_verified: prop.vendor_approval_status === "APPROVED",
    property_verified: Boolean(prop.approved_at),
    is_owner: isOwner,
    in_wishlist: (wishlistRes.rowCount || 0) > 0,
    media: mediaRes.rows,
    booked_slots: bookedSlotsRes.rows,
  };

  return jsonNoStore({ property: safeProperty });
}

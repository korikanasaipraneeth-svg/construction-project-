import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

const ALLOWED_BOXES = new Set(["incoming", "sent", "accepted", "rejected", "cancelled"]);

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const rawBox = sanitizeText(request.nextUrl.searchParams.get("box") || "incoming", 24).toLowerCase();
  const box = ALLOWED_BOXES.has(rawBox) ? rawBox : "incoming";

  let whereSql = "";
  if (box === "incoming") {
    whereSql = "mc.recipient_id = $1 AND mc.status = 'PENDING'";
  } else if (box === "sent") {
    whereSql = "mc.requester_id = $1 AND mc.status = 'PENDING'";
  } else if (box === "accepted") {
    whereSql = "(mc.requester_id = $1 OR mc.recipient_id = $1) AND mc.status = 'ACCEPTED'";
  } else if (box === "rejected") {
    whereSql = "(mc.requester_id = $1 OR mc.recipient_id = $1) AND mc.status = 'REJECTED'";
  } else {
    whereSql = "(mc.requester_id = $1 OR mc.recipient_id = $1) AND mc.status = 'CANCELLED'";
  }

  // Never expose private contact details in requests view
  const [res, countsRes] = await Promise.all([
    query<{
      id: string;
      status: string;
      message: string | null;
      created_at: Date;
      responded_at: Date | null;
      requester_id: string;
      recipient_id: string;
      other_user_id: string;
      mediator_code: string;
      display_name: string;
      company_name: string;
      vendor_category: string;
      identity_verified: boolean;
      working_locations: unknown[];
    }>(
      `SELECT mc.id, mc.status, mc.message, mc.created_at, mc.responded_at,
              mc.requester_id, mc.recipient_id,
              u.id AS other_user_id,
              COALESCE(vp.mediator_code, 'MED-' || UPPER(SUBSTRING(REPLACE(u.id::text, '-', '') FROM 1 FOR 8))) AS mediator_code,
              u.full_name AS display_name,
              vp.company_name,
              vp.vendor_category,
              vp.identity_verified,
              COALESCE(
                (SELECT json_agg(json_build_object('id', l.id, 'city', l.city, 'area', l.area, 'state', l.state) ORDER BY mwl.is_primary DESC)
                 FROM mediator_working_locations mwl JOIN locations l ON l.id = mwl.location_id
                 WHERE mwl.vendor_user_id = u.id AND l.is_active = TRUE),
                '[]'::json
              ) AS working_locations
       FROM mediator_connections mc
       JOIN users u ON u.id = CASE WHEN mc.requester_id = $1 THEN mc.recipient_id ELSE mc.requester_id END
       JOIN vendor_profiles vp ON vp.user_id = u.id
       WHERE ${whereSql}
       ORDER BY mc.created_at DESC
       LIMIT 100`,
      [auth.user.id]
    ),
    query<{ incoming_pending: number; sent_pending: number }>(
      `SELECT
         COUNT(*) FILTER (WHERE recipient_id = $1 AND status = 'PENDING')::int AS incoming_pending,
         COUNT(*) FILTER (WHERE requester_id = $1 AND status = 'PENDING')::int AS sent_pending
       FROM mediator_connections
       WHERE requester_id = $1 OR recipient_id = $1`,
      [auth.user.id]
    ),
  ]);

  const requests = res.rows.map((r) => ({
    id: r.id,
    status: r.status,
    direction: r.requester_id === auth.user.id ? "SENT" : "INCOMING",
    message: r.message,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    respondedAt: r.responded_at ? new Date(r.responded_at).toISOString() : null,
    mediator: {
      userId: r.other_user_id,
      mediatorCode: r.mediator_code,
      displayName: r.display_name,
      companyName: r.company_name,
      vendorCategory: r.vendor_category,
      identityVerified: r.identity_verified,
      workingLocations: Array.isArray(r.working_locations) ? r.working_locations : [],
    },
  }));

  return jsonNoStore({
    box,
    requests,
    counts: countsRes.rows[0] || { incoming_pending: 0, sent_pending: 0 },
  });
}

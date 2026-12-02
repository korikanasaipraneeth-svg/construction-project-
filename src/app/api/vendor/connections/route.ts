import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { mediatorConnectionCreateSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { createConnectionRequest } from "@/lib/mediator-network";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const sp = request.nextUrl.searchParams;
  const q = sanitizeText(sp.get("q") || "", 120);
  const location = sanitizeText(sp.get("location") || "", 100);
  const specialization = sanitizeText(sp.get("specialization") || "", 64);

  const conditions: string[] = [
    "mc.status = 'ACCEPTED'",
    "(mc.requester_id = $1 OR mc.recipient_id = $1)",
    "u.is_active = TRUE",
    "vp.approval_status = 'APPROVED'",
  ];
  const params: unknown[] = [auth.user.id];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(u.full_name ILIKE $${params.length} OR vp.company_name ILIKE $${params.length} OR COALESCE(vp.mediator_code, '') ILIKE $${params.length})`
    );
  }
  if (location) {
    params.push(`%${location}%`);
    conditions.push(
      `EXISTS (
        SELECT 1 FROM mediator_working_locations mwl
        JOIN locations l ON l.id = mwl.location_id
        WHERE mwl.vendor_user_id = u.id AND l.is_active = TRUE
          AND (l.city ILIKE $${params.length} OR l.district ILIKE $${params.length} OR l.state ILIKE $${params.length} OR l.area ILIKE $${params.length})
      )`
    );
  }
  if (specialization && specialization !== "ALL") {
    params.push(specialization);
    conditions.push(`(vp.specializations ? $${params.length} OR vp.vendor_category = $${params.length})`);
  }

  const res = await query<{
    connection_id: string;
    connected_at: Date;
    user_id: string;
    mediator_code: string;
    display_name: string;
    avatar_url: string | null;
    company_name: string;
    vendor_type: string;
    vendor_category: string;
    experience_years: number;
    specializations: string[];
    identity_verified: boolean;
    contact_privacy: string;
    email: string;
    phone: string | null;
    business_address: string | null;
    active_listing_count: number;
    working_locations: unknown[];
    has_active_collab: boolean;
  }>(
    `SELECT mc.id AS connection_id,
            COALESCE(mc.responded_at, mc.updated_at, mc.created_at) AS connected_at,
            u.id AS user_id,
            COALESCE(vp.mediator_code, 'MED-' || UPPER(SUBSTRING(REPLACE(u.id::text, '-', '') FROM 1 FOR 8))) AS mediator_code,
            u.full_name AS display_name,
            u.avatar_url,
            vp.company_name,
            vp.vendor_type,
            vp.vendor_category,
            vp.experience_years,
            vp.specializations,
            vp.identity_verified,
            vp.contact_privacy,
            u.email,
            u.phone,
            vp.business_address,
            (SELECT COUNT(*)::int FROM properties p WHERE p.vendor_id = u.id AND p.deleted_at IS NULL AND p.status IN ('PUBLISHED', 'RESERVED')) AS active_listing_count,
            COALESCE(
              (SELECT json_agg(json_build_object('id', l.id, 'state', l.state, 'district', l.district, 'city', l.city, 'area', l.area, 'locality', l.locality) ORDER BY mwl.is_primary DESC)
               FROM mediator_working_locations mwl JOIN locations l ON l.id = mwl.location_id
               WHERE mwl.vendor_user_id = u.id AND l.is_active = TRUE),
              '[]'::json
            ) AS working_locations,
            EXISTS (
              SELECT 1 FROM property_collaborations pc
              WHERE ((pc.owner_vendor_id = $1 AND pc.requester_vendor_id = u.id)
                  OR (pc.owner_vendor_id = u.id AND pc.requester_vendor_id = $1))
                AND pc.status IN ('ACCEPTED', 'ACTIVE')
            ) AS has_active_collab
     FROM mediator_connections mc
     JOIN users u ON u.id = CASE WHEN mc.requester_id = $1 THEN mc.recipient_id ELSE mc.requester_id END
     JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE ${conditions.join(" AND ")}
     ORDER BY connected_at DESC
     LIMIT 100`,
    params
  );

  // Enforce contact privacy strictly before returning payload
  const connections = res.rows.map((row) => {
    const canSeeContact =
      row.contact_privacy === "CONNECTIONS_ONLY" ||
      (row.contact_privacy === "COLLABORATION_ONLY" && row.has_active_collab);
    return {
      connectionId: row.connection_id,
      connectedAt: row.connected_at instanceof Date ? row.connected_at.toISOString() : String(row.connected_at),
      userId: row.user_id,
      mediatorCode: row.mediator_code,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      companyName: row.company_name,
      vendorType: row.vendor_type,
      vendorCategory: row.vendor_category,
      experienceYears: row.experience_years,
      specializations: Array.isArray(row.specializations) ? row.specializations : [],
      identityVerified: row.identity_verified,
      activeListingCount: row.active_listing_count,
      workingLocations: Array.isArray(row.working_locations) ? row.working_locations : [],
      contactInfo: {
        email: canSeeContact ? row.email : null,
        phone: canSeeContact ? row.phone : null,
        businessAddress: canSeeContact ? row.business_address : null,
        privacyPolicy: row.contact_privacy,
      },
    };
  });

  return jsonNoStore({ connections });
}

export async function POST(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const rl = await checkRateLimit(`vendor:conn:create:${auth.user.id}`, 30, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many connection requests. Please wait briefly." }, 429);
  }

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = mediatorConnectionCreateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid connection request payload." },
      422
    );
  }

  const result = await createConnectionRequest({
    requesterId: auth.user.id,
    requesterName: auth.user.vendorCompanyName || auth.user.fullName,
    recipientId: validated.data.recipientId,
    message: validated.data.message,
  });

  if (!result.ok) {
    return jsonNoStore({ error: result.error }, result.statusCode);
  }

  await logSecurityEvent({
    eventType: "mediator_connection_requested",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "mediator_connections",
    targetId: result.connectionId,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { recipientId: validated.data.recipientId },
  });

  return jsonNoStore({ connectionId: result.connectionId, status: result.status }, 201);
}

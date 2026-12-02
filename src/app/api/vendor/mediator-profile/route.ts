import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { mediatorProfileSettingsSchema } from "@/lib/validation";
import { getMediatorWorkingLocations } from "@/lib/mediator-network";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const [profRes, workingLocations] = await Promise.all([
    query(
      `SELECT COALESCE(mediator_code, 'MED-' || UPPER(SUBSTRING(REPLACE(user_id::text, '-', '') FROM 1 FOR 8))) AS mediator_code,
              bio, experience_years, specializations,
              profile_visibility, connection_visibility, contact_privacy,
              company_name, vendor_type, vendor_category, rera_registration, identity_verified
       FROM vendor_profiles
       WHERE user_id = $1
       LIMIT 1`,
      [auth.user.id]
    ),
    getMediatorWorkingLocations(auth.user.id),
  ]);

  return jsonNoStore({
    mediatorProfile: profRes.rows[0] || null,
    workingLocations,
  });
}

export async function PATCH(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = mediatorProfileSettingsSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid mediator profile payload." },
      422
    );
  }

  const input = validated.data;
  const uniqueLocIds =
    input.workingLocationIds !== undefined ? Array.from(new Set(input.workingLocationIds)) : null;

  if (uniqueLocIds && uniqueLocIds.length > 0) {
    const validRes = await query(
      `SELECT id FROM locations WHERE id = ANY($1::uuid[]) AND is_active = TRUE`,
      [uniqueLocIds]
    );
    if ((validRes.rowCount || 0) !== uniqueLocIds.length) {
      return jsonNoStore({ error: "One or more selected working locations are invalid." }, 422);
    }
  }

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE vendor_profiles
       SET mediator_code = COALESCE(mediator_code, 'MED-' || UPPER(SUBSTRING(REPLACE(user_id::text, '-', '') FROM 1 FOR 8))),
           bio = COALESCE($2::text, bio),
           experience_years = COALESCE($3::int, experience_years),
           specializations = COALESCE($4::jsonb, specializations),
           profile_visibility = COALESCE($5::varchar, profile_visibility),
           connection_visibility = COALESCE($6::varchar, connection_visibility),
           contact_privacy = COALESCE($7::varchar, contact_privacy)
       WHERE user_id = $1::uuid`,
      [
        auth.user.id,
        input.bio !== undefined ? sanitizeText(input.bio, 2000) : null,
        input.experienceYears ?? null,
        input.specializations !== undefined ? JSON.stringify(input.specializations) : null,
        input.profileVisibility ?? null,
        input.connectionVisibility ?? null,
        input.contactPrivacy ?? null,
      ]
    );

    if (uniqueLocIds !== null) {
      const primaryId =
        input.primaryLocationId && uniqueLocIds.includes(input.primaryLocationId)
          ? input.primaryLocationId
          : uniqueLocIds[0] || null;
      await client.query(`DELETE FROM mediator_working_locations WHERE vendor_user_id = $1`, [
        auth.user.id,
      ]);
      for (const locId of uniqueLocIds) {
        await client.query(
          `INSERT INTO mediator_working_locations (vendor_user_id, location_id, is_primary)
           VALUES ($1, $2, $3)`,
          [auth.user.id, locId, locId === primaryId]
        );
      }
    }
  });

  await logSecurityEvent({
    eventType: "mediator_profile_updated",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "vendor_profiles",
    targetId: auth.user.id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: {
      profileVisibility: input.profileVisibility,
      contactPrivacy: input.contactPrivacy,
    },
  });

  const workingLocations = await getMediatorWorkingLocations(auth.user.id);
  return jsonNoStore({ updated: true, workingLocations });
}

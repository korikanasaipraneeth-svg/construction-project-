import { NextRequest } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import {
  getMediatorWorkingLocations,
  listStructuredLocations,
} from "@/lib/mediator-network";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent } from "@/lib/security";

export const dynamic = "force-dynamic";

const updateLocationsSchema = z.object({
  workingLocationIds: z.array(z.string().uuid()).max(20),
  primaryLocationId: z.string().uuid().nullable().optional(),
});

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const sp = request.nextUrl.searchParams;
  const [catalog, workingLocations] = await Promise.all([
    listStructuredLocations({
      state: sp.get("state"),
      district: sp.get("district"),
      city: sp.get("city"),
      area: sp.get("area"),
      q: sp.get("q"),
    }),
    getMediatorWorkingLocations(auth.user.id),
  ]);

  return jsonNoStore({
    locations: catalog.locations,
    hierarchy: catalog.hierarchy,
    workingLocations,
  });
}

export async function PATCH(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = updateLocationsSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid working locations payload." },
      422
    );
  }

  const uniqueIds = Array.from(new Set(validated.data.workingLocationIds));
  if (uniqueIds.length > 0) {
    const validRes = await query<{ id: string }>(
      `SELECT id FROM locations WHERE id = ANY($1::uuid[]) AND is_active = TRUE`,
      [uniqueIds]
    );
    if ((validRes.rowCount || 0) !== uniqueIds.length) {
      return jsonNoStore({ error: "One or more selected locations are invalid." }, 422);
    }
  }

  const primaryId =
    validated.data.primaryLocationId && uniqueIds.includes(validated.data.primaryLocationId)
      ? validated.data.primaryLocationId
      : uniqueIds[0] || null;

  await withTransaction(async (client) => {
    await client.query(`DELETE FROM mediator_working_locations WHERE vendor_user_id = $1`, [
      auth.user.id,
    ]);
    for (const locId of uniqueIds) {
      await client.query(
        `INSERT INTO mediator_working_locations (vendor_user_id, location_id, is_primary)
         VALUES ($1, $2, $3)`,
        [auth.user.id, locId, locId === primaryId]
      );
    }
  });

  await logSecurityEvent({
    eventType: "mediator_working_locations_updated",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "mediator_working_locations",
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { count: uniqueIds.length },
  });

  const workingLocations = await getMediatorWorkingLocations(auth.user.id);
  return jsonNoStore({ updated: true, workingLocations });
}

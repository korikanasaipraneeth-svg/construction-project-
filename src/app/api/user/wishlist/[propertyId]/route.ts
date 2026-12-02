import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { invalidatePublicPropertiesCache } from "@/lib/public-cache";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ propertyId: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { propertyId } = await context.params;
  if (!UUID_RE.test(propertyId)) return jsonNoStore({ error: "Invalid propertyId." }, 400);

  await query(`DELETE FROM wishlists WHERE user_id = $1 AND property_id = $2`, [
    auth.user.id,
    propertyId,
  ]);

  invalidatePublicPropertiesCache();

  return jsonNoStore({ removed: true, propertyId });
}

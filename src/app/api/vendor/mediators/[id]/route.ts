import { NextRequest } from "next/server";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { getMediatorProfileForViewer } from "@/lib/mediator-network";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;

  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid mediator identifier." }, 400);
  }

  const profile = await getMediatorProfileForViewer(auth.user.id, id);
  if (!profile) {
    return jsonNoStore({ error: "Mediator profile not found or unavailable." }, 404);
  }

  return jsonNoStore({ mediator: profile });
}

import { NextRequest } from "next/server";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { discoverMediators } from "@/lib/mediator-network";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const rl = await checkRateLimit(`vendor:mediators:discover:${auth.user.id}`, 90, 60);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many discovery requests. Please wait briefly." }, 429);
  }

  const sp = request.nextUrl.searchParams;
  const rawMatchScope = sp.get("matchScope");
  const matchScope = rawMatchScope === "district" ? "district" : "exact";

  const result = await discoverMediators(auth.user.id, {
    q: sp.get("q"),
    state: sp.get("state"),
    district: sp.get("district"),
    city: sp.get("city"),
    area: sp.get("area"),
    locationId: sp.get("locationId"),
    specialization: sp.get("specialization"),
    verifiedOnly: sp.get("verifiedOnly") === "true",
    minExperience: sp.get("minExperience") ? Number(sp.get("minExperience")) : null,
    matchScope,
    page: sp.get("page"),
    limit: sp.get("limit"),
  });

  return jsonNoStore(result);
}

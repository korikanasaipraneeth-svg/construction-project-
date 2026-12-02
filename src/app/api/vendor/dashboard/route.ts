import { NextRequest } from "next/server";
import { requireApprovedVendor } from "@/lib/auth";
import { getVendorDashboardData } from "@/lib/dashboard-data";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  try {
    const data = await getVendorDashboardData(
      auth.user.id,
      auth.user.fullName,
      auth.user.vendorCompanyName || ""
    );
    return jsonNoStore(data);
  } catch (err) {
    console.error("[api/vendor/dashboard GET] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to load vendor dashboard." }, 500);
  }
}

import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getAdminDashboardData } from "@/lib/dashboard-data";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;

  try {
    const data = await getAdminDashboardData();
    return jsonNoStore(data);
  } catch (err) {
    console.error("[api/admin/dashboard GET] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to load admin dashboard." }, 500);
  }
}

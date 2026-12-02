import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getUserDashboardData } from "@/lib/dashboard-data";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  try {
    const data = await getUserDashboardData(auth.user.id, auth.user.fullName);
    return jsonNoStore(data);
  } catch (err) {
    console.error("[api/user/dashboard GET] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to load user dashboard." }, 500);
  }
}

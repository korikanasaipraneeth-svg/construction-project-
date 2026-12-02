import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "users:read_all" });
  if (!authCheck.ok) return authCheck.response;

  const sp = request.nextUrl.searchParams;
  const q = sanitizeText(sp.get("q") || "", 120);
  const status = sanitizeText(sp.get("status") || "ALL", 24);
  const role = sanitizeText(sp.get("role") || "ALL", 24);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR COALESCE(u.phone, '') ILIKE $${params.length})`
    );
  }
  if (status === "ACTIVE") {
    conditions.push("u.is_active = TRUE");
  } else if (status === "INACTIVE" || status === "SUSPENDED") {
    conditions.push("u.is_active = FALSE");
  }
  if (role && role !== "ALL") {
    params.push(role);
    conditions.push(`r.name = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query(
    `SELECT
       u.id, u.email, u.account_type, r.name AS role, u.full_name, u.phone,
       u.city, u.state, u.email_verified, u.is_active, u.mfa_enabled,
       u.failed_login_attempts, u.locked_until, u.last_login_at, u.created_at,
       cp.kyc_status, cp.residence_type, cp.property_interest,
       vp.company_name, vp.gstin, vp.compliance_status, vp.approval_status,
       (SELECT COUNT(*)::int FROM enquiries e WHERE e.user_id = u.id) AS enquiries_count,
       (SELECT COUNT(*)::int FROM appointments a WHERE a.user_id = u.id) AS appointments_count,
       (SELECT COUNT(*)::int FROM bookings b WHERE b.user_id = u.id) AS bookings_count,
       (SELECT COUNT(*)::int FROM support_queries sq WHERE sq.created_by = u.id) AS queries_count
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN customer_profiles cp ON cp.user_id = u.id
     LEFT JOIN vendor_profiles vp ON vp.user_id = u.id
     ${whereClause}
     ORDER BY u.created_at DESC
     LIMIT 200`,
    params
  );

  return jsonNoStore({ users: res.rows });
}

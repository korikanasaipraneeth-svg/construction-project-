import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;

  const sp = request.nextUrl.searchParams;
  const status = sanitizeText(sp.get("status") || "ALL", 24);
  const category = sanitizeText(sp.get("category") || "ALL", 60);
  const priority = sanitizeText(sp.get("priority") || "ALL", 16);
  const q = sanitizeText(sp.get("q") || "", 120);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status && status !== "ALL") {
    params.push(status);
    conditions.push(`sq.status = $${params.length}`);
  }
  if (category && category !== "ALL") {
    params.push(category);
    conditions.push(`sq.category = $${params.length}`);
  }
  if (priority && priority !== "ALL") {
    params.push(priority);
    conditions.push(`sq.priority = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(sq.query_code ILIKE $${params.length} OR sq.subject ILIKE $${params.length} OR u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [queriesRes, adminsRes] = await Promise.all([
    query(
      `SELECT sq.*,
              u.full_name AS creator_name, u.email AS creator_email, r.name AS creator_role,
              au.full_name AS assigned_to_name,
              p.title AS property_title, p.property_code,
              b.booking_code
       FROM support_queries sq
       JOIN users u ON u.id = sq.created_by
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN users au ON au.id = sq.assigned_to
       LEFT JOIN properties p ON p.id = sq.related_property_id
       LEFT JOIN bookings b ON b.id = sq.related_booking_id
       ${whereClause}
       ORDER BY
         CASE sq.priority WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'MEDIUM' THEN 3 ELSE 4 END,
         sq.updated_at DESC
       LIMIT 200`,
      params
    ),
    query(
      `SELECT u.id, u.full_name, u.email
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE r.name IN ('admin', 'advisor') AND u.is_active = TRUE
       ORDER BY u.full_name ASC`
    ),
  ]);

  return jsonNoStore({ queries: queriesRes.rows, assignees: adminsRes.rows });
}

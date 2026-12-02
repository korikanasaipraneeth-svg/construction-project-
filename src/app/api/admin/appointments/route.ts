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
  const date = sanitizeText(sp.get("date") || "", 16);
  const complaintsOnly = sp.get("complaints") === "true";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status && status !== "ALL") {
    params.push(status);
    conditions.push(`a.status = $${params.length}`);
  }
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    params.push(date);
    conditions.push(`a.scheduled_date = $${params.length}::date`);
  }
  if (complaintsOnly) {
    conditions.push(`a.has_complaint = TRUE`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query(
    `SELECT a.*, a.scheduled_date::text AS scheduled_date_text,
            p.title AS property_title, p.property_code, p.city,
            u.full_name AS buyer_name, u.email AS buyer_email,
            vu.full_name AS vendor_name, vp.company_name AS vendor_company
     FROM appointments a
     JOIN properties p ON p.id = a.property_id
     JOIN users u ON u.id = a.user_id
     JOIN users vu ON vu.id = a.vendor_id
     LEFT JOIN vendor_profiles vp ON vp.user_id = vu.id
     ${whereClause}
     ORDER BY a.scheduled_date DESC, a.created_at DESC
     LIMIT 200`,
    params
  );

  return jsonNoStore({ appointments: res.rows });
}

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
  const q = sanitizeText(sp.get("q") || "", 120);
  const status = sanitizeText(sp.get("status") || "ALL", 24);
  const unansweredOnly = sp.get("unanswered") === "true";
  const reportedOnly = sp.get("reported") === "true";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(e.enquiry_code ILIKE $${params.length} OR p.title ILIKE $${params.length} OR u.full_name ILIKE $${params.length} OR vu.full_name ILIKE $${params.length} OR vp.company_name ILIKE $${params.length})`
    );
  }
  if (status && status !== "ALL") {
    params.push(status);
    conditions.push(`e.status = $${params.length}`);
  }
  if (unansweredOnly) {
    conditions.push(`e.status = 'OPEN'`);
  }
  if (reportedOnly) {
    conditions.push(`e.is_reported = TRUE`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query(
    `SELECT e.id, e.enquiry_code, e.subject, e.status, e.is_reported, e.report_reason,
            e.last_response_at, e.last_response_preview, e.created_at, e.updated_at,
            p.id AS property_id, p.title AS property_title, p.property_code,
            u.id AS user_id, u.full_name AS buyer_name, u.email AS buyer_email,
            vu.id AS vendor_id, vu.full_name AS vendor_name, vp.company_name AS vendor_company,
            (SELECT COUNT(*)::int FROM enquiry_messages em WHERE em.enquiry_id = e.id) AS message_count,
            (SELECT COUNT(*)::int FROM enquiry_messages em WHERE em.enquiry_id = e.id AND em.sender_role = 'vendor') AS vendor_reply_count
     FROM enquiries e
     JOIN properties p ON p.id = e.property_id
     JOIN users u ON u.id = e.user_id
     JOIN users vu ON vu.id = e.vendor_id
     LEFT JOIN vendor_profiles vp ON vp.user_id = vu.id
     ${whereClause}
     ORDER BY e.updated_at DESC
     LIMIT 200`,
    params
  );

  return jsonNoStore({ enquiries: res.rows });
}

import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const status = sanitizeText(request.nextUrl.searchParams.get("status") || "", 24);
  const q = sanitizeText(request.nextUrl.searchParams.get("q") || "", 120);

  const conditions: string[] = ["l.vendor_id = $1"];
  const params: unknown[] = [auth.user.id];

  if (status && status !== "ALL") {
    params.push(status);
    conditions.push(`l.status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(l.lead_code ILIKE $${params.length} OR l.customer_name ILIKE $${params.length} OR p.title ILIKE $${params.length} OR e.enquiry_code ILIKE $${params.length})`
    );
  }

  const res = await query(
    `SELECT l.id, l.lead_code, l.enquiry_id, l.property_id, l.user_id,
            l.customer_name, l.customer_email, l.customer_phone,
            l.priority, l.status, l.follow_up_date, l.internal_notes, l.created_at, l.updated_at,
            p.title AS property_title, p.property_code,
            e.enquiry_code, e.subject AS enquiry_subject, e.status AS enquiry_status,
            e.last_response_at, e.last_response_preview
     FROM leads l
     JOIN properties p ON p.id = l.property_id
     LEFT JOIN enquiries e ON e.id = l.enquiry_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY l.updated_at DESC
     LIMIT 100`,
    params
  );

  return jsonNoStore({ leads: res.rows });
}

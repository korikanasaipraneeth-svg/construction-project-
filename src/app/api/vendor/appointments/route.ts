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
  const conditions: string[] = ["a.vendor_id = $1"];
  const params: unknown[] = [auth.user.id];

  if (status && status !== "ALL") {
    params.push(status);
    conditions.push(`a.status = $${params.length}`);
  }

  const res = await query(
    `SELECT a.*, a.scheduled_date::text AS scheduled_date_text, a.suggested_date::text AS suggested_date_text,
            p.title AS property_title, p.property_code, p.city, p.locality,
            u.full_name AS buyer_name, u.email AS buyer_email, u.phone AS buyer_phone
     FROM appointments a
     JOIN properties p ON p.id = a.property_id
     JOIN users u ON u.id = a.user_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY a.scheduled_date ASC, a.time_slot ASC
     LIMIT 100`,
    params
  );

  return jsonNoStore({ appointments: res.rows });
}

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
  const status = sanitizeText(sp.get("status") || "ALL", 32);
  const disputesOnly = sp.get("disputes") === "true";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(b.booking_code ILIKE $${params.length} OR p.title ILIKE $${params.length} OR u.full_name ILIKE $${params.length} OR vp.company_name ILIKE $${params.length})`
    );
  }
  if (status && status !== "ALL") {
    params.push(status);
    conditions.push(`b.status = $${params.length}`);
  }
  if (disputesOnly) {
    conditions.push(`b.dispute_flag = TRUE`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query(
    `SELECT b.*,
            p.title AS property_title, p.property_code, p.city, p.status AS property_status,
            u.full_name AS buyer_name, u.email AS buyer_email,
            vu.full_name AS vendor_name, vp.company_name AS vendor_company
     FROM bookings b
     JOIN properties p ON p.id = b.property_id
     JOIN users u ON u.id = b.user_id
     JOIN users vu ON vu.id = b.vendor_id
     LEFT JOIN vendor_profiles vp ON vp.user_id = vu.id
     ${whereClause}
     ORDER BY b.created_at DESC
     LIMIT 200`,
    params
  );

  return jsonNoStore({ bookings: res.rows });
}

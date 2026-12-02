import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const res = await query(
    `SELECT b.*, p.title AS property_title, p.property_code, p.category, p.city, p.locality,
            p.listing_purpose, p.status AS property_status,
            u.full_name AS buyer_name, u.email AS buyer_email, u.phone AS buyer_phone
     FROM bookings b
     JOIN properties p ON p.id = b.property_id
     JOIN users u ON u.id = b.user_id
     WHERE b.vendor_id = $1
     ORDER BY b.created_at DESC
     LIMIT 100`,
    [auth.user.id]
  );

  return jsonNoStore({ bookings: res.rows });
}

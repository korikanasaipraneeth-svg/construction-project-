import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { bookingCreateSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const res = await query(
    `SELECT b.id, b.booking_code, b.property_id, b.vendor_id, b.booking_amount, b.token_amount,
            b.status, b.payment_status, b.buyer_notes, b.vendor_notes, b.cancellation_reason,
            b.receipt_number, b.documents_json, b.created_at, b.updated_at,
            p.title AS property_title, p.property_code, p.category, p.city, p.locality, p.total_price,
            p.status AS property_status,
            u.full_name AS vendor_name, vp.company_name AS vendor_company
     FROM bookings b
     JOIN properties p ON p.id = b.property_id
     JOIN users u ON u.id = b.vendor_id
     LEFT JOIN vendor_profiles vp ON vp.user_id = b.vendor_id
     WHERE b.user_id = $1
     ORDER BY b.created_at DESC
     LIMIT 100`,
    [auth.user.id]
  );

  return jsonNoStore({ bookings: res.rows });
}

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = bookingCreateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid booking payload." },
      422
    );
  }

  const input = validated.data;

  // Property MUST be PUBLISHED and vendor APPROVED
  const propRes = await query<{
    id: string;
    vendor_id: string;
    title: string;
    total_price: string;
    status: string;
  }>(
    `SELECT p.id, p.vendor_id, p.title, p.total_price, p.status
     FROM properties p
     JOIN users u ON u.id = p.vendor_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE p.id = $1 AND p.deleted_at IS NULL
       AND p.status = 'PUBLISHED'
       AND vp.approval_status = 'APPROVED' AND u.is_active = TRUE
     LIMIT 1`,
    [input.propertyId]
  );

  if (propRes.rowCount === 0) {
    return jsonNoStore({ error: "Property is not available for booking requests." }, 404);
  }

  const prop = propRes.rows[0];

  // Prevent duplicate active booking request by same user on same property
  const dup = await query(
    `SELECT 1 FROM bookings
     WHERE user_id = $1 AND property_id = $2
       AND status NOT IN ('CANCELLED', 'REFUND_PROCESSING')
     LIMIT 1`,
    [auth.user.id, prop.id]
  );
  if ((dup.rowCount || 0) > 0) {
    return jsonNoStore(
      { error: "You already have an active booking request for this property." },
      409
    );
  }

  const bookingCode = `BKG-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const bookingAmount = input.bookingAmount ?? Number(prop.total_price);

  // IMPORTANT: Property is NOT marked SOLD merely because a booking request is submitted.
  const ins = await query<{ id: string; booking_code: string }>(
    `INSERT INTO bookings (
      booking_code, property_id, user_id, vendor_id, booking_amount, token_amount,
      status, payment_status, buyer_notes
    ) VALUES ($1,$2,$3,$4,$5,$6,'REQUESTED','NOT_APPLICABLE',$7)
    RETURNING id, booking_code`,
    [
      bookingCode,
      prop.id,
      auth.user.id,
      prop.vendor_id,
      bookingAmount,
      input.tokenAmount ?? null,
      input.buyerNotes ? sanitizeText(input.buyerNotes, 1500) : null,
    ]
  );

  await createNotification({
    userId: prop.vendor_id,
    title: `New Booking Request: ${ins.rows[0].booking_code}`,
    message: `${auth.user.fullName} submitted a booking request for "${prop.title}".`,
    type: "booking",
    linkUrl: "/dashboard/vendor/bookings",
  });

  await createNotification({
    userId: auth.user.id,
    title: `Booking Request Submitted: ${ins.rows[0].booking_code}`,
    message: `Your booking request for "${prop.title}" has been sent to the property owner for review.`,
    type: "booking",
    linkUrl: "/dashboard/user/bookings",
  });

  return jsonNoStore({ booking: ins.rows[0] }, 201);
}

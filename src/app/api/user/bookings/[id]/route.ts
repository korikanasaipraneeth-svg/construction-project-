import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { bookingUpdateSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid booking ID." }, 400);

  const bRes = await query<{
    id: string;
    user_id: string;
    vendor_id: string;
    booking_code: string;
    status: string;
    payment_status: string;
  }>(
    `SELECT id, user_id, vendor_id, booking_code, status, payment_status
     FROM bookings WHERE id = $1 LIMIT 1`,
    [id]
  );

  if (bRes.rowCount === 0) return jsonNoStore({ error: "Booking not found." }, 404);
  const booking = bRes.rows[0];
  if (booking.user_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = bookingUpdateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid update." }, 422);
  }

  const input = validated.data;
  // Buyers cannot arbitrarily mark bookings as COMPLETED or PAID!
  if (input.status && !["CANCELLED", "REFUND_PROCESSING"].includes(input.status)) {
    return jsonNoStore({ error: "Buyers can only request cancellation or refund." }, 403);
  }

  const nextStatus =
    input.status === "CANCELLED" && booking.payment_status === "PAID"
      ? "REFUND_PROCESSING"
      : input.status || booking.status;

  await query(
    `UPDATE bookings
     SET status = $2,
         cancellation_reason = COALESCE($3, cancellation_reason),
         dispute_flag = COALESCE($4, dispute_flag),
         dispute_notes = COALESCE($5, dispute_notes)
     WHERE id = $1 AND user_id = $6`,
    [
      id,
      nextStatus,
      input.cancellationReason ? sanitizeText(input.cancellationReason, 1000) : null,
      input.disputeFlag ?? null,
      input.disputeNotes ? sanitizeText(input.disputeNotes, 1500) : null,
      auth.user.id,
    ]
  );

  await createNotification({
    userId: booking.vendor_id,
    title: `Booking Update: ${booking.booking_code}`,
    message: `${auth.user.fullName} updated booking status to ${nextStatus}.`,
    type: "booking",
    linkUrl: "/dashboard/vendor/bookings",
  });

  return jsonNoStore({ updated: true, status: nextStatus });
}

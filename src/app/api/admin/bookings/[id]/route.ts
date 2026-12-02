import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { bookingUpdateSchema } from "@/lib/validation";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid booking ID." }, 400);

  const bRes = await query<{ id: string; user_id: string; vendor_id: string; booking_code: string }>(
    `SELECT id, user_id, vendor_id, booking_code FROM bookings WHERE id = $1 LIMIT 1`,
    [id]
  );
  if (bRes.rowCount === 0) return jsonNoStore({ error: "Booking not found." }, 404);
  const booking = bRes.rows[0];

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = bookingUpdateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid booking update." }, 422);
  }

  const input = validated.data;
  await query(
    `UPDATE bookings
     SET status = COALESCE($2, status),
         payment_status = COALESCE($3, payment_status),
         dispute_flag = COALESCE($4, dispute_flag),
         dispute_notes = COALESCE($5, dispute_notes),
         cancellation_reason = COALESCE($6, cancellation_reason)
     WHERE id = $1`,
    [
      id,
      input.status ?? null,
      input.paymentStatus ?? null,
      input.disputeFlag ?? null,
      input.disputeNotes !== undefined ? sanitizeText(input.disputeNotes, 1500) : null,
      input.cancellationReason ? sanitizeText(input.cancellationReason, 1000) : null,
    ]
  );

  await createNotification({
    userId: booking.user_id,
    title: `Booking Admin Update: ${booking.booking_code}`,
    message: `Platform administration updated booking ${booking.booking_code}.`,
    type: "booking",
    linkUrl: "/dashboard/user/bookings",
  });

  await logSecurityEvent({
    eventType: "admin_booking_updated",
    severity: "warning",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "bookings",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: input,
  });

  return jsonNoStore({ updated: true });
}

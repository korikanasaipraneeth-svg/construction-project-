import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { bookingUpdateSchema } from "@/lib/validation";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";
import { logSecurityEvent } from "@/lib/audit";
import { sendTemplatedEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid booking ID." }, 400);

  const bRes = await query<{
    id: string;
    vendor_id: string;
    user_id: string;
    buyer_email: string;
    buyer_name: string;
    property_id: string;
    property_title: string;
    booking_code: string;
    booking_amount: string;
    status: string;
    payment_status: string;
    receipt_number: string | null;
    listing_purpose: string;
  }>(
    `SELECT b.id, b.vendor_id, b.user_id, u.email AS buyer_email, u.full_name AS buyer_name,
            b.property_id, p.title AS property_title, b.booking_code, b.booking_amount,
            b.status, b.payment_status, b.receipt_number, p.listing_purpose
     FROM bookings b
     JOIN users u ON u.id = b.user_id
     JOIN properties p ON p.id = b.property_id
     WHERE b.id = $1 LIMIT 1`,
    [id]
  );
  if (bRes.rowCount === 0) return jsonNoStore({ error: "Booking not found." }, 404);
  const booking = bRes.rows[0];
  if (booking.vendor_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = bookingUpdateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid update." }, 422);
  }

  const input = validated.data;

  if (
    input.status &&
    input.status !== booking.status &&
    (booking.status === "CANCELLED" || booking.status === "COMPLETED")
  ) {
    return jsonNoStore(
      { error: `Booking is already ${booking.status.toLowerCase()} and cannot be transitioned.` },
      409
    );
  }

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE bookings
       SET status = COALESCE($2, status),
           payment_status = COALESCE($3, payment_status),
           vendor_notes = COALESCE($4, vendor_notes),
           cancellation_reason = COALESCE($5, cancellation_reason),
           receipt_number = COALESCE($6, receipt_number)
       WHERE id = $1 AND vendor_id = $7`,
      [
        id,
        input.status ?? null,
        input.paymentStatus ?? null,
        input.vendorNotes !== undefined ? sanitizeText(input.vendorNotes, 1500) : null,
        input.cancellationReason ? sanitizeText(input.cancellationReason, 1000) : null,
        input.receiptNumber ? sanitizeText(input.receiptNumber, 64) : null,
        auth.user.id,
      ]
    );

    if (input.status === "CONFIRMED" || input.status === "DOCUMENTATION") {
      await client.query(
        `UPDATE properties SET status = 'RESERVED' WHERE id = $1 AND status = 'PUBLISHED'`,
        [booking.property_id]
      );
    } else if (input.status === "COMPLETED") {
      const finalPropStatus =
        booking.listing_purpose === "RENT" || booking.listing_purpose === "LEASE"
          ? "RENTED"
          : "SOLD";
      await client.query(`UPDATE properties SET status = $2 WHERE id = $1`, [
        booking.property_id,
        finalPropStatus,
      ]);
    }
  });

  await createNotification({
    userId: booking.user_id,
    title: `Booking Status Updated: ${booking.booking_code}`,
    message: `Your booking status is now ${input.status || booking.status}.`,
    type: "booking",
    linkUrl: "/dashboard/user/bookings",
  });

  const nextStatus = input.status || booking.status;
  const nextPaymentStatus = input.paymentStatus || booking.payment_status;
  const formattedAmount = `INR ${Number(booking.booking_amount || 0).toLocaleString("en-IN")}`;
  const receipt = input.receiptNumber || booking.receipt_number || booking.booking_code;

  if (nextPaymentStatus === "PAID" || nextPaymentStatus === "PARTIAL") {
    void sendTemplatedEmail({
      to: booking.buyer_email,
      template: "payment_confirmation",
      payload: {
        fullName: booking.buyer_name,
        receiptNumber: receipt,
        bookingCode: booking.booking_code,
        projectTitle: booking.property_title,
        amountFormatted: formattedAmount,
        paymentStatus: nextPaymentStatus,
        portalPath: "/dashboard/user/bookings",
      },
    }).catch(() => {});
  } else if (nextStatus === "PAYMENT_PENDING") {
    void sendTemplatedEmail({
      to: booking.buyer_email,
      template: "invoice_notification",
      payload: {
        fullName: booking.buyer_name,
        invoiceNumber: booking.booking_code,
        projectTitle: booking.property_title,
        amountFormatted: formattedAmount,
        statusLabel: nextPaymentStatus,
        portalPath: "/dashboard/user/bookings",
      },
    }).catch(() => {});
  } else {
    void sendTemplatedEmail({
      to: booking.buyer_email,
      template: "project_notification",
      payload: {
        fullName: booking.buyer_name,
        projectTitle: booking.property_title,
        referenceCode: booking.booking_code,
        statusLabel: nextStatus,
        summary: `Your booking (${booking.booking_code}) status is now ${nextStatus}.`,
        portalPath: "/dashboard/user/bookings",
      },
    }).catch(() => {});
  }

  await logSecurityEvent({
    eventType: "vendor_booking_updated",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "bookings",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { status: input.status, paymentStatus: input.paymentStatus },
  });

  return jsonNoStore({ updated: true, status: input.status || booking.status });
}

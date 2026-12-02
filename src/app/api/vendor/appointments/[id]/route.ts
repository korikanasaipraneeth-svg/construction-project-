import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { appointmentActionSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";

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
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid appointment ID." }, 400);

  const aptRes = await query<{
    id: string;
    vendor_id: string;
    user_id: string;
    property_id: string;
    appointment_code: string;
    scheduled_date: string;
    time_slot: string;
    status: string;
  }>(
    `SELECT id, vendor_id, user_id, property_id, appointment_code, scheduled_date::text, time_slot, status
     FROM appointments WHERE id = $1 LIMIT 1`,
    [id]
  );

  if (aptRes.rowCount === 0) return jsonNoStore({ error: "Appointment not found." }, 404);
  const apt = aptRes.rows[0];
  if (apt.vendor_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = appointmentActionSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid action." }, 422);
  }

  const input = validated.data;
  const note = input.note ? sanitizeText(input.note, 1000) : null;

  if (input.action === "CONFIRM") {
    const result = await withTransaction(async (client) => {
      const conflict = await client.query(
        `SELECT 1 FROM appointments
         WHERE id <> $1 AND vendor_id = $2
           AND scheduled_date = $3::date AND time_slot = $4
           AND status IN ('CONFIRMED', 'RESCHEDULED')
         LIMIT 1`,
        [id, auth.user.id, apt.scheduled_date, apt.time_slot]
      );
      if ((conflict.rowCount || 0) > 0) return { conflict: true as const };

      await client.query(
        `UPDATE appointments SET status = 'CONFIRMED', vendor_response_note = COALESCE($2, vendor_response_note)
         WHERE id = $1 AND vendor_id = $3`,
        [id, note, auth.user.id]
      );
      return { conflict: false as const };
    });

    if (result.conflict) {
      return jsonNoStore(
        { error: "You already have another confirmed site visit in this exact time slot." },
        409
      );
    }

    await createNotification({
      userId: apt.user_id,
      title: `Site Visit Confirmed: ${apt.appointment_code}`,
      message: `Your site visit on ${apt.scheduled_date} (${apt.time_slot}) has been confirmed.`,
      type: "appointment",
      linkUrl: "/dashboard/user/appointments",
    });
    return jsonNoStore({ updated: true, status: "CONFIRMED" });
  }

  if (input.action === "REJECT") {
    if (!note) {
      return jsonNoStore({ error: "Please provide a reason when rejecting an appointment." }, 422);
    }
    await query(
      `UPDATE appointments SET status = 'CANCELLED', cancelled_by = $2, cancel_reason = $3, vendor_response_note = $3
       WHERE id = $1 AND vendor_id = $2`,
      [id, auth.user.id, note]
    );
    await createNotification({
      userId: apt.user_id,
      title: `Site Visit Declined: ${apt.appointment_code}`,
      message: `Vendor declined visit request: ${note}`,
      type: "appointment",
      linkUrl: "/dashboard/user/appointments",
    });
    return jsonNoStore({ updated: true, status: "CANCELLED" });
  }

  if (input.action === "RESCHEDULE") {
    if (!input.scheduledDate || !input.timeSlot) {
      return jsonNoStore({ error: "Suggested date and time slot are required." }, 422);
    }
    const cleanSlot = sanitizeText(input.timeSlot, 40);
    const conflict = await query(
      `SELECT 1 FROM appointments
       WHERE id <> $1 AND ((property_id = $2) OR (vendor_id = $3 AND status IN ('CONFIRMED', 'RESCHEDULED')))
         AND scheduled_date = $4::date AND time_slot = $5
         AND status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED')
       LIMIT 1`,
      [id, apt.property_id, auth.user.id, input.scheduledDate, cleanSlot]
    );
    if ((conflict.rowCount || 0) > 0) {
      return jsonNoStore({ error: "Suggested slot conflicts with an existing booking." }, 409);
    }

    await query(
      `UPDATE appointments
       SET status = 'RESCHEDULED',
           suggested_date = $2::date,
           suggested_time_slot = $3,
           scheduled_date = $2::date,
           time_slot = $3,
           vendor_response_note = COALESCE($4, vendor_response_note)
       WHERE id = $1 AND vendor_id = $5`,
      [id, input.scheduledDate, cleanSlot, note, auth.user.id]
    );
    await createNotification({
      userId: apt.user_id,
      title: `Alternative Visit Slot Suggested: ${apt.appointment_code}`,
      message: `Vendor suggested ${input.scheduledDate} (${cleanSlot}). ${note || ""}`,
      type: "appointment",
      linkUrl: "/dashboard/user/appointments",
    });
    return jsonNoStore({ updated: true, status: "RESCHEDULED" });
  }

  if (input.action === "COMPLETE" || input.action === "NO_SHOW") {
    const nextStatus = input.action === "COMPLETE" ? "COMPLETED" : "NO_SHOW";
    await query(
      `UPDATE appointments SET status = $2, vendor_response_note = COALESCE($3, vendor_response_note)
       WHERE id = $1 AND vendor_id = $4`,
      [id, nextStatus, note, auth.user.id]
    );
    await createNotification({
      userId: apt.user_id,
      title: `Site Visit Updated: ${apt.appointment_code}`,
      message: `Your site visit status is now ${nextStatus}.`,
      type: "appointment",
      linkUrl: "/dashboard/user/appointments",
    });
    return jsonNoStore({ updated: true, status: nextStatus });
  }

  return jsonNoStore({ error: "Unsupported vendor appointment action." }, 400);
}

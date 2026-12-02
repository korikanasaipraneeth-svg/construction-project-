import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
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
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid appointment ID." }, 400);

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = appointmentActionSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid action." }, 422);
  }

  const input = validated.data;
  if (!["RESCHEDULE", "CANCEL", "COMPLAINT"].includes(input.action)) {
    return jsonNoStore({ error: "Buyers can only reschedule, cancel, or report an appointment." }, 400);
  }

  const aptRes = await query<{
    id: string;
    user_id: string;
    vendor_id: string;
    property_id: string;
    appointment_code: string;
    status: string;
  }>(
    `SELECT id, user_id, vendor_id, property_id, appointment_code, status
     FROM appointments WHERE id = $1 LIMIT 1`,
    [id]
  );

  if (aptRes.rowCount === 0) return jsonNoStore({ error: "Appointment not found." }, 404);
  const apt = aptRes.rows[0];
  if (apt.user_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);

  if (input.action === "RESCHEDULE") {
    if (!input.scheduledDate || !input.timeSlot) {
      return jsonNoStore({ error: "New date and time slot are required to reschedule." }, 422);
    }
    const today = new Date().toISOString().slice(0, 10);
    if (input.scheduledDate < today) {
      return jsonNoStore({ error: "Rescheduled date cannot be in the past." }, 422);
    }

    try {
      const result = await withTransaction(async (client) => {
        const conflict = await client.query(
          `SELECT 1 FROM appointments
           WHERE id <> $1
             AND ((property_id = $2) OR (vendor_id = $3 AND status IN ('CONFIRMED', 'RESCHEDULED')))
             AND scheduled_date = $4::date AND time_slot = $5
             AND status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED')
           LIMIT 1`,
          [id, apt.property_id, apt.vendor_id, input.scheduledDate, sanitizeText(input.timeSlot!, 40)]
        );
        if ((conflict.rowCount || 0) > 0) return { conflict: true as const };

        await client.query(
          `UPDATE appointments
           SET scheduled_date = $2::date, time_slot = $3, status = 'RESCHEDULED',
               visit_message = COALESCE($4, visit_message)
           WHERE id = $1 AND user_id = $5`,
          [
            id,
            input.scheduledDate,
            sanitizeText(input.timeSlot!, 40),
            input.note ? sanitizeText(input.note, 1000) : null,
            auth.user.id,
          ]
        );
        return { conflict: false as const };
      });

      if (result.conflict) {
        return jsonNoStore({ error: "Selected time slot is unavailable." }, 409);
      }

      await createNotification({
        userId: apt.vendor_id,
        title: `Appointment Rescheduled: ${apt.appointment_code}`,
        message: `${auth.user.fullName} rescheduled visit to ${input.scheduledDate} (${input.timeSlot}).`,
        type: "appointment",
        linkUrl: "/dashboard/vendor/appointments",
      });

      return jsonNoStore({ updated: true, status: "RESCHEDULED" });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "23505") {
        return jsonNoStore({ error: "Selected time slot is unavailable." }, 409);
      }
      throw err;
    }
  }

  if (input.action === "CANCEL") {
    await query(
      `UPDATE appointments
       SET status = 'CANCELLED', cancelled_by = $2, cancel_reason = $3
       WHERE id = $1 AND user_id = $2`,
      [id, auth.user.id, input.note ? sanitizeText(input.note, 1000) : "Cancelled by buyer"]
    );
    await createNotification({
      userId: apt.vendor_id,
      title: `Appointment Cancelled: ${apt.appointment_code}`,
      message: `${auth.user.fullName} cancelled the scheduled site visit.`,
      type: "appointment",
      linkUrl: "/dashboard/vendor/appointments",
    });
    return jsonNoStore({ updated: true, status: "CANCELLED" });
  }

  await query(
    `UPDATE appointments SET has_complaint = TRUE, complaint_note = $2 WHERE id = $1 AND user_id = $3`,
    [id, sanitizeText(input.note || "Issue reported by buyer", 1000), auth.user.id]
  );
  return jsonNoStore({ updated: true, hasComplaint: true });
}

import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { appointmentCreateSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const res = await query(
    `SELECT a.id, a.appointment_code, a.property_id, a.vendor_id,
            a.scheduled_date::text, a.time_slot, a.visit_message, a.status,
            a.vendor_response_note, a.suggested_date::text, a.suggested_time_slot,
            a.cancel_reason, a.created_at, a.updated_at,
            p.title AS property_title, p.property_code, p.city, p.locality,
            u.full_name AS vendor_name, vp.company_name AS vendor_company
     FROM appointments a
     JOIN properties p ON p.id = a.property_id
     JOIN users u ON u.id = a.vendor_id
     LEFT JOIN vendor_profiles vp ON vp.user_id = a.vendor_id
     WHERE a.user_id = $1
     ORDER BY a.scheduled_date DESC, a.created_at DESC
     LIMIT 100`,
    [auth.user.id]
  );

  return jsonNoStore({ appointments: res.rows });
}

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = appointmentCreateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid appointment request." },
      422
    );
  }

  const input = validated.data;
  const today = new Date().toISOString().slice(0, 10);
  if (input.scheduledDate < today) {
    return jsonNoStore({ error: "Appointment date cannot be in the past." }, 422);
  }

  const propRes = await query<{ id: string; vendor_id: string; title: string }>(
    `SELECT p.id, p.vendor_id, p.title
     FROM properties p
     JOIN users u ON u.id = p.vendor_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE p.id = $1 AND p.deleted_at IS NULL
       AND p.status IN ('PUBLISHED', 'RESERVED')
       AND vp.approval_status = 'APPROVED' AND u.is_active = TRUE
     LIMIT 1`,
    [input.propertyId]
  );

  if (propRes.rowCount === 0) {
    return jsonNoStore({ error: "Property is not available for site visits." }, 404);
  }

  const prop = propRes.rows[0];
  const code = `APT-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  try {
    const created = await withTransaction(async (client) => {
      // Check double-booking for same property + date + slot OR vendor confirmed slot
      const conflict = await client.query(
        `SELECT 1 FROM appointments
         WHERE ((property_id = $1) OR (vendor_id = $2 AND status IN ('CONFIRMED', 'RESCHEDULED')))
           AND scheduled_date = $3::date
           AND time_slot = $4
           AND status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED')
         LIMIT 1`,
        [prop.id, prop.vendor_id, input.scheduledDate, sanitizeText(input.timeSlot, 40)]
      );
      if ((conflict.rowCount || 0) > 0) {
        return { conflict: true as const };
      }

      const ins = await client.query<{ id: string; appointment_code: string }>(
        `INSERT INTO appointments (
          appointment_code, property_id, user_id, vendor_id, scheduled_date, time_slot, visit_message, status
        ) VALUES ($1,$2,$3,$4,$5::date,$6,$7,'REQUESTED')
        RETURNING id, appointment_code`,
        [
          code,
          prop.id,
          auth.user.id,
          prop.vendor_id,
          input.scheduledDate,
          sanitizeText(input.timeSlot, 40),
          input.visitMessage ? sanitizeText(input.visitMessage, 1500) : null,
        ]
      );

      return { conflict: false as const, appointment: ins.rows[0] };
    });

    if (created.conflict) {
      return jsonNoStore(
        { error: "This time slot is already booked. Please choose an alternate date or time slot." },
        409
      );
    }

    await createNotification({
      userId: prop.vendor_id,
      title: `New Site Visit Request: ${created.appointment.appointment_code}`,
      message: `${auth.user.fullName} requested a site visit for "${prop.title}" on ${input.scheduledDate} (${input.timeSlot}).`,
      type: "appointment",
      linkUrl: "/dashboard/vendor/appointments",
    });

    return jsonNoStore({ appointment: created.appointment }, 201);
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === "23505") {
      return jsonNoStore({ error: "Selected time slot is no longer available." }, 409);
    }
    console.error("[api/user/appointments POST] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to schedule appointment." }, 500);
  }
}

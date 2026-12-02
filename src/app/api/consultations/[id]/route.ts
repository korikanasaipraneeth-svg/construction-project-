import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { consultationUpdateSchema } from "@/lib/validation";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent } from "@/lib/security";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, {
    requiredPermission: "consultations:manage",
  });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid consultation identifier." }, 400);
  }

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = consultationUpdateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid update payload." },
      422
    );
  }

  const { status, assignedAdvisorId } = validated.data;
  if (!status && assignedAdvisorId === undefined) {
    return jsonNoStore({ error: "No update fields provided." }, 400);
  }

  try {
    const res = await query(
      `UPDATE consultations
       SET status = COALESCE($2, status),
           assigned_advisor_id = CASE WHEN $3::boolean THEN $4 ELSE assigned_advisor_id END
       WHERE id = $1
       RETURNING id, reference_code, status, assigned_advisor_id, updated_at`,
      [id, status || null, assignedAdvisorId !== undefined, assignedAdvisorId ?? null]
    );

    if (res.rowCount === 0) {
      return jsonNoStore({ error: "Consultation not found." }, 404);
    }

    await logSecurityEvent({
      eventType: "consultation_updated",
      severity: "info",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: "consultations",
      targetId: id,
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
      status: "success",
      metadata: { status },
    });

    return jsonNoStore({ consultation: res.rows[0] });
  } catch (err) {
    console.error("[api/consultations PATCH] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to update consultation." }, 500);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid consultation identifier." }, 400);
  }

  try {
    const existing = await query<{ id: string; user_id: string | null }>(
      `SELECT id, user_id FROM consultations WHERE id = $1`,
      [id]
    );
    if (existing.rowCount === 0) {
      return jsonNoStore({ error: "Consultation not found." }, 404);
    }

    const row = existing.rows[0];
    const isManager = auth.user.permissions.includes("consultations:manage");
    if (!isManager && row.user_id !== auth.user.id) {
      await logSecurityEvent({
        eventType: "idor_attempt_blocked",
        severity: "warning",
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        targetResource: "consultations",
        targetId: id,
        ipAddress: getClientIp(request),
        userAgent: getUserAgent(request),
        status: "blocked",
      });
      return jsonNoStore({ error: "Forbidden." }, 403);
    }

    await query(`DELETE FROM consultations WHERE id = $1`, [id]);

    await logSecurityEvent({
      eventType: "consultation_deleted",
      severity: "info",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: "consultations",
      targetId: id,
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
      status: "success",
    });

    return jsonNoStore({ deleted: true, id });
  } catch (err) {
    console.error("[api/consultations DELETE] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to delete consultation." }, 500);
  }
}

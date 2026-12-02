import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { queryMessageSchema, queryUpdateSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid query ID." }, 400);

  const [qRes, msgsRes] = await Promise.all([
    query(
      `SELECT sq.*, u.full_name AS creator_name, u.email AS creator_email, r.name AS creator_role,
              au.full_name AS assigned_to_name, p.title AS property_title, b.booking_code
       FROM support_queries sq
       JOIN users u ON u.id = sq.created_by
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN users au ON au.id = sq.assigned_to
       LEFT JOIN properties p ON p.id = sq.related_property_id
       LEFT JOIN bookings b ON b.id = sq.related_booking_id
       WHERE sq.id = $1 LIMIT 1`,
      [id]
    ),
    query(
      `SELECT qm.*, u.full_name AS sender_name
       FROM query_messages qm
       JOIN users u ON u.id = qm.sender_id
       WHERE qm.query_id = $1
       ORDER BY qm.created_at ASC`,
      [id]
    ),
  ]);

  if (qRes.rowCount === 0) return jsonNoStore({ error: "Query not found." }, 404);
  return jsonNoStore({ query: qRes.rows[0], messages: msgsRes.rows });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid query ID." }, 400);

  const qRes = await query<{ created_by: string; query_code: string }>(
    `SELECT created_by, query_code FROM support_queries WHERE id = $1 LIMIT 1`,
    [id]
  );
  if (qRes.rowCount === 0) return jsonNoStore({ error: "Query not found." }, 404);

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = queryUpdateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid update." }, 422);
  }

  const input = validated.data;
  await query(
    `UPDATE support_queries
     SET status = COALESCE($2::varchar, status),
         priority = COALESCE($3::varchar, priority),
         assigned_to = CASE WHEN $4::boolean THEN $5::uuid ELSE assigned_to END,
         internal_notes = COALESCE($6::text, internal_notes),
         resolution_details = COALESCE($7::text, resolution_details),
         resolved_at = CASE WHEN $2::text = 'RESOLVED' THEN NOW() ELSE resolved_at END,
         closed_at = CASE WHEN $2::text = 'CLOSED' THEN NOW() ELSE closed_at END
     WHERE id = $1::uuid`,
    [
      id,
      input.status ?? null,
      input.priority ?? null,
      input.assignedTo !== undefined,
      input.assignedTo ?? null,
      input.internalNotes !== undefined ? sanitizeText(input.internalNotes, 4000) : null,
      input.resolutionDetails !== undefined ? sanitizeText(input.resolutionDetails, 4000) : null,
    ]
  );

  if (input.status) {
    await createNotification({
      userId: qRes.rows[0].created_by,
      title: `Support Query Updated: ${qRes.rows[0].query_code}`,
      message: `Your support query status is now ${input.status}. ${input.resolutionDetails ? sanitizeText(input.resolutionDetails, 120) : ""}`,
      type: "query",
    });
  }

  return jsonNoStore({ updated: true });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid query ID." }, 400);

  const qRes = await query<{ created_by: string; query_code: string }>(
    `SELECT created_by, query_code FROM support_queries WHERE id = $1 LIMIT 1`,
    [id]
  );
  if (qRes.rowCount === 0) return jsonNoStore({ error: "Query not found." }, 404);

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = queryMessageSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid message." }, 422);
  }

  const cleanMsg = sanitizeText(validated.data.message, 3000);
  const msgRes = await query(
    `INSERT INTO query_messages (query_id, sender_id, sender_role, message, is_internal)
     VALUES ($1, $2, 'admin', $3, $4)
     RETURNING id, sender_id, sender_role, message, is_internal, created_at`,
    [id, auth.user.id, cleanMsg, validated.data.isInternal]
  );

  await query(`UPDATE support_queries SET updated_at = NOW() WHERE id = $1`, [id]);

  if (!validated.data.isInternal) {
    await createNotification({
      userId: qRes.rows[0].created_by,
      title: `Admin Response on ${qRes.rows[0].query_code}`,
      message: cleanMsg.slice(0, 140),
      type: "query",
    });
  }

  return jsonNoStore({ message: msgRes.rows[0] }, 201);
}

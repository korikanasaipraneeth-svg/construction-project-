import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { queryMessageSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { requiredPermission: "queries:use" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid query ID." }, 400);

  const qRes = await query<{ created_by: string; [key: string]: unknown }>(
    `SELECT sq.*, p.title AS property_title, b.booking_code
     FROM support_queries sq
     LEFT JOIN properties p ON p.id = sq.related_property_id
     LEFT JOIN bookings b ON b.id = sq.related_booking_id
     WHERE sq.id = $1 LIMIT 1`,
    [id]
  );
  if (qRes.rowCount === 0) return jsonNoStore({ error: "Query not found." }, 404);
  if (qRes.rows[0].created_by !== auth.user.id && auth.user.role !== "admin") {
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  const msgs = await query(
    `SELECT qm.id, qm.sender_id, qm.sender_role, qm.message, qm.created_at, u.full_name AS sender_name
     FROM query_messages qm
     JOIN users u ON u.id = qm.sender_id
     WHERE qm.query_id = $1 AND qm.is_internal = FALSE
     ORDER BY qm.created_at ASC`,
    [id]
  );

  return jsonNoStore({ query: qRes.rows[0], messages: msgs.rows });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { requiredPermission: "queries:use" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid query ID." }, 400);

  const qRes = await query<{ created_by: string }>(
    `SELECT created_by FROM support_queries WHERE id = $1 LIMIT 1`,
    [id]
  );
  if (qRes.rowCount === 0) return jsonNoStore({ error: "Query not found." }, 404);
  if (qRes.rows[0].created_by !== auth.user.id && auth.user.role !== "admin") {
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = queryMessageSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid message." }, 422);
  }

  const msgRes = await query(
    `INSERT INTO query_messages (query_id, sender_id, sender_role, message, is_internal)
     VALUES ($1, $2, $3, $4, FALSE)
     RETURNING id, sender_id, sender_role, message, created_at`,
    [id, auth.user.id, auth.user.role, sanitizeText(validated.data.message, 3000)]
  );

  await query(`UPDATE support_queries SET updated_at = NOW() WHERE id = $1`, [id]);

  return jsonNoStore({ message: msgRes.rows[0] }, 201);
}

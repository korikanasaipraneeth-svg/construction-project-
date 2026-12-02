import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { queryCreateSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";
import { notifyAdmins } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "queries:use" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const res = await query(
    `SELECT sq.id, sq.query_code, sq.category, sq.subject, sq.description, sq.priority, sq.status,
            sq.related_property_id, p.title AS property_title,
            sq.related_booking_id, b.booking_code,
            sq.resolution_details, sq.created_at, sq.updated_at
     FROM support_queries sq
     LEFT JOIN properties p ON p.id = sq.related_property_id
     LEFT JOIN bookings b ON b.id = sq.related_booking_id
     WHERE sq.created_by = $1
     ORDER BY sq.created_at DESC
     LIMIT 100`,
    [auth.user.id]
  );

  return jsonNoStore({ queries: res.rows });
}

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "queries:use" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 24 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = queryCreateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid support query payload." },
      422
    );
  }

  const input = validated.data;
  const queryCode = `QRY-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  const created = await withTransaction(async (client) => {
    const qRes = await client.query<{ id: string; query_code: string }>(
      `INSERT INTO support_queries (
        query_code, created_by, category, related_property_id, related_booking_id,
        subject, description, attachments, priority, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,'OPEN')
      RETURNING id, query_code`,
      [
        queryCode,
        auth.user.id,
        input.category,
        input.relatedPropertyId || null,
        input.relatedBookingId || null,
        sanitizeText(input.subject, 200),
        sanitizeText(input.description, 4000),
        JSON.stringify(input.attachments || []),
        input.priority,
      ]
    );

    const row = qRes.rows[0];
    await client.query(
      `INSERT INTO query_messages (query_id, sender_id, sender_role, message, is_internal)
       VALUES ($1, $2, $3, $4, FALSE)`,
      [row.id, auth.user.id, auth.user.role, sanitizeText(input.description, 3000)]
    );

    return row;
  });

  await notifyAdmins({
    title: `New ${input.category}: ${created.query_code}`,
    message: `${auth.user.fullName} submitted a ${input.priority} query: ${sanitizeText(input.subject, 120)}`,
    type: "query",
    linkUrl: "/dashboard/admin/queries",
    metadata: { queryId: created.id, queryCode: created.query_code },
  });

  return jsonNoStore({ query: created }, 201);
}

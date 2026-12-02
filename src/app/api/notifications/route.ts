import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "portal:read" });
  if (!authCheck.ok) return authCheck.response;

  const res = await query(
    `SELECT id, title, message, type, is_read, link_url, created_at
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 50`,
    [authCheck.auth.user.id]
  );

  return jsonNoStore({ notifications: res.rows });
}

const markReadSchema = z.object({
  id: z.string().uuid().optional(),
  markAll: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "portal:read" });
  if (!authCheck.ok) return authCheck.response;

  const parsed = await parseJsonBody(request, 4 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = markReadSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: "Invalid request." }, 422);
  }

  if (validated.data.markAll) {
    await query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`, [
      authCheck.auth.user.id,
    ]);
  } else if (validated.data.id) {
    await query(
      `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`,
      [validated.data.id, authCheck.auth.user.id]
    );
  }

  return jsonNoStore({ updated: true });
}

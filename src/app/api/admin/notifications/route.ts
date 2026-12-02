import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { sanitizeText } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;

  const res = await query(
    `SELECT n.id, n.user_id, u.email AS recipient_email, u.full_name AS recipient_name,
            r.name AS recipient_role, n.title, n.message, n.type, n.is_read, n.created_at
     FROM notifications n
     JOIN users u ON u.id = n.user_id
     JOIN roles r ON r.id = u.role_id
     ORDER BY n.created_at DESC
     LIMIT 150`
  );

  return jsonNoStore({ history: res.rows });
}

const broadcastSchema = z.object({
  target: z.enum(["ALL_USERS", "ALL_VENDORS", "EVERYONE", "SPECIFIC_USER"]),
  userId: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(180),
  message: z.string().trim().min(5).max(2000),
  type: z.enum(["announcement", "info", "vendor", "property", "security"]).default("announcement"),
});

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = broadcastSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid notification." }, 422);
  }

  const input = validated.data;
  const title = sanitizeText(input.title, 180);
  const message = sanitizeText(input.message, 2000);

  let recipients: string[] = [];
  if (input.target === "SPECIFIC_USER") {
    if (!input.userId) return jsonNoStore({ error: "userId is required for SPECIFIC_USER." }, 422);
    const existsRes = await query<{ id: string }>(
      `SELECT id FROM users WHERE id = $1 AND is_active = TRUE LIMIT 1`,
      [input.userId]
    );
    if (existsRes.rowCount === 0) {
      return jsonNoStore({ error: "Target user not found or inactive." }, 404);
    }
    recipients = [input.userId];
  } else if (input.target === "ALL_USERS") {
    const r = await query<{ id: string }>(
      `SELECT u.id FROM users u JOIN roles rl ON rl.id = u.role_id WHERE rl.name = 'customer' AND u.is_active = TRUE`
    );
    recipients = r.rows.map((x) => x.id);
  } else if (input.target === "ALL_VENDORS") {
    const r = await query<{ id: string }>(
      `SELECT u.id FROM users u JOIN roles rl ON rl.id = u.role_id WHERE rl.name = 'vendor' AND u.is_active = TRUE`
    );
    recipients = r.rows.map((x) => x.id);
  } else {
    const r = await query<{ id: string }>(`SELECT id FROM users WHERE is_active = TRUE`);
    recipients = r.rows.map((x) => x.id);
  }

  if (recipients.length > 0) {
    await query(
      `INSERT INTO notifications (user_id, title, message, type)
       SELECT DISTINCT uid, $2, $3, $4
       FROM unnest($1::uuid[]) AS t(uid)`,
      [recipients, title, message, input.type]
    );
  }

  await logSecurityEvent({
    eventType: "admin_notification_broadcast",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "notifications",
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { target: input.target, recipientCount: recipients.length },
  });

  return jsonNoStore({ sent: true, recipientCount: recipients.length }, 201);
}

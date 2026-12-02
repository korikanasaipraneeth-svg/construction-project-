import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { getClientIp, getUserAgent } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;

  const [settingsRes, rolesRes] = await Promise.all([
    query(`SELECT key, value, updated_at FROM platform_settings ORDER BY key ASC`),
    query(
      `SELECT r.name AS role, r.description,
              ARRAY_AGG(p.code ORDER BY p.code) AS permissions
       FROM roles r
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       LEFT JOIN permissions p ON p.id = rp.permission_id
       GROUP BY r.id, r.name, r.description
       ORDER BY r.id ASC`
    ),
  ]);

  const settingsMap: Record<string, unknown> = {};
  for (const row of settingsRes.rows) {
    settingsMap[row.key] = row.value;
  }

  return jsonNoStore({ settings: settingsMap, roles: rolesRes.rows });
}

const updateSettingsSchema = z.object({
  key: z.enum(["platform_profile", "security_config", "notification_preferences"]),
  value: z.record(z.string(), z.unknown()),
});

export async function PATCH(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = updateSettingsSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid setting payload." }, 422);
  }

  await query(
    `INSERT INTO platform_settings (key, value, updated_by, updated_at)
     VALUES ($1, $2::jsonb, $3, NOW())
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
    [validated.data.key, JSON.stringify(validated.data.value), auth.user.id]
  );

  await logSecurityEvent({
    eventType: "admin_settings_updated",
    severity: "warning",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "platform_settings",
    targetId: validated.data.key,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
  });

  return jsonNoStore({ updated: true, key: validated.data.key });
}

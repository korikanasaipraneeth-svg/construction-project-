import { NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { adminUserUpdateSchema } from "@/lib/validation";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent } from "@/lib/security";
import { invalidatePublicPropertiesCache } from "@/lib/public-cache";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { requiredPermission: "users:manage_roles" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid user identifier." }, 400);
  }

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = adminUserUpdateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid update payload." },
      422
    );
  }

  const input = validated.data;

  // Prevent admin self-lockout or self-demotion
  if (id === auth.user.id && (input.isActive === false || (input.roleName && input.roleName !== "admin"))) {
    return jsonNoStore(
      { error: "Administrators cannot deactivate or demote their own active account." },
      400
    );
  }

  try {
    const updated = await withTransaction(async (client) => {
      let nextRoleId: number | null = null;
      if (input.roleName) {
        const roleRes = await client.query<{ id: number }>(
          `SELECT id FROM roles WHERE name = $1 LIMIT 1`,
          [input.roleName]
        );
        if (roleRes.rowCount === 0) {
          throw new Error("Role not found");
        }
        nextRoleId = roleRes.rows[0].id;
      }

      const userRes = await client.query<{ id: string; email: string }>(
        `UPDATE users
         SET role_id = COALESCE($2, role_id),
             is_active = COALESCE($3, is_active),
             failed_login_attempts = CASE WHEN $4::boolean THEN 0 ELSE failed_login_attempts END,
             locked_until = CASE WHEN $4::boolean THEN NULL ELSE locked_until END
         WHERE id = $1
         RETURNING id, email`,
        [id, nextRoleId, input.isActive ?? null, Boolean(input.unlockAccount)]
      );

      if (userRes.rowCount === 0) {
        return null;
      }

      if (input.kycStatus) {
        await client.query(
          `UPDATE customer_profiles SET kyc_status = $2 WHERE user_id = $1`,
          [id, input.kycStatus]
        );
      }

      if (input.complianceStatus) {
        const mappedApproval =
          input.complianceStatus === "approved"
            ? "APPROVED"
            : input.complianceStatus === "suspended"
            ? "SUSPENDED"
            : "PENDING";
        await client.query(
          `UPDATE vendor_profiles
           SET compliance_status = $2::varchar,
               approval_status = $3::varchar,
               approved_by = CASE WHEN $3::text = 'APPROVED' THEN $4::uuid ELSE approved_by END,
               approved_at = CASE WHEN $3::text = 'APPROVED' THEN NOW() ELSE approved_at END,
               suspended_by = CASE WHEN $3::text = 'SUSPENDED' THEN $4::uuid ELSE suspended_by END,
               suspended_at = CASE WHEN $3::text = 'SUSPENDED' THEN NOW() ELSE suspended_at END
           WHERE user_id = $1::uuid`,
          [id, input.complianceStatus, mappedApproval, auth.user.id]
        );
      }

      if (input.isActive === false || input.roleName || input.complianceStatus === "suspended") {
        await client.query(
          `UPDATE sessions SET revoked_at = NOW(), revoke_reason = 'admin_role_or_status_change'
           WHERE user_id = $1 AND revoked_at IS NULL`,
          [id]
        );
      }

      return userRes.rows[0];
    });

    if (!updated) {
      return jsonNoStore({ error: "User not found." }, 404);
    }

    invalidatePublicPropertiesCache();

    await logSecurityEvent({
      eventType: input.roleName ? "role_changed" : "user_admin_updated",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: "users",
      targetId: id,
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
      status: "success",
      metadata: {
        roleName: input.roleName,
        isActive: input.isActive,
        unlockAccount: input.unlockAccount,
        kycStatus: input.kycStatus,
        complianceStatus: input.complianceStatus,
      },
    });

    return jsonNoStore({ updated: true, userId: id });
  } catch (err) {
    console.error("[api/admin/users PATCH] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to update user record." }, 500);
  }
}

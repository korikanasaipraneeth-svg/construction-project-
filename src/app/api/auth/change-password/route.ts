import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { attachSessionCookies, createUserSession, requireAuth } from "@/lib/auth";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { changePasswordSchema } from "@/lib/validation";
import {
  getClientIp,
  getUserAgent,
  hashPassword,
  verifyPassword,
} from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";
import { sendTemplatedEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  const parsedBody = await parseJsonBody(request, 8 * 1024);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = changePasswordSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid password change payload." },
      422
    );
  }

  const { currentPassword, newPassword } = validated.data;
  if (currentPassword === newPassword) {
    return jsonNoStore(
      { error: "New password must be different from your current password." },
      422
    );
  }

  const userRes = await query<{ password_hash: string }>(
    `SELECT password_hash FROM users WHERE id = $1 LIMIT 1`,
    [auth.user.id]
  );

  if (userRes.rowCount === 0) {
    return jsonNoStore({ error: "Account not found." }, 404);
  }

  const currentOk = await verifyPassword(userRes.rows[0].password_hash, currentPassword);
  if (!currentOk) {
    await logSecurityEvent({
      eventType: "password_change_failed",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: "users",
      targetId: auth.user.id,
      ipAddress: ip,
      userAgent: ua,
      status: "failure",
    });
    return jsonNoStore({ error: "Current password is incorrect." }, 401);
  }

  const newHash = await hashPassword(newPassword);

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE users SET password_hash = $2, password_changed_at = NOW() WHERE id = $1`,
      [auth.user.id, newHash]
    );
    await client.query(
      `UPDATE sessions SET revoked_at = NOW(), revoke_reason = 'password_changed'
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [auth.user.id]
    );
    await client.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, 'Password Updated', 'Your security password was updated and a fresh session was issued.', 'security')`,
      [auth.user.id]
    );
  });

  const nextSession = await createUserSession({
    userId: auth.user.id,
    mfaVerified: auth.mfaVerified,
    ipAddress: ip,
    userAgent: ua,
  });

  await logSecurityEvent({
    eventType: "password_changed",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "users",
    targetId: auth.user.id,
    ipAddress: ip,
    userAgent: ua,
    status: "success",
  });

  void sendTemplatedEmail({
    to: auth.user.email,
    template: "account_security",
    payload: {
      fullName: auth.user.fullName,
      eventTitle: "Password Updated",
      summary: "Your Anuradha Construction account password was changed and a fresh session was issued.",
      actionTime: new Date().toISOString(),
      ipAddress: ip,
    },
  }).catch(() => {});

  const res = jsonNoStore({
    changed: true,
    csrfToken: nextSession.csrfToken,
    message: "Password updated successfully.",
  });
  attachSessionCookies(res, nextSession);
  return res;
}

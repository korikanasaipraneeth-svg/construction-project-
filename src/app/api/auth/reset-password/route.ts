import { NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { resetPasswordSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  getUserAgent,
  hashPassword,
  validateOrigin,
  verifyStatelessToken,
} from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";
import { sendTemplatedEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    return jsonNoStore({ error: "Forbidden request origin." }, 403);
  }

  const rl = await checkRateLimit(`auth:reset-pw:${ip}`, 10, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many password reset attempts." }, 429);
  }

  const parsedBody = await parseJsonBody(request, 8 * 1024);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = resetPasswordSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid password reset request." },
      422
    );
  }

  const decoded = verifyStatelessToken<{
    purpose: string;
    userId: string;
    email: string;
    otpId: string;
  }>(validated.data.resetToken);

  if (!decoded || decoded.purpose !== "password_reset_confirmed" || !decoded.userId || !decoded.otpId) {
    return jsonNoStore({ error: "Reset session expired or invalid. Please restart OTP verification." }, 401);
  }

  const newHash = await hashPassword(validated.data.newPassword);

  try {
    await withTransaction(async (client) => {
      const consumeOtp = await client.query<{ id: string }>(
        `DELETE FROM otp_tokens
         WHERE id = $1
           AND user_id = $2
           AND purpose = 'password_reset'
           AND used_at IS NOT NULL
         RETURNING id`,
        [decoded.otpId, decoded.userId]
      );
      if (consumeOtp.rowCount === 0) {
        throw new Error("RESET_TOKEN_ALREADY_USED");
      }

      await client.query(
        `UPDATE users
         SET password_hash = $2,
             password_changed_at = NOW(),
             failed_login_attempts = 0,
             locked_until = NULL,
             email_verified = TRUE
         WHERE id = $1`,
        [decoded.userId, newHash]
      );

    // Revoke all active sessions on password reset
    await client.query(
      `UPDATE sessions
       SET revoked_at = NOW(), revoke_reason = 'password_reset'
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [decoded.userId]
    );

      await client.query(
        `INSERT INTO notifications (user_id, title, message, type)
         VALUES ($1, 'Password Reset Completed', 'Your account password was changed via OTP recovery and all prior sessions were revoked.', 'security')`,
        [decoded.userId]
      );
    });
  } catch (err) {
    if (err instanceof Error && err.message === "RESET_TOKEN_ALREADY_USED") {
      return jsonNoStore(
        { error: "Reset session already used or expired. Please restart OTP verification." },
        401
      );
    }
    throw err;
  }

  await logSecurityEvent({
    eventType: "password_reset_completed",
    severity: "info",
    actorUserId: decoded.userId,
    actorEmail: decoded.email,
    targetResource: "users",
    targetId: decoded.userId,
    ipAddress: ip,
    userAgent: ua,
    status: "success",
  });

  void sendTemplatedEmail({
    to: decoded.email,
    template: "account_security",
    payload: {
      eventTitle: "Password Reset Completed",
      summary: "Your Anuradha Construction password was updated via OTP recovery and all previous active sessions were revoked.",
      actionTime: new Date().toISOString(),
      ipAddress: ip,
    },
  }).catch(() => {});

  return jsonNoStore({
    reset: true,
    message: "Password updated successfully. All previous sessions have been revoked.",
  });
}

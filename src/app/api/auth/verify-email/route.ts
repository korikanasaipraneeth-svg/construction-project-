import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { verifyEmailSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyOtpToken } from "@/lib/otp";
import { getClientIp, getUserAgent, validateOrigin } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";
import { sendTemplatedEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    return jsonNoStore({ error: "Forbidden request origin." }, 403);
  }

  const rl = await checkRateLimit(`auth:verify-email:${ip}`, 15, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many verification attempts. Please wait." }, 429);
  }

  const parsedBody = await parseJsonBody(request, 8 * 1024);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = verifyEmailSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid verification payload." },
      422
    );
  }

  const { email, otp } = validated.data;
  const check = await verifyOtpToken({
    email,
    purpose: "email_verification",
    code: otp,
  });

  if (!check.ok) {
    await logSecurityEvent({
      eventType: "email_verification_failed",
      severity: "warning",
      actorUserId: check.userId || null,
      actorEmail: email,
      targetResource: "otp_tokens",
      targetId: check.otpId || null,
      ipAddress: ip,
      userAgent: ua,
      status: "failure",
      metadata: { reason: check.reason },
    });

    const msg =
      check.reason === "expired"
        ? "Verification code has expired. Please request a new code."
        : check.reason === "attempts_exceeded"
        ? "Maximum OTP attempts exceeded. Please request a new verification code."
        : "Invalid or already used verification code.";
    return jsonNoStore({ error: msg }, 400);
  }

  const updatedUser = await query<{
    full_name: string;
    account_type: "customer" | "vendor" | "staff";
  }>(
    `UPDATE users SET email_verified = TRUE WHERE LOWER(email) = $1 RETURNING full_name, account_type`,
    [email]
  );

  if (check.userId) {
    await query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, 'Email Verified', 'Your email address has been cryptographically verified.', 'security')`,
      [check.userId]
    );
  }

  if (updatedUser.rowCount && updatedUser.rowCount > 0) {
    void sendTemplatedEmail({
      to: email,
      template: "welcome",
      payload: {
        fullName: updatedUser.rows[0].full_name,
        accountType: updatedUser.rows[0].account_type,
        portalPath: "/login",
      },
      idempotencyKey: `welcome:${email}`,
    }).catch(() => {});
  }

  await logSecurityEvent({
    eventType: "email_verified",
    severity: "info",
    actorUserId: check.userId || null,
    actorEmail: email,
    targetResource: "users",
    targetId: check.userId || null,
    ipAddress: ip,
    userAgent: ua,
    status: "success",
  });

  return jsonNoStore({ verified: true, message: "Email verified successfully. You may now sign in." });
}

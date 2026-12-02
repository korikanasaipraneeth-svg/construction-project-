import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { forgotPasswordRequestSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { issueOtpToken } from "@/lib/otp";
import { getActiveEmailChannel, sendTemplatedEmail } from "@/lib/mailer";
import { getClientIp, getUserAgent, validateOrigin } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    return jsonNoStore({ error: "Forbidden request origin." }, 403);
  }

  const ipRl = await checkRateLimit(`auth:forgot:ip:${ip}`, 10, 900);
  if (!ipRl.allowed) {
    return jsonNoStore(
      { error: "Too many password recovery requests. Please wait before trying again." },
      429
    );
  }

  const parsedBody = await parseJsonBody(request, 8 * 1024);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = forgotPasswordRequestSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Valid email is required." },
      422
    );
  }

  const { email } = validated.data;
  const emailRl = await checkRateLimit(`auth:forgot:email:${email}`, 5, 900);
  if (!emailRl.allowed) {
    return jsonNoStore(
      { error: "Too many OTP requests for this email. Please wait before retrying." },
      429
    );
  }

  const emailChannel = getActiveEmailChannel();

  const userRes = await query<{ id: string; is_active: boolean }>(
    `SELECT id, is_active FROM users WHERE LOWER(email) = $1 LIMIT 1`,
    [email]
  );

  if (userRes.rowCount && userRes.rows[0].is_active) {
    const userId = userRes.rows[0].id;
    const otp = await issueOtpToken({
      userId,
      email,
      purpose: "password_reset",
      ttlSeconds: 60,
      ipAddress: ip,
    });

    if (emailChannel !== "unconfigured") {
      void sendTemplatedEmail({
        to: email,
        template: "password_reset",
        payload: {
          otpCode: otp.code,
          expiresSeconds: 60,
        },
      }).catch((err) => {
        console.error("[api/auth/forgot-password] Async email error:", (err as Error).message);
      });
    }

    await logSecurityEvent({
      eventType: "password_reset_otp_issued",
      severity: "info",
      actorUserId: userId,
      actorEmail: email,
      targetResource: "otp_tokens",
      targetId: otp.otpId,
      ipAddress: ip,
      userAgent: ua,
      status: "success",
      metadata: { emailChannel },
    });
  } else {
    await logSecurityEvent({
      eventType: "password_reset_requested_unknown_email",
      severity: "info",
      actorEmail: email,
      targetResource: "otp_tokens",
      ipAddress: ip,
      userAgent: ua,
      status: "failure",
    });
  }

  // Non-enumerating response regardless of whether email exists
  return jsonNoStore({
    message:
      emailChannel === "resend" || emailChannel === "smtp"
        ? "If an account exists for that email, a 6-digit One-Time Password has been dispatched."
        : "If an account exists for that email, a 6-digit OTP has been issued (live email dispatch requires RESEND_API_KEY or SMTP configuration).",
    emailDelivery: emailChannel,
    expiresInSeconds: 60,
  });
}

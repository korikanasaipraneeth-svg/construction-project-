import { NextRequest } from "next/server";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { forgotPasswordVerifySchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyOtpToken } from "@/lib/otp";
import {
  getClientIp,
  getUserAgent,
  signStatelessToken,
  validateOrigin,
} from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    return jsonNoStore({ error: "Forbidden request origin." }, 403);
  }

  const rl = await checkRateLimit(`auth:verify-otp:${ip}`, 15, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many OTP verification attempts. Please wait." }, 429);
  }

  const parsedBody = await parseJsonBody(request, 8 * 1024);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = forgotPasswordVerifySchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid email or 6-digit OTP." },
      422
    );
  }

  const { email, otp } = validated.data;
  const check = await verifyOtpToken({
    email,
    purpose: "password_reset",
    code: otp,
  });

  if (!check.ok || !check.userId) {
    await logSecurityEvent({
      eventType: "otp_verification_failed",
      severity: "warning",
      actorUserId: check.userId || null,
      actorEmail: email,
      targetResource: "otp_tokens",
      targetId: check.otpId || null,
      ipAddress: ip,
      userAgent: ua,
      status: "failure",
      metadata: { reason: check.reason || "not_found" },
    });

    const msg =
      check.reason === "expired"
        ? "This OTP has expired. Please request a fresh 6-digit code."
        : check.reason === "attempts_exceeded"
        ? "Maximum OTP attempts exceeded. Please request a new OTP."
        : "Invalid or already used OTP code.";
    return jsonNoStore({ verified: false, error: msg }, 400);
  }

  const resetToken = signStatelessToken(
    {
      purpose: "password_reset_confirmed",
      userId: check.userId,
      email,
      otpId: check.otpId,
    },
    300
  );

  await logSecurityEvent({
    eventType: "otp_verified",
    severity: "info",
    actorUserId: check.userId,
    actorEmail: email,
    targetResource: "otp_tokens",
    targetId: check.otpId || null,
    ipAddress: ip,
    userAgent: ua,
    status: "success",
  });

  return jsonNoStore({
    verified: true,
    resetToken,
    message: "OTP verified successfully. You may now set your new password.",
  });
}

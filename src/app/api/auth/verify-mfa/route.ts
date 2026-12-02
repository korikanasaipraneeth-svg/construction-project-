import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { verifyMfaSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyOtpToken } from "@/lib/otp";
import { attachSessionCookies, createUserSession, getDashboardPathForUser, VendorApprovalStatus } from "@/lib/auth";
import {
  getClientIp,
  getUserAgent,
  validateOrigin,
  verifyStatelessToken,
} from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    return jsonNoStore({ error: "Forbidden request origin." }, 403);
  }

  const rl = await checkRateLimit(`auth:verify-mfa:${ip}`, 15, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many MFA attempts. Please try again later." }, 429);
  }

  const parsedBody = await parseJsonBody(request, 8 * 1024);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = verifyMfaSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid MFA payload." },
      422
    );
  }

  const challenge = verifyStatelessToken<{
    purpose: string;
    userId: string;
    email: string;
  }>(validated.data.challengeToken);

  if (!challenge || challenge.purpose !== "login_mfa") {
    return jsonNoStore({ error: "MFA challenge expired or invalid. Please sign in again." }, 401);
  }

  const otpCheck = await verifyOtpToken({
    email: challenge.email,
    purpose: "login_mfa",
    code: validated.data.otp,
  });

  if (!otpCheck.ok) {
    await logSecurityEvent({
      eventType: "login_mfa_failed",
      severity: "warning",
      actorUserId: challenge.userId,
      actorEmail: challenge.email,
      targetResource: "otp_tokens",
      targetId: otpCheck.otpId || null,
      ipAddress: ip,
      userAgent: ua,
      status: "failure",
      metadata: { reason: otpCheck.reason },
    });
    return jsonNoStore(
      {
        error:
          otpCheck.reason === "expired"
            ? "MFA code expired. Please sign in again."
            : otpCheck.reason === "attempts_exceeded"
            ? "Too many invalid MFA codes. Please sign in again."
            : "Invalid MFA verification code.",
      },
      401
    );
  }

  const userRes = await query<{
    id: string;
    email: string;
    account_type: "customer" | "vendor" | "staff";
    role_name: "customer" | "vendor" | "advisor" | "admin";
    full_name: string;
    email_verified: boolean;
    is_active: boolean;
    mfa_enabled: boolean;
    vendor_approval_status: VendorApprovalStatus | null;
  }>(
    `SELECT u.id, u.email, u.account_type, r.name AS role_name, u.full_name,
            u.email_verified, u.is_active, u.mfa_enabled,
            vp.approval_status AS vendor_approval_status
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE u.id = $1
     LIMIT 1`,
    [challenge.userId]
  );

  if (userRes.rowCount === 0 || !userRes.rows[0].is_active) {
    return jsonNoStore({ error: "Account unavailable." }, 403);
  }

  const user = userRes.rows[0];
  if (user.role_name === "vendor" && user.vendor_approval_status === "SUSPENDED") {
    return jsonNoStore({ error: "Your vendor account has been suspended." }, 403);
  }
  const sessionBundle = await createUserSession({
    userId: user.id,
    mfaVerified: true,
    ipAddress: ip,
    userAgent: ua,
  });

  await query(
    `UPDATE users SET last_login_at = NOW(), last_login_ip = $2, email_verified = TRUE WHERE id = $1`,
    [user.id, ip]
  );

  await logSecurityEvent({
    eventType: "login_mfa_success",
    severity: "info",
    actorUserId: user.id,
    actorEmail: user.email,
    targetResource: "sessions",
    targetId: sessionBundle.sessionId,
    ipAddress: ip,
    userAgent: ua,
    status: "success",
  });

  const response = jsonNoStore({
    authenticated: true,
    csrfToken: sessionBundle.csrfToken,
    redirectPath: getDashboardPathForUser({
      role: user.role_name,
      vendorApprovalStatus: user.vendor_approval_status,
    }),
    user: {
      id: user.id,
      email: user.email,
      accountType: user.account_type,
      role: user.role_name,
      fullName: user.full_name,
      emailVerified: true,
      mfaEnabled: user.mfa_enabled,
      vendorApprovalStatus: user.vendor_approval_status,
    },
  });
  attachSessionCookies(response, sessionBundle);
  return response;
}

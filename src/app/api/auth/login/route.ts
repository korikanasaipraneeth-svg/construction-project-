import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { loginSchema } from "@/lib/validation";
import {
  getClientIp,
  getUserAgent,
  hashPassword,
  signStatelessToken,
  validateOrigin,
  verifyPassword,
} from "@/lib/security";
import { attachSessionCookies, createUserSession, getDashboardPathForUser, VendorApprovalStatus } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { issueOtpToken } from "@/lib/otp";
import { getActiveEmailChannel, sendTemplatedEmail } from "@/lib/mailer";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
// Pre-computed dummy Argon2id hash for timing equalization when user does not exist
let dummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword("DummyTimingEqualizer!999");
  }
  return dummyHashPromise;
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    return jsonNoStore({ error: "Forbidden request origin." }, 403);
  }

  try {
    const ipLimit = await checkRateLimit(`auth:login:ip:${ip}`, 25, 900);
    if (!ipLimit.allowed) {
      await logSecurityEvent({
        eventType: "login_rate_limited",
        severity: "warning",
        targetResource: "/api/auth/login",
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
      });
      return jsonNoStore(
        { error: "Too many login requests from this network. Please wait before trying again." },
        429
      );
    }

    const parsedBody = await parseJsonBody(request, 8 * 1024);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = loginSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return jsonNoStore(
        { error: validated.error.issues[0]?.message || "Email and password are required." },
        422
      );
    }

    const { email, password } = validated.data;
    const emailLimit = await checkRateLimit(`auth:login:email:${email}`, 12, 900);
    if (!emailLimit.allowed) {
      await logSecurityEvent({
        eventType: "login_email_throttled",
        severity: "warning",
        actorEmail: email,
        targetResource: "/api/auth/login",
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
      });
      return jsonNoStore(
        { error: "Too many authentication attempts for this account. Please wait." },
        429
      );
    }

    const userRes = await query<{
      id: string;
      email: string;
      password_hash: string;
      account_type: "customer" | "vendor" | "staff";
      role_name: "customer" | "vendor" | "advisor" | "admin";
      full_name: string;
      email_verified: boolean;
      is_active: boolean;
      mfa_enabled: boolean;
      failed_login_attempts: number;
      locked_until: Date | null;
      vendor_approval_status: VendorApprovalStatus | null;
    }>(
      `SELECT u.id, u.email, u.password_hash, u.account_type, r.name AS role_name,
              u.full_name, u.email_verified, u.is_active, u.mfa_enabled,
              u.failed_login_attempts, u.locked_until,
              vp.approval_status AS vendor_approval_status
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN vendor_profiles vp ON vp.user_id = u.id
       WHERE LOWER(u.email) = $1
       LIMIT 1`,
      [email]
    );

    if (userRes.rowCount === 0) {
      // Equalize timing against Argon2id verification
      await verifyPassword(await getDummyHash(), password);
      await logSecurityEvent({
        eventType: "login_failed",
        severity: "info",
        actorEmail: email,
        targetResource: "users",
        ipAddress: ip,
        userAgent: ua,
        status: "failure",
        metadata: { reason: "invalid_credentials" },
      });
      return jsonNoStore({ error: "Invalid email or password." }, 401);
    }

    const user = userRes.rows[0];

    if (!user.is_active) {
      await logSecurityEvent({
        eventType: "login_disabled_account",
        severity: "warning",
        actorUserId: user.id,
        actorEmail: user.email,
        targetResource: "users",
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
      });
      return jsonNoStore({ error: "Account is deactivated. Contact support." }, 403);
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      const remainingMins = Math.ceil(
        (new Date(user.locked_until).getTime() - Date.now()) / 60000
      );
      await logSecurityEvent({
        eventType: "login_blocked_lockout",
        severity: "warning",
        actorUserId: user.id,
        actorEmail: user.email,
        targetResource: "users",
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
        metadata: { remainingMins },
      });
      return jsonNoStore(
        {
          error: `Account temporarily locked due to repeated failed attempts. Try again in ${remainingMins} minute(s) or reset your password.`,
        },
        423
      );
    }

    const passwordValid = await verifyPassword(user.password_hash, password);
    if (!passwordValid) {
      const nextAttempts = user.failed_login_attempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;

      await query(
        `UPDATE users
         SET failed_login_attempts = $2,
             locked_until = CASE WHEN $3::boolean THEN NOW() + ($4 || ' minutes')::interval ELSE locked_until END
         WHERE id = $1`,
        [user.id, nextAttempts, shouldLock, String(LOCKOUT_MINUTES)]
      );

      if (shouldLock) {
        await query(
          `INSERT INTO notifications (user_id, title, message, type)
           VALUES ($1, 'Account Temporarily Locked', 'Your account was locked for 15 minutes after 5 unsuccessful sign-in attempts.', 'security')`,
          [user.id]
        );
        await logSecurityEvent({
          eventType: "account_locked",
          severity: "warning",
          actorUserId: user.id,
          actorEmail: user.email,
          targetResource: "users",
          targetId: user.id,
          ipAddress: ip,
          userAgent: ua,
          status: "blocked",
          metadata: { failedAttempts: nextAttempts },
        });
      } else {
        await logSecurityEvent({
          eventType: "login_failed",
          severity: "info",
          actorUserId: user.id,
          actorEmail: user.email,
          targetResource: "users",
          targetId: user.id,
          ipAddress: ip,
          userAgent: ua,
          status: "failure",
          metadata: { failedAttempts: nextAttempts },
        });
      }

      return jsonNoStore({ error: "Invalid email or password." }, 401);
    }

    // Password valid: reset failure counter
    await query(
      `UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1`,
      [user.id]
    );

    if (user.role_name === "vendor" && user.vendor_approval_status === "SUSPENDED") {
      await logSecurityEvent({
        eventType: "login_blocked_vendor_suspended",
        severity: "warning",
        actorUserId: user.id,
        actorEmail: user.email,
        targetResource: "vendor_profiles",
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
      });
      return jsonNoStore(
        { error: "Your vendor account has been suspended by platform administration." },
        403
      );
    }

    if (user.mfa_enabled) {
      const mfaOtp = await issueOtpToken({
        userId: user.id,
        email: user.email,
        purpose: "login_mfa",
        ttlSeconds: 180,
        ipAddress: ip,
      });

      const emailChannel = getActiveEmailChannel();
      const emailDelivered = emailChannel !== "unconfigured";

      if (emailDelivered) {
        void sendTemplatedEmail({
          to: user.email,
          template: "otp_verification",
          payload: {
            fullName: user.full_name,
            otpCode: mfaOtp.code,
            expiresMinutes: 3,
            purposeLabel: "Multi-Factor Sign-In Verification",
          },
        }).catch((err) => {
          console.error("[api/auth/login] Async MFA email error:", (err as Error).message);
        });
      }

      const challengeToken = signStatelessToken(
        {
          purpose: "login_mfa",
          userId: user.id,
          email: user.email,
        },
        180
      );

      await logSecurityEvent({
        eventType: "login_mfa_challenge_issued",
        severity: "info",
        actorUserId: user.id,
        actorEmail: user.email,
        targetResource: "sessions",
        ipAddress: ip,
        userAgent: ua,
        status: "success",
        metadata: { emailChannel },
      });

      return jsonNoStore({
        mfaRequired: true,
        challengeToken,
        emailDelivery: emailChannel,
        message: emailDelivered
          ? "Credentials verified. Enter the 6-digit MFA code sent to your email."
          : "Credentials verified. MFA code issued (configure RESEND_API_KEY or SMTP settings for live email delivery).",
      });
    }

    // Create full session directly when MFA is disabled
    const sessionBundle = await createUserSession({
      userId: user.id,
      mfaVerified: false,
      ipAddress: ip,
      userAgent: ua,
    });

    await Promise.all([
      query(
        `UPDATE users SET last_login_at = NOW(), last_login_ip = $2 WHERE id = $1`,
        [user.id, ip]
      ),
      logSecurityEvent({
        eventType: "login_success",
        severity: "info",
        actorUserId: user.id,
        actorEmail: user.email,
        targetResource: "sessions",
        targetId: sessionBundle.sessionId,
        ipAddress: ip,
        userAgent: ua,
        status: "success",
      }),
    ]);

    const response = jsonNoStore({
      mfaRequired: false,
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
        emailVerified: user.email_verified,
        mfaEnabled: user.mfa_enabled,
        vendorApprovalStatus: user.vendor_approval_status,
      },
    });
    attachSessionCookies(response, sessionBundle);
    return response;
  } catch (err) {
    console.error("[api/auth/login] Error:", (err as Error).message);
    return jsonNoStore({ error: "Authentication service error." }, 500);
  }
}

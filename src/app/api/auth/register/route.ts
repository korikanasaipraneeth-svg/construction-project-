import { NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { registerCustomerSchema, registerVendorSchema } from "@/lib/validation";
import {
  getClientIp,
  getUserAgent,
  hashPassword,
  maskGovtId,
  sanitizeText,
  sha256Hex,
  validateOrigin,
} from "@/lib/security";
import { checkRateLimit } from "@/lib/rate-limit";
import { issueOtpToken } from "@/lib/otp";
import { getActiveEmailChannel, sendTemplatedEmail } from "@/lib/mailer";
import { logSecurityEvent } from "@/lib/audit";
import { notifyAdmins } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    return jsonNoStore({ error: "Forbidden request origin." }, 403);
  }

  const rl = await checkRateLimit(`auth:register:${ip}`, 10, 900);
  if (!rl.allowed) {
    await logSecurityEvent({
      eventType: "rate_limit_exceeded",
      severity: "warning",
      targetResource: "/api/auth/register",
      ipAddress: ip,
      userAgent: ua,
      status: "blocked",
    });
    return jsonNoStore({ error: "Too many registration attempts. Please try again later." }, 429);
  }

  const parsedBody = await parseJsonBody<Record<string, unknown>>(request, 24 * 1024);
  if (!parsedBody.ok) return parsedBody.response;

  // Never allow self-registration as admin or staff
  const accountType = parsedBody.data?.accountType;
  if (accountType !== "customer" && accountType !== "vendor") {
    return jsonNoStore({ error: "Account type must be either 'customer' or 'vendor'." }, 400);
  }

  const parsed =
    accountType === "customer"
      ? registerCustomerSchema.safeParse(parsedBody.data)
      : registerVendorSchema.safeParse(parsedBody.data);

  if (!parsed.success) {
    return jsonNoStore(
      {
        error: parsed.error.issues[0]?.message || "Invalid registration details.",
        issues: parsed.error.issues,
      },
      422
    );
  }

  const input = parsed.data;

  try {
    const passwordHash = await hashPassword(input.password);

    const createdUser = await withTransaction(async (client) => {
      const roleRes = await client.query<{ id: number }>(
        `SELECT id FROM roles WHERE name = $1 LIMIT 1`,
        [input.accountType]
      );
      if (roleRes.rowCount === 0) {
        throw new Error(`System role '${input.accountType}' is not initialized.`);
      }
      const roleId = roleRes.rows[0].id;

      const fullName =
        input.accountType === "customer" ? input.fullName : input.authorizedSignatory;

      const userRes = await client.query<{
        id: string;
        email: string;
        account_type: string;
        full_name: string;
        mfa_enabled: boolean;
      }>(
        `INSERT INTO users (
          email, password_hash, account_type, role_id, full_name, phone,
          address, city, state, pincode,
          email_verified, is_active, mfa_enabled, mfa_method
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,FALSE,TRUE,$11,$12)
        RETURNING id, email, account_type, full_name, mfa_enabled`,
        [
          input.email,
          passwordHash,
          input.accountType,
          roleId,
          sanitizeText(fullName, 150),
          sanitizeText(input.phone, 30),
          input.accountType === "customer"
            ? input.address
              ? sanitizeText(input.address, 400)
              : null
            : input.businessAddress
            ? sanitizeText(input.businessAddress, 400)
            : null,
          input.city ? sanitizeText(input.city, 100) : null,
          input.state ? sanitizeText(input.state, 100) : null,
          input.pincode ? sanitizeText(input.pincode, 20) : null,
          input.mfaEnabled,
          input.mfaEnabled ? "email_otp" : "none",
        ]
      );

      const user = userRes.rows[0];

      if (input.accountType === "customer") {
        const cleanGovt = input.govtId ? input.govtId.trim().toUpperCase() : "";
        await client.query(
          `INSERT INTO customer_profiles (
            user_id, govt_id_masked, govt_id_hash, residence_type, property_interest, kyc_status, consent_rera_terms
          ) VALUES ($1,$2,$3,$4,$5,'pending',$6)`,
          [
            user.id,
            cleanGovt ? maskGovtId(cleanGovt) : null,
            cleanGovt ? sha256Hex(`govt:${cleanGovt}`) : null,
            input.residenceType,
            input.propertyInterest,
            input.agreeTerms,
          ]
        );
      } else {
        await client.query(
          `INSERT INTO vendor_profiles (
            user_id, company_name, authorized_signatory, gstin, cin_msme,
            rera_registration, vendor_type, business_address,
            vendor_category, annual_turnover, compliance_status, approval_status, consent_safety_code
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending_review','PENDING',$11)`,
          [
            user.id,
            sanitizeText(input.companyName, 200),
            sanitizeText(input.authorizedSignatory, 150),
            input.gstin,
            input.cinMsme ? sanitizeText(input.cinMsme, 40) : null,
            input.reraRegistration ? sanitizeText(input.reraRegistration, 80) : null,
            sanitizeText(input.vendorType, 80),
            input.businessAddress ? sanitizeText(input.businessAddress, 400) : null,
            input.vendorCategory,
            input.annualTurnover,
            input.agreeCode,
          ]
        );

        await client.query(
          `INSERT INTO vendor_approval_history (
            vendor_user_id, previous_status, new_status, action, reason
          ) VALUES ($1, NULL, 'PENDING', 'REGISTERED', 'Vendor application submitted and awaiting Admin review.')`,
          [user.id]
        );
      }

      await client.query(
        `INSERT INTO notifications (user_id, title, message, type)
         VALUES ($1, $2, $3, $4)`,
        [
          user.id,
          input.accountType === "vendor"
            ? "Vendor Application Submitted — Pending Admin Approval"
            : "Account Created — Verify Your Email",
          input.accountType === "vendor"
            ? "Your vendor registration is currently PENDING Admin approval. You may upload compliance documents while your application is reviewed."
            : "Welcome to Anuradha Construction Real Estate Marketplace. Please verify your email address to unlock full buyer access.",
          input.accountType === "vendor" ? "vendor" : "security",
        ]
      );

      return user;
    });

    const [otp] = await Promise.all([
      issueOtpToken({
        userId: createdUser.id,
        email: createdUser.email,
        purpose: "email_verification",
        ttlSeconds: 600,
        ipAddress: ip,
      }),
      input.accountType === "vendor"
        ? notifyAdmins({
            title: "New Vendor Registration Pending Approval",
            message: `${sanitizeText(input.companyName, 120)} (${createdUser.email}) registered as a vendor and awaits Admin review.`,
            type: "vendor",
            linkUrl: "/dashboard/admin/vendors",
            metadata: { vendorUserId: createdUser.id, companyName: input.companyName },
          })
        : Promise.resolve(),
    ]);

    const emailChannel = getActiveEmailChannel();
    const emailDelivered = emailChannel !== "unconfigured";

    if (emailDelivered) {
      void sendTemplatedEmail({
        to: createdUser.email,
        template: "email_verification",
        payload: {
          fullName: createdUser.full_name,
          otpCode: otp.code,
          expiresMinutes: 10,
        },
      }).catch((err) => {
        console.error("[api/auth/register] Async email dispatch error:", (err as Error).message);
      });
    }

    await logSecurityEvent({
      eventType: "user_registered",
      severity: "info",
      actorUserId: createdUser.id,
      actorEmail: createdUser.email,
      targetResource: "users",
      targetId: createdUser.id,
      ipAddress: ip,
      userAgent: ua,
      status: "success",
      metadata: {
        accountType: createdUser.account_type,
        approvalStatus: input.accountType === "vendor" ? "PENDING" : null,
        emailChannel,
      },
    });

    return jsonNoStore(
      {
        message:
          input.accountType === "vendor"
            ? "Vendor application submitted (Status: PENDING Admin Approval). A 6-digit email verification code has been issued."
            : emailDelivered
            ? "Account created. A 6-digit verification code has been sent to your email."
            : "Account created and email verification code issued. Configure RESEND_API_KEY or SMTP settings for live email dispatch.",
        requiresEmailVerification: true,
        approvalStatus: input.accountType === "vendor" ? "PENDING" : null,
        emailDelivery: emailChannel,
        user: {
          id: createdUser.id,
          email: createdUser.email,
          accountType: createdUser.account_type,
          fullName: createdUser.full_name,
        },
      },
      201
    );
  } catch (err: unknown) {
    const pgCode = (err as { code?: string })?.code;
    if (pgCode === "23505") {
      await logSecurityEvent({
        eventType: "registration_duplicate_conflict",
        severity: "info",
        actorEmail: input.email,
        targetResource: "users",
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
      });
      return jsonNoStore(
        { error: "An account with this email, GSTIN, or government ID is already registered." },
        409
      );
    }
    console.error("[api/auth/register] Error:", (err as Error).message);
    return jsonNoStore({ error: "Registration failed. Please try again." }, 500);
  }
}

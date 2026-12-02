import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { profileUpdateSchema } from "@/lib/validation";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "portal:read" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  let profile: Record<string, unknown> | null = null;
  if (auth.user.accountType === "customer") {
    const res = await query(
      `SELECT govt_id_masked, residence_type, property_interest, kyc_status, consent_rera_terms
       FROM customer_profiles WHERE user_id = $1`,
      [auth.user.id]
    );
    profile = res.rows[0] || null;
  } else if (auth.user.accountType === "vendor") {
    const res = await query(
      `SELECT company_name, authorized_signatory, gstin, cin_msme, rera_registration, vendor_type,
              business_address, logo_url, identity_verified, vendor_category, annual_turnover,
              compliance_status, approval_status, rejection_reason, requested_documents,
              approved_at, consent_safety_code
       FROM vendor_profiles WHERE user_id = $1`,
      [auth.user.id]
    );
    profile = res.rows[0] || null;
  }

  return jsonNoStore({ user: auth.user, profile });
}

export async function PATCH(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "portal:read" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsedBody = await parseJsonBody(request, 16 * 1024);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = profileUpdateSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid profile update." },
      422
    );
  }

  const input = validated.data;

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE users
       SET full_name = COALESCE($2::varchar, full_name),
           phone = COALESCE($3::varchar, phone),
           mfa_enabled = COALESCE($4::boolean, mfa_enabled),
           mfa_method = CASE WHEN $4::boolean IS NOT NULL THEN CASE WHEN $4::boolean THEN 'email_otp' ELSE 'none' END ELSE mfa_method END,
           address = COALESCE($5::text, address),
           city = COALESCE($6::varchar, city),
           state = COALESCE($7::varchar, state),
           pincode = COALESCE($8::varchar, pincode),
           avatar_url = COALESCE($9::text, avatar_url)
       WHERE id = $1::uuid`,
      [
        auth.user.id,
        input.fullName ? sanitizeText(input.fullName, 150) : null,
        input.phone ? sanitizeText(input.phone, 30) : null,
        input.mfaEnabled ?? null,
        input.address !== undefined ? sanitizeText(input.address, 400) : null,
        input.city !== undefined ? sanitizeText(input.city, 100) : null,
        input.state !== undefined ? sanitizeText(input.state, 100) : null,
        input.pincode !== undefined ? sanitizeText(input.pincode, 20) : null,
        input.avatarUrl !== undefined ? sanitizeText(input.avatarUrl, 500) : null,
      ]
    );

    if (auth.user.accountType === "customer" && (input.residenceType || input.propertyInterest)) {
      await client.query(
        `UPDATE customer_profiles
         SET residence_type = COALESCE($2, residence_type),
             property_interest = COALESCE($3, property_interest)
         WHERE user_id = $1`,
        [auth.user.id, input.residenceType || null, input.propertyInterest || null]
      );
    }

    if (auth.user.accountType === "vendor") {
      await client.query(
        `UPDATE vendor_profiles
         SET vendor_category = COALESCE($2, vendor_category),
             annual_turnover = COALESCE($3, annual_turnover),
             company_name = COALESCE($4, company_name),
             authorized_signatory = COALESCE($5, authorized_signatory),
             business_address = COALESCE($6, business_address),
             rera_registration = COALESCE($7, rera_registration),
             vendor_type = COALESCE($8, vendor_type),
             logo_url = COALESCE($9, logo_url)
         WHERE user_id = $1`,
        [
          auth.user.id,
          input.vendorCategory || null,
          input.annualTurnover || null,
          input.companyName ? sanitizeText(input.companyName, 200) : null,
          input.authorizedSignatory ? sanitizeText(input.authorizedSignatory, 150) : null,
          input.businessAddress !== undefined ? sanitizeText(input.businessAddress, 400) : null,
          input.reraRegistration !== undefined ? sanitizeText(input.reraRegistration, 80) : null,
          input.vendorType ? sanitizeText(input.vendorType, 80) : null,
          input.logoUrl !== undefined ? sanitizeText(input.logoUrl, 500) : null,
        ]
      );
    }
  });

  await logSecurityEvent({
    eventType: "profile_updated",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "users",
    targetId: auth.user.id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { mfaEnabled: input.mfaEnabled },
  });

  return jsonNoStore({ updated: true, message: "Profile settings saved to PostgreSQL." });
}

import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { getAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await getAuthContext(request, { includeCounts: true });
  if (!auth) {
    return jsonNoStore({ authenticated: false, user: null }, 401);
  }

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
              approved_at, rejected_at, suspended_at, consent_safety_code
       FROM vendor_profiles WHERE user_id = $1`,
      [auth.user.id]
    );
    profile = res.rows[0] || null;
  }

  return jsonNoStore({
    authenticated: true,
    user: auth.user,
    profile,
    redirectPath: getDashboardPathForUser({
      role: auth.user.role,
      vendorApprovalStatus: auth.user.vendorApprovalStatus,
    }),
    csrfToken: auth.csrfToken,
    mfaVerified: auth.mfaVerified,
    unreadNotifications: auth.user.unreadNotifications ?? 0,
    sessionExpiresAt: auth.expiresAt,
  });
}

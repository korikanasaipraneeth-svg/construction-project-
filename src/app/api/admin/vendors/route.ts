import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;

  const sp = request.nextUrl.searchParams;
  const status = sanitizeText(sp.get("status") || "ALL", 32);
  const q = sanitizeText(sp.get("q") || "", 120);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status && status !== "ALL") {
    params.push(status);
    conditions.push(`vp.approval_status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(vp.company_name ILIKE $${params.length} OR u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR vp.gstin ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query(
    `SELECT u.id, u.email, u.full_name, u.phone, u.email_verified, u.is_active, u.created_at,
            vp.company_name, vp.authorized_signatory, vp.gstin, vp.cin_msme, vp.rera_registration,
            vp.vendor_type, vp.business_address, vp.vendor_category, vp.annual_turnover,
            vp.approval_status, vp.compliance_status, vp.rejection_reason, vp.requested_documents,
            vp.approved_at, vp.rejected_at, vp.suspended_at,
            (SELECT COUNT(*)::int FROM properties p WHERE p.vendor_id = u.id AND p.deleted_at IS NULL) AS properties_count,
            (SELECT COUNT(*)::int FROM enquiries e WHERE e.vendor_id = u.id) AS enquiries_count,
            (SELECT COUNT(*)::int FROM bookings b WHERE b.vendor_id = u.id) AS bookings_count,
            (SELECT COUNT(*)::int FROM documents d WHERE d.user_id = u.id) AS documents_count
     FROM vendor_profiles vp
     JOIN users u ON u.id = vp.user_id
     ${whereClause}
     ORDER BY
       CASE vp.approval_status
         WHEN 'PENDING' THEN 1
         WHEN 'DOCUMENTS_REQUIRED' THEN 2
         WHEN 'APPROVED' THEN 3
         WHEN 'REJECTED' THEN 4
         WHEN 'SUSPENDED' THEN 5
         ELSE 6
       END,
       u.created_at DESC
     LIMIT 200`,
    params
  );

  return jsonNoStore({ vendors: res.rows });
}

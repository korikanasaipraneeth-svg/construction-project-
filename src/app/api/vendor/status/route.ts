import { NextRequest } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { notifyAdmins } from "@/lib/notifications";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["vendor"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const [profileRes, docsRes, historyRes] = await Promise.all([
    query(
      `SELECT vp.*, u.email, u.full_name, u.phone, u.email_verified, u.is_active, u.created_at AS registered_at
       FROM vendor_profiles vp
       JOIN users u ON u.id = vp.user_id
       WHERE vp.user_id = $1 LIMIT 1`,
      [auth.user.id]
    ),
    query(
      `SELECT d.id, d.original_filename, d.mime_type, d.size_bytes, d.category, d.status, d.created_at
       FROM documents d
       WHERE d.user_id = $1
       ORDER BY d.created_at DESC`,
      [auth.user.id]
    ),
    query(
      `SELECT h.id, h.previous_status, h.new_status, h.action, h.reason, h.requested_documents, h.created_at
       FROM vendor_approval_history h
       WHERE h.vendor_user_id = $1
       ORDER BY h.created_at DESC
       LIMIT 20`,
      [auth.user.id]
    ),
  ]);

  if (profileRes.rowCount === 0) {
    return jsonNoStore({ error: "Vendor profile not found." }, 404);
  }

  return jsonNoStore({
    vendorProfile: profileRes.rows[0],
    documents: docsRes.rows,
    history: historyRes.rows,
  });
}

const resubmitSchema = z.object({
  note: z.string().trim().max(1000).optional().or(z.literal("")),
});

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["vendor"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = resubmitSchema.safeParse(parsed.data || {});
  if (!validated.success) {
    return jsonNoStore({ error: "Invalid resubmission note." }, 422);
  }

  const vpRes = await query<{ approval_status: string; company_name: string }>(
    `SELECT approval_status, company_name FROM vendor_profiles WHERE user_id = $1 LIMIT 1`,
    [auth.user.id]
  );
  if (vpRes.rowCount === 0) return jsonNoStore({ error: "Vendor profile not found." }, 404);

  const currentStatus = vpRes.rows[0].approval_status;
  if (currentStatus === "SUSPENDED") {
    return jsonNoStore({ error: "Suspended accounts cannot self-resubmit. Contact Admin." }, 403);
  }
  if (currentStatus === "APPROVED") {
    return jsonNoStore({ error: "Vendor account is already approved." }, 400);
  }

  const note = validated.data.note ? sanitizeText(validated.data.note, 1000) : "Vendor submitted updated compliance information/documents for review.";

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE vendor_profiles
       SET approval_status = 'PENDING', compliance_status = 'pending_review'
       WHERE user_id = $1`,
      [auth.user.id]
    );
    await client.query(
      `INSERT INTO vendor_approval_history (vendor_user_id, previous_status, new_status, action, reason, actor_user_id)
       VALUES ($1, $2, 'PENDING', 'RESUBMITTED', $3, $1)`,
      [auth.user.id, currentStatus, note]
    );
  });

  await notifyAdmins({
    title: "Vendor Application Resubmitted",
    message: `${vpRes.rows[0].company_name} resubmitted compliance details for approval.`,
    type: "vendor",
    linkUrl: "/dashboard/admin/vendors",
  });

  return jsonNoStore({ resubmitted: true, approvalStatus: "PENDING" });
}

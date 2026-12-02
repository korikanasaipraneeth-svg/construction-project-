import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { vendorApprovalActionSchema } from "@/lib/validation";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";
import { logSecurityEvent } from "@/lib/audit";
import { sendTemplatedEmail } from "@/lib/mailer";
import { invalidatePublicPropertiesCache } from "@/lib/public-cache";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid vendor ID." }, 400);

  const [vendorRes, docsRes, propsRes, historyRes] = await Promise.all([
    query(
      `SELECT u.id, u.email, u.full_name, u.phone, u.email_verified, u.is_active, u.last_login_at, u.created_at,
              u.address, u.city, u.state, u.pincode,
              vp.*
       FROM vendor_profiles vp
       JOIN users u ON u.id = vp.user_id
       WHERE vp.user_id = $1 LIMIT 1`,
      [id]
    ),
    query(
      `SELECT id, original_filename, mime_type, size_bytes, category, status, created_at
       FROM documents WHERE user_id = $1 ORDER BY created_at DESC`,
      [id]
    ),
    query(
      `SELECT id, property_code, title, category, city, total_price, status, created_at
       FROM properties WHERE vendor_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
      [id]
    ),
    query(
      `SELECT h.*, u.full_name AS actor_name, u.email AS actor_email
       FROM vendor_approval_history h
       LEFT JOIN users u ON u.id = h.actor_user_id
       WHERE h.vendor_user_id = $1
       ORDER BY h.created_at DESC`,
      [id]
    ),
  ]);

  if (vendorRes.rowCount === 0) return jsonNoStore({ error: "Vendor not found." }, 404);

  return jsonNoStore({
    vendor: vendorRes.rows[0],
    documents: docsRes.rows,
    properties: propsRes.rows,
    history: historyRes.rows,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid vendor ID." }, 400);

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = vendorApprovalActionSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid action." }, 422);
  }

  const input = validated.data;
  const reason = input.reason ? sanitizeText(input.reason, 1000) : "";

  if ((input.action === "REJECT" || input.action === "SUSPEND") && !reason) {
    return jsonNoStore({ error: "A clear reason is required when rejecting or suspending a vendor." }, 422);
  }
  if (input.action === "REQUEST_DOCUMENTS" && (!input.requestedDocuments || input.requestedDocuments.length === 0) && !reason) {
    return jsonNoStore({ error: "Specify which documents or information are requested." }, 422);
  }

  const vpRes = await query<{ approval_status: string; company_name: string; email: string }>(
    `SELECT vp.approval_status, vp.company_name, u.email
     FROM vendor_profiles vp
     JOIN users u ON u.id = vp.user_id
     WHERE vp.user_id = $1 LIMIT 1`,
    [id]
  );
  if (vpRes.rowCount === 0) return jsonNoStore({ error: "Vendor not found." }, 404);
  const current = vpRes.rows[0];

  let nextApprovalStatus = current.approval_status;
  let nextComplianceStatus = "pending_review";
  if (input.action === "APPROVE" || input.action === "REACTIVATE") {
    nextApprovalStatus = "APPROVED";
    nextComplianceStatus = "approved";
  } else if (input.action === "REJECT") {
    nextApprovalStatus = "REJECTED";
    nextComplianceStatus = "suspended";
  } else if (input.action === "REQUEST_DOCUMENTS") {
    nextApprovalStatus = "DOCUMENTS_REQUIRED";
    nextComplianceStatus = "pending_review";
  } else if (input.action === "SUSPEND") {
    nextApprovalStatus = "SUSPENDED";
    nextComplianceStatus = "suspended";
  }

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE vendor_profiles
       SET approval_status = $2::varchar,
           compliance_status = $3::varchar,
           identity_verified = CASE WHEN $2::text = 'APPROVED' THEN TRUE ELSE identity_verified END,
           rejection_reason = CASE
             WHEN $2::text IN ('REJECTED', 'SUSPENDED', 'DOCUMENTS_REQUIRED') THEN $4::text
             WHEN $2::text = 'APPROVED' THEN NULL
             ELSE rejection_reason
           END,
           requested_documents = CASE
             WHEN $2::text = 'DOCUMENTS_REQUIRED' THEN $5::jsonb
             WHEN $2::text = 'APPROVED' THEN '[]'::jsonb
             ELSE requested_documents
           END,
           approved_by = CASE WHEN $2::text = 'APPROVED' THEN $6::uuid ELSE approved_by END,
           approved_at = CASE WHEN $2::text = 'APPROVED' THEN NOW() ELSE approved_at END,
           rejected_by = CASE WHEN $2::text = 'REJECTED' THEN $6::uuid ELSE rejected_by END,
           rejected_at = CASE WHEN $2::text = 'REJECTED' THEN NOW() ELSE rejected_at END,
           suspended_by = CASE WHEN $2::text = 'SUSPENDED' THEN $6::uuid ELSE suspended_by END,
           suspended_at = CASE WHEN $2::text = 'SUSPENDED' THEN NOW() ELSE suspended_at END
       WHERE user_id = $1::uuid`,
      [
        id,
        nextApprovalStatus,
        nextComplianceStatus,
        reason || null,
        JSON.stringify(input.requestedDocuments || []),
        auth.user.id,
      ]
    );

    await client.query(
      `INSERT INTO vendor_approval_history (
        vendor_user_id, previous_status, new_status, action, reason, requested_documents, actor_user_id
      ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)`,
      [
        id,
        current.approval_status,
        nextApprovalStatus,
        input.action,
        reason || null,
        JSON.stringify(input.requestedDocuments || []),
        auth.user.id,
      ]
    );

    // Immediately revoke active sessions & refresh tokens when suspended or rejected
    if (nextApprovalStatus === "SUSPENDED" || nextApprovalStatus === "REJECTED") {
      await client.query(
        `UPDATE sessions SET revoked_at = NOW(), revoke_reason = $2
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [id, `vendor_${nextApprovalStatus.toLowerCase()}`]
      );
    }

    if (nextApprovalStatus === "SUSPENDED") {
      await client.query(
        `UPDATE properties SET status = 'SUSPENDED'
         WHERE vendor_id = $1 AND status IN ('PUBLISHED', 'APPROVED', 'PENDING_APPROVAL') AND deleted_at IS NULL`,
        [id]
      );
    }
  });

  const notifTitle =
    nextApprovalStatus === "APPROVED"
      ? "Vendor Account Approved!"
      : nextApprovalStatus === "REJECTED"
      ? "Vendor Application Rejected"
      : nextApprovalStatus === "DOCUMENTS_REQUIRED"
      ? "Additional Documents Requested"
      : "Vendor Account Suspended";

  const notifMsg =
    nextApprovalStatus === "APPROVED"
      ? `Congratulations! ${current.company_name} has been approved by Admin. You now have full access to the Vendor Dashboard.`
      : nextApprovalStatus === "DOCUMENTS_REQUIRED"
      ? `Admin requested additional verification documents: ${(input.requestedDocuments || []).join(", ") || reason}`
      : `Account status changed to ${nextApprovalStatus}. Reason: ${reason}`;

  await createNotification({
    userId: id,
    title: notifTitle,
    message: notifMsg,
    type: "vendor",
    linkUrl: nextApprovalStatus === "APPROVED" ? "/dashboard/vendor" : "/vendor/pending",
  });

  void sendTemplatedEmail({
    to: current.email,
    template: "general_notification",
    payload: {
      fullName: current.company_name,
      title: notifTitle,
      categoryLabel: "Vendor Compliance Update",
      message: notifMsg,
      ctaLabel: nextApprovalStatus === "APPROVED" ? "Open Vendor Dashboard" : "View Application Status",
      portalPath: nextApprovalStatus === "APPROVED" ? "/dashboard/vendor" : "/vendor/pending",
    },
  }).catch(() => {});

  invalidatePublicPropertiesCache();

  await logSecurityEvent({
    eventType: `vendor_${input.action.toLowerCase()}`,
    severity: nextApprovalStatus === "SUSPENDED" ? "warning" : "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "vendor_profiles",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: {
      previousStatus: current.approval_status,
      newStatus: nextApprovalStatus,
      reason,
    },
  });

  return jsonNoStore({
    updated: true,
    vendorUserId: id,
    approvalStatus: nextApprovalStatus,
  });
}

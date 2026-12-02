import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { propertyApprovalActionSchema } from "@/lib/validation";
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
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid property ID." }, 400);

  const [propRes, mediaRes, docsRes, historyRes] = await Promise.all([
    query(
      `SELECT p.*, u.full_name AS vendor_name, u.email AS vendor_email, u.phone AS vendor_phone,
              vp.company_name AS vendor_company, vp.approval_status AS vendor_approval_status
       FROM properties p
       JOIN users u ON u.id = p.vendor_id
       JOIN vendor_profiles vp ON vp.user_id = u.id
       WHERE p.id = $1 AND p.deleted_at IS NULL LIMIT 1`,
      [id]
    ),
    query(
      `SELECT id, media_type,
              CASE WHEN document_id IS NOT NULL THEN '/api/property-media/' || id::text ELSE url END AS url,
              caption, is_primary, display_order
       FROM property_media WHERE property_id = $1 ORDER BY display_order ASC`,
      [id]
    ),
    query(
      `SELECT pd.*, d.original_filename, d.mime_type, d.size_bytes
       FROM property_documents pd
       LEFT JOIN documents d ON d.id = pd.document_id
       WHERE pd.property_id = $1 ORDER BY pd.created_at DESC`,
      [id]
    ),
    query(
      `SELECT h.*, u.full_name AS actor_name, u.email AS actor_email
       FROM property_approval_history h
       LEFT JOIN users u ON u.id = h.actor_user_id
       WHERE h.property_id = $1 ORDER BY h.created_at DESC`,
      [id]
    ),
  ]);

  if (propRes.rowCount === 0) return jsonNoStore({ error: "Property not found." }, 404);

  return jsonNoStore({
    property: propRes.rows[0],
    media: mediaRes.rows,
    documents: docsRes.rows,
    approvalHistory: historyRes.rows,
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
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid property ID." }, 400);

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = propertyApprovalActionSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid action." }, 422);
  }

  const input = validated.data;
  const reason = input.reason ? sanitizeText(input.reason, 1000) : "";

  if ((input.action === "REJECT" || input.action === "SUSPEND") && !reason) {
    return jsonNoStore({ error: "A reason is required when rejecting or suspending a property." }, 422);
  }

  const propRes = await query<{
    id: string;
    vendor_id: string;
    vendor_email: string;
    vendor_name: string;
    title: string;
    property_code: string;
    status: string;
    vendor_approval_status: string;
  }>(
    `SELECT p.id, p.vendor_id, u.email AS vendor_email, u.full_name AS vendor_name,
            p.title, p.property_code, p.status, vp.approval_status AS vendor_approval_status
     FROM properties p
     JOIN users u ON u.id = p.vendor_id
     JOIN vendor_profiles vp ON vp.user_id = p.vendor_id
     WHERE p.id = $1 AND p.deleted_at IS NULL LIMIT 1`,
    [id]
  );

  if (propRes.rowCount === 0) return jsonNoStore({ error: "Property not found." }, 404);
  const prop = propRes.rows[0];

  if (input.action === "APPROVE_AND_PUBLISH" && prop.vendor_approval_status !== "APPROVED") {
    return jsonNoStore(
      { error: "Cannot publish a property whose vendor is not currently APPROVED." },
      400
    );
  }

  let nextStatus = prop.status;
  if (input.action === "APPROVE_AND_PUBLISH") nextStatus = "PUBLISHED";
  else if (input.action === "REJECT") nextStatus = "REJECTED";
  else if (input.action === "REQUEST_DOCUMENTS") nextStatus = "DRAFT";
  else if (input.action === "UNPUBLISH") nextStatus = "APPROVED";
  else if (input.action === "SUSPEND") nextStatus = "SUSPENDED";
  else if (input.action === "MARK_RESERVED") nextStatus = "RESERVED";
  else if (input.action === "MARK_SOLD") nextStatus = "SOLD";

  await withTransaction(async (client) => {
    if (input.action === "FEATURE" || input.action === "UNFEATURE") {
      await client.query(`UPDATE properties SET is_featured = $2 WHERE id = $1`, [
        id,
        input.action === "FEATURE",
      ]);
    } else if (input.action === "CLEAR_REPORT") {
      await client.query(`UPDATE properties SET is_reported = FALSE, report_reason = NULL WHERE id = $1`, [id]);
    } else {
      await client.query(
        `UPDATE properties
         SET status = $2::varchar,
             rejection_reason = CASE WHEN $2::text IN ('REJECTED', 'SUSPENDED', 'DRAFT') AND $3::text <> '' THEN $3::text WHEN $2::text = 'PUBLISHED' THEN NULL ELSE rejection_reason END,
             requested_documents = CASE WHEN $4::text = 'REQUEST_DOCUMENTS' THEN $5::jsonb ELSE requested_documents END,
             approved_by = CASE WHEN $2::text = 'PUBLISHED' THEN $6::uuid ELSE approved_by END,
             approved_at = CASE WHEN $2::text = 'PUBLISHED' THEN COALESCE(approved_at, NOW()) ELSE approved_at END,
             published_at = CASE WHEN $2::text = 'PUBLISHED' THEN NOW() ELSE published_at END
         WHERE id = $1::uuid`,
        [
          id,
          nextStatus,
          reason,
          input.action,
          JSON.stringify(input.requestedDocuments || []),
          auth.user.id,
        ]
      );
    }

    await client.query(
      `INSERT INTO property_approval_history (
        property_id, previous_status, new_status, action, reason, requested_documents, actor_user_id
      ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)`,
      [
        id,
        prop.status,
        nextStatus,
        input.action,
        reason || null,
        JSON.stringify(input.requestedDocuments || []),
        auth.user.id,
      ]
    );
  });

  // Notify vendor
  const vendorPropMessage =
    input.action === "APPROVE_AND_PUBLISH"
      ? `Your property "${prop.title}" has been approved and published on the marketplace.`
      : reason
      ? `Property "${prop.title}" status updated (${nextStatus}). Note: ${reason}`
      : `Property "${prop.title}" updated (${input.action}).`;

  await createNotification({
    userId: prop.vendor_id,
    title: `Property ${input.action.replace(/_/g, " ")}: ${prop.property_code}`,
    message: vendorPropMessage,
    type: "property",
    linkUrl: "/dashboard/vendor/properties",
  });

  void sendTemplatedEmail({
    to: prop.vendor_email,
    template: "project_notification",
    payload: {
      fullName: prop.vendor_name,
      projectTitle: prop.title,
      referenceCode: prop.property_code,
      statusLabel: nextStatus,
      summary: vendorPropMessage,
      portalPath: "/dashboard/vendor/properties",
    },
  }).catch(() => {});

  // Notify wishlisted buyers if property availability status changed (single batch INSERT)
  if (nextStatus !== prop.status && ["RESERVED", "SOLD", "SUSPENDED", "PUBLISHED"].includes(nextStatus)) {
    await query(
      `INSERT INTO notifications (user_id, title, message, type, link_url)
       SELECT w.user_id, $2, $3, 'property', '/dashboard/user/wishlist'
       FROM wishlists w
       WHERE w.property_id = $1`,
      [
        id,
        "Saved Property Availability Update",
        `"${prop.title}" (${prop.property_code}) is now ${nextStatus}.`,
      ]
    );
  }

  invalidatePublicPropertiesCache();

  await logSecurityEvent({
    eventType: `admin_property_${input.action.toLowerCase()}`,
    severity: input.action === "SUSPEND" ? "warning" : "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "properties",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { previousStatus: prop.status, newStatus: nextStatus, reason },
  });

  return jsonNoStore({ updated: true, propertyId: id, status: nextStatus });
}

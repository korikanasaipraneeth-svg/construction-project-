import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { deleteStoredObject } from "@/lib/storage";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { propertyUpsertSchema } from "@/lib/validation";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";
import { notifyAdmins } from "@/lib/notifications";
import { logSecurityEvent } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { isSafeMediaUrl } from "@/lib/vendor-properties";
import { invalidatePublicPropertiesCache } from "@/lib/public-cache";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid property ID." }, 400);

  const rl = await checkRateLimit(`vendor:props:mutate:${auth.user.id}`, 40, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many property update requests. Please wait." }, 429);
  }

  const propRes = await query<{ vendor_id: string; [key: string]: unknown }>(
    `SELECT id, vendor_id, property_code, title, slug, category, listing_purpose, property_type,
            country, state, district, city, locality, pincode, full_address, latitude, longitude,
            total_area, area_unit, plot_dimensions, facing, bedrooms, bathrooms, floors,
            construction_status, specifications, total_price, price_per_sqft, negotiable,
            maintenance_charges, amenities, description, highlights, nearby_facilities,
            status, is_featured, rejection_reason, requested_documents, views_count,
            created_at, updated_at
     FROM properties
     WHERE id = $1 AND deleted_at IS NULL
     LIMIT 1`,
    [id]
  );
  if (propRes.rowCount === 0) return jsonNoStore({ error: "Property not found." }, 404);
  if (propRes.rows[0].vendor_id !== auth.user.id) {
    await logSecurityEvent({
      eventType: "idor_attempt_blocked",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: "properties",
      targetId: id,
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
      status: "blocked",
    });
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  const [mediaRes, docsRes, historyRes] = await Promise.all([
    query(
      `SELECT id, media_type,
              CASE WHEN document_id IS NOT NULL THEN '/api/property-media/' || id::text ELSE url END AS url,
              document_id, caption, is_primary, display_order
       FROM property_media WHERE property_id = $1 ORDER BY display_order ASC`,
      [id]
    ),
    query(
      `SELECT pd.id, pd.document_id, pd.doc_type, pd.title, pd.status, pd.reviewer_notes,
              d.original_filename, d.mime_type, d.size_bytes
       FROM property_documents pd
       LEFT JOIN documents d ON d.id = pd.document_id
       WHERE pd.property_id = $1 ORDER BY pd.created_at DESC`,
      [id]
    ),
    query(
      `SELECT id, previous_status, new_status, action, reason, requested_documents, created_at
       FROM property_approval_history WHERE property_id = $1 ORDER BY created_at DESC`,
      [id]
    ),
  ]);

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
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid property ID." }, 400);

  const rl = await checkRateLimit(`vendor:props:mutate:${auth.user.id}`, 40, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many property update requests. Please wait." }, 429);
  }

  const existingRes = await query<{ vendor_id: string; status: string; title: string; property_code: string }>(
    `SELECT vendor_id, status, title, property_code FROM properties WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
    [id]
  );
  if (existingRes.rowCount === 0) return jsonNoStore({ error: "Property not found." }, 404);
  const existing = existingRes.rows[0];

  if (existing.vendor_id !== auth.user.id) {
    return jsonNoStore({ error: "Forbidden." }, 403);
  }
  if (existing.status === "SUSPENDED") {
    return jsonNoStore({ error: "Suspended properties cannot be edited by vendor." }, 403);
  }

  const parsed = await parseJsonBody(request, 64 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = propertyUpsertSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid property update." },
      422
    );
  }

  const input = validated.data;
  const nextStatus = input.submitForApproval
    ? "PENDING_APPROVAL"
    : existing.status === "PUBLISHED"
    ? "PENDING_APPROVAL" // Any material edit to a published listing requires re-approval
    : existing.status;

  const removedMediaDocIds: string[] = [];

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE properties SET
        title = $2, category = $3, listing_purpose = $4, property_type = $5,
        country = $6, state = $7, district = $8, city = $9, locality = $10, pincode = $11,
        full_address = $12, latitude = $13, longitude = $14,
        total_area = $15, area_unit = $16, plot_dimensions = $17, facing = $18,
        bedrooms = $19, bathrooms = $20, floors = $21, construction_status = $22,
        specifications = $23::jsonb, total_price = $24, price_per_sqft = $25,
        negotiable = $26, maintenance_charges = $27, amenities = $28::jsonb,
        description = $29, highlights = $30::jsonb, nearby_facilities = $31::jsonb,
        status = $32
       WHERE id = $1 AND vendor_id = $33`,
      [
        id,
        sanitizeText(input.title, 220),
        input.category,
        input.listingPurpose,
        sanitizeText(input.propertyType, 80),
        sanitizeText(input.country, 80),
        sanitizeText(input.state, 100),
        input.district ? sanitizeText(input.district, 100) : null,
        sanitizeText(input.city, 100),
        sanitizeText(input.locality, 150),
        input.pincode ? sanitizeText(input.pincode, 20) : null,
        sanitizeText(input.fullAddress, 600),
        input.latitude ?? null,
        input.longitude ?? null,
        input.totalArea,
        input.areaUnit,
        input.plotDimensions ? sanitizeText(input.plotDimensions, 100) : null,
        input.facing ? sanitizeText(input.facing, 40) : null,
        input.bedrooms ?? null,
        input.bathrooms ?? null,
        input.floors ? sanitizeText(input.floors, 60) : null,
        input.constructionStatus ? sanitizeText(input.constructionStatus, 80) : null,
        JSON.stringify(input.specifications || {}),
        input.totalPrice,
        input.pricePerSqft ?? null,
        input.negotiable,
        input.maintenanceCharges ?? null,
        JSON.stringify(input.amenities || []),
        sanitizeText(input.description, 5000),
        JSON.stringify(input.highlights || []),
        JSON.stringify(input.nearbyFacilities || []),
        nextStatus,
        auth.user.id,
      ]
    );

    if (Array.isArray(parsed.data && (parsed.data as { media?: unknown }).media)) {
      const prevDocsRes = await client.query<{ document_id: string }>(
        `SELECT DISTINCT document_id FROM property_media WHERE property_id = $1 AND document_id IS NOT NULL`,
        [id]
      );
      const prevDocIds = prevDocsRes.rows.map((r) => r.document_id);
      const retainedDocIds = new Set<string>();

      await client.query(`DELETE FROM property_media WHERE property_id = $1`, [id]);
      let videoAttached = false;
      for (let i = 0; i < (input.media || []).length; i++) {
        const m = input.media[i];
        if (!m.url && !m.documentId) continue;
        if (m.url && !isSafeMediaUrl(m.url)) continue;
        if (m.mediaType === "VIDEO") {
          if (videoAttached) continue;
          videoAttached = true;
        }
        if (m.documentId) {
          const ownDoc = await client.query(
            `SELECT 1 FROM documents WHERE id = $1 AND user_id = $2`,
            [m.documentId, auth.user.id]
          );
          if (ownDoc.rowCount === 0) {
            await logSecurityEvent({
              eventType: "idor_attempt_blocked",
              severity: "warning",
              actorUserId: auth.user.id,
              actorEmail: auth.user.email,
              targetResource: "documents",
              targetId: m.documentId,
              ipAddress: getClientIp(request),
              userAgent: getUserAgent(request),
              status: "blocked",
            });
            continue;
          }
          retainedDocIds.add(m.documentId);
        }
        await client.query(
          `INSERT INTO property_media (property_id, media_type, url, document_id, caption, is_primary, display_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            id,
            m.mediaType,
            m.url ? sanitizeText(m.url, 1000) : null,
            m.documentId || null,
            m.caption ? sanitizeText(m.caption, 200) : null,
            m.mediaType === "IMAGE" && Boolean(m.isPrimary || i === 0),
            i,
          ]
        );
      }

      for (const prevDocId of prevDocIds) {
        if (!retainedDocIds.has(prevDocId)) {
          removedMediaDocIds.push(prevDocId);
        }
      }
    }

    if (Array.isArray((parsed.data as { documents?: unknown }).documents)) {
      await client.query(`DELETE FROM property_documents WHERE property_id = $1`, [id]);
      for (const d of input.documents || []) {
        const ownDoc = await client.query(
          `SELECT 1 FROM documents WHERE id = $1 AND user_id = $2`,
          [d.documentId, auth.user.id]
        );
        if (ownDoc.rowCount === 0) continue;
        await client.query(
          `INSERT INTO property_documents (property_id, document_id, doc_type, title, status)
           VALUES ($1,$2,$3,$4,'PENDING')`,
          [id, d.documentId, d.docType, sanitizeText(d.title, 200)]
        );
      }
    }

    if (nextStatus !== existing.status || input.submitForApproval) {
      await client.query(
        `INSERT INTO property_approval_history (property_id, previous_status, new_status, action, reason, actor_user_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          id,
          existing.status,
          nextStatus,
          existing.status === "REJECTED" ? "RESUBMITTED" : "UPDATED",
          input.submitForApproval ? "Submitted for Admin approval." : "Updated property details.",
          auth.user.id,
        ]
      );
    }
  });

  // Safe cleanup of unreferenced media documents after replacement/removal
  if (removedMediaDocIds.length > 0) {
    for (const docId of removedMediaDocIds) {
      try {
        const refRes = await query<{ cnt: number }>(
          `SELECT (
             (SELECT COUNT(*)::int FROM property_media WHERE document_id = $1) +
             (SELECT COUNT(*)::int FROM property_documents WHERE document_id = $1)
           ) AS cnt`,
          [docId]
        );
        if ((refRes.rows[0]?.cnt || 0) > 0) continue;

        const delRes = await query<{ stored_filename: string }>(
          `DELETE FROM documents WHERE id = $1 AND user_id = $2 RETURNING stored_filename`,
          [docId, auth.user.id]
        );
        const storedFilename = delRes.rows[0]?.stored_filename;
        if (storedFilename) {
          const sharedRes = await query<{ cnt: number }>(
            `SELECT COUNT(*)::int AS cnt FROM documents WHERE stored_filename = $1`,
            [storedFilename]
          );
          if ((sharedRes.rows[0]?.cnt || 0) === 0) {
            await deleteStoredObject(storedFilename);
          }
        }
      } catch {
        // Non-fatal cleanup failure
      }
    }
  }

  if (nextStatus === "PENDING_APPROVAL") {
    await notifyAdmins({
      title: `Property Approval Requested: ${existing.property_code}`,
      message: `${auth.user.vendorCompanyName || auth.user.fullName} submitted "${sanitizeText(input.title, 120)}" for approval.`,
      type: "property",
      linkUrl: "/dashboard/admin/properties",
    });
  }

  await logSecurityEvent({
    eventType: "vendor_property_updated",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "properties",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { previousStatus: existing.status, newStatus: nextStatus },
  });

  invalidatePublicPropertiesCache();

  return jsonNoStore({ updated: true, status: nextStatus });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid property ID." }, 400);

  const rl = await checkRateLimit(`vendor:props:mutate:${auth.user.id}`, 40, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many property update requests. Please wait." }, 429);
  }

  const propRes = await query<{ vendor_id: string; status: string }>(
    `SELECT vendor_id, status FROM properties WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
    [id]
  );
  if (propRes.rowCount === 0) return jsonNoStore({ error: "Property not found." }, 404);
  if (propRes.rows[0].vendor_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);
  if (!["DRAFT", "REJECTED"].includes(propRes.rows[0].status)) {
    return jsonNoStore(
      { error: "Only DRAFT or REJECTED properties can be deleted by the vendor." },
      400
    );
  }

  await query(`UPDATE properties SET deleted_at = NOW() WHERE id = $1 AND vendor_id = $2`, [
    id,
    auth.user.id,
  ]);

  await logSecurityEvent({
    eventType: "vendor_property_deleted",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "properties",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
  });

  invalidatePublicPropertiesCache();

  return jsonNoStore({ deleted: true, id });
}

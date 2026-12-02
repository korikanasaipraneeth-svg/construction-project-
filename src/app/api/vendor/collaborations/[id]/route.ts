import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { propertyCollaborationActionSchema } from "@/lib/validation";
import { createNotification } from "@/lib/notifications";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";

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

  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid collaboration identifier." }, 400);
  }

  const colRes = await query<{
    id: string;
    collaboration_code: string;
    property_id: string;
    owner_vendor_id: string;
    requester_vendor_id: string;
    connection_id: string | null;
    status: string;
    purpose: string;
    buyer_requirement: string;
    buyer_budget_range: string | null;
    required_property_type: string | null;
    preferred_location: string | null;
    message: string | null;
    response_note: string | null;
    share_owner_contact: boolean;
    responded_at: Date | null;
    completed_at: Date | null;
    closed_at: Date | null;
    created_at: Date;
    property_code: string;
    property_title: string;
    property_category: string;
    property_listing_purpose: string;
    property_city: string;
    property_locality: string;
    property_state: string;
    property_total_area: string | number;
    property_area_unit: string;
    property_total_price: string | number;
    property_status: string;
    property_description: string;
    owner_name: string;
    owner_company: string;
    owner_email: string;
    owner_phone: string | null;
    owner_business_address: string | null;
    owner_contact_privacy: string;
    requester_name: string;
    requester_company: string;
    requester_email: string;
    requester_phone: string | null;
    requester_contact_privacy: string;
  }>(
    `SELECT pc.*,
            p.property_code, p.title AS property_title, p.category AS property_category,
            p.listing_purpose AS property_listing_purpose, p.city AS property_city,
            p.locality AS property_locality, p.state AS property_state,
            p.total_area AS property_total_area, p.area_unit AS property_area_unit,
            p.total_price AS property_total_price, p.status AS property_status,
            p.description AS property_description,
            uo.full_name AS owner_name, vpo.company_name AS owner_company,
            uo.email AS owner_email, uo.phone AS owner_phone,
            vpo.business_address AS owner_business_address, vpo.contact_privacy AS owner_contact_privacy,
            ur.full_name AS requester_name, vpr.company_name AS requester_company,
            ur.email AS requester_email, ur.phone AS requester_phone,
            vpr.contact_privacy AS requester_contact_privacy
     FROM property_collaborations pc
     JOIN properties p ON p.id = pc.property_id
     JOIN users uo ON uo.id = pc.owner_vendor_id
     JOIN vendor_profiles vpo ON vpo.user_id = uo.id
     JOIN users ur ON ur.id = pc.requester_vendor_id
     JOIN vendor_profiles vpr ON vpr.user_id = ur.id
     WHERE pc.id = $1
     LIMIT 1`,
    [id]
  );

  if (colRes.rowCount === 0) {
    return jsonNoStore({ error: "Collaboration not found." }, 404);
  }

  const c = colRes.rows[0];
  const isOwner = c.owner_vendor_id === auth.user.id;
  const isRequester = c.requester_vendor_id === auth.user.id;

  if (!isOwner && !isRequester) {
    await logSecurityEvent({
      eventType: "idor_attempt_blocked",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: "property_collaborations",
      targetId: id,
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
      status: "blocked",
    });
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  const [activitiesRes, ownDocsRes, connRes] = await Promise.all([
    query<{
      id: string;
      actor_user_id: string;
      actor_name: string;
      actor_company: string;
      activity_type: string;
      content: string;
      document_id: string | null;
      original_filename: string | null;
      mime_type: string | null;
      size_bytes: number | null;
      metadata: Record<string, unknown>;
      created_at: Date;
    }>(
      `SELECT ca.id, ca.actor_user_id, u.full_name AS actor_name, vp.company_name AS actor_company,
              ca.activity_type, ca.content, ca.document_id,
              d.original_filename, d.mime_type, d.size_bytes,
              ca.metadata, ca.created_at
       FROM collaboration_activities ca
       JOIN users u ON u.id = ca.actor_user_id
       LEFT JOIN vendor_profiles vp ON vp.user_id = u.id
       LEFT JOIN documents d ON d.id = ca.document_id
       WHERE ca.collaboration_id = $1
       ORDER BY ca.created_at ASC`,
      [id]
    ),
    query<{ id: string; original_filename: string; category: string; mime_type: string }>(
      `SELECT id, original_filename, category, mime_type
       FROM documents
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [auth.user.id]
    ),
    query<{ status: string }>(
      `SELECT status FROM mediator_connections
       WHERE LEAST(requester_id, recipient_id) = LEAST($1::uuid, $2::uuid)
         AND GREATEST(requester_id, recipient_id) = GREATEST($1::uuid, $2::uuid)
         AND status = 'ACCEPTED'
       LIMIT 1`,
      [c.owner_vendor_id, c.requester_vendor_id]
    ),
  ]);

  const isCollabActive = ["ACCEPTED", "ACTIVE", "COMPLETED"].includes(c.status);
  const isConnected = (connRes.rowCount || 0) > 0;

  // Strict contact sharing release checks
  const canSeeOwnerContact =
    isOwner ||
    (isCollabActive &&
      (c.share_owner_contact ||
        c.owner_contact_privacy === "COLLABORATION_ONLY" ||
        (c.owner_contact_privacy === "CONNECTIONS_ONLY" && isConnected)));

  const canSeeRequesterContact =
    isRequester ||
    (isCollabActive &&
      (c.requester_contact_privacy === "COLLABORATION_ONLY" ||
        (c.requester_contact_privacy === "CONNECTIONS_ONLY" && isConnected)));

  return jsonNoStore({
    collaboration: {
      id: c.id,
      collaborationCode: c.collaboration_code,
      status: c.status,
      roleInCollaboration: isOwner ? "OWNER" : "REQUESTER",
      purpose: c.purpose,
      buyerRequirement: c.buyer_requirement,
      buyerBudgetRange: c.buyer_budget_range,
      requiredPropertyType: c.required_property_type,
      preferredLocation: c.preferred_location,
      message: c.message,
      responseNote: c.response_note,
      shareOwnerContact: c.share_owner_contact,
      createdAt: c.created_at instanceof Date ? c.created_at.toISOString() : String(c.created_at),
      respondedAt: c.responded_at ? new Date(c.responded_at).toISOString() : null,
      completedAt: c.completed_at ? new Date(c.completed_at).toISOString() : null,
      closedAt: c.closed_at ? new Date(c.closed_at).toISOString() : null,
      property: {
        id: c.property_id,
        propertyCode: c.property_code,
        title: c.property_title,
        category: c.property_category,
        listingPurpose: c.property_listing_purpose,
        city: c.property_city,
        locality: c.property_locality,
        state: c.property_state,
        totalArea: Number(c.property_total_area),
        areaUnit: c.property_area_unit,
        totalPrice: Number(c.property_total_price),
        status: c.property_status,
        description: isCollabActive || isOwner ? c.property_description : undefined,
      },
      participants: {
        owner: {
          userId: c.owner_vendor_id,
          name: c.owner_name,
          company: c.owner_company,
          email: canSeeOwnerContact ? c.owner_email : null,
          phone: canSeeOwnerContact ? c.owner_phone : null,
          businessAddress: canSeeOwnerContact ? c.owner_business_address : null,
        },
        requester: {
          userId: c.requester_vendor_id,
          name: c.requester_name,
          company: c.requester_company,
          email: canSeeRequesterContact ? c.requester_email : null,
          phone: canSeeRequesterContact ? c.requester_phone : null,
        },
      },
    },
    activities: activitiesRes.rows.map((a) => ({
      ...a,
      created_at: a.created_at instanceof Date ? a.created_at.toISOString() : String(a.created_at),
    })),
    myDocuments: ownDocsRes.rows,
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

  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid collaboration identifier." }, 400);
  }

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = propertyCollaborationActionSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid collaboration action." },
      422
    );
  }

  const input = validated.data;
  const note = input.responseNote ? sanitizeText(input.responseNote, 1000) : null;

  const txResult = await withTransaction(async (client) => {
    const colRes = await client.query<{
      id: string;
      collaboration_code: string;
      owner_vendor_id: string;
      requester_vendor_id: string;
      status: string;
    }>(
      `SELECT id, collaboration_code, owner_vendor_id, requester_vendor_id, status
       FROM property_collaborations
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (colRes.rowCount === 0) {
      return { ok: false as const, statusCode: 404, error: "Collaboration not found." };
    }

    const col = colRes.rows[0];
    const isOwner = col.owner_vendor_id === auth.user.id;
    const isRequester = col.requester_vendor_id === auth.user.id;

    if (!isOwner && !isRequester) {
      await logSecurityEvent({
        eventType: "idor_attempt_blocked",
        severity: "warning",
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        targetResource: "property_collaborations",
        targetId: id,
        ipAddress: getClientIp(request),
        userAgent: getUserAgent(request),
        status: "blocked",
      });
      return { ok: false as const, statusCode: 403, error: "Forbidden." };
    }

    let nextStatus = col.status;

    if (input.action === "ACCEPT" || input.action === "REJECT") {
      if (!isOwner) {
        return {
          ok: false as const,
          statusCode: 403,
          error: "Only the listing mediator can accept or reject this collaboration request.",
        };
      }
      if (col.status !== "PENDING") {
        return {
          ok: false as const,
          statusCode: 409,
          error: `Cannot ${input.action.toLowerCase()} a collaboration in status '${col.status}'.`,
        };
      }
      nextStatus = input.action === "ACCEPT" ? "ACTIVE" : "REJECTED";
      await client.query(
        `UPDATE property_collaborations
         SET status = $2,
             response_note = COALESCE($3, response_note),
             share_owner_contact = COALESCE($4, share_owner_contact),
             responded_at = NOW()
         WHERE id = $1`,
        [id, nextStatus, note, input.action === "ACCEPT" ? Boolean(input.shareOwnerContact) : false]
      );
    } else if (input.action === "CANCEL") {
      if (!isRequester) {
        return {
          ok: false as const,
          statusCode: 403,
          error: "Only the requesting mediator can cancel a pending collaboration request.",
        };
      }
      if (col.status !== "PENDING") {
        return {
          ok: false as const,
          statusCode: 409,
          error: "Only PENDING collaboration requests can be cancelled.",
        };
      }
      nextStatus = "CANCELLED";
      await client.query(
        `UPDATE property_collaborations
         SET status = 'CANCELLED', response_note = COALESCE($2, response_note), responded_at = NOW()
         WHERE id = $1`,
        [id, note]
      );
    } else if (input.action === "COMPLETE") {
      if (!["ACCEPTED", "ACTIVE"].includes(col.status)) {
        return {
          ok: false as const,
          statusCode: 409,
          error: "Only active collaborations can be marked completed.",
        };
      }
      nextStatus = "COMPLETED";
      await client.query(
        `UPDATE property_collaborations
         SET status = 'COMPLETED', completed_at = NOW()
         WHERE id = $1`,
        [id]
      );
    } else if (input.action === "CLOSE") {
      if (!["ACCEPTED", "ACTIVE", "COMPLETED"].includes(col.status)) {
        return {
          ok: false as const,
          statusCode: 409,
          error: "Only active or completed collaborations can be closed.",
        };
      }
      nextStatus = "CLOSED";
      await client.query(
        `UPDATE property_collaborations
         SET status = 'CLOSED', closed_at = NOW()
         WHERE id = $1`,
        [id]
      );
    }

    await client.query(
      `INSERT INTO collaboration_activities (collaboration_id, actor_user_id, activity_type, content, metadata)
       VALUES ($1, $2, 'STATUS_CHANGE', $3, $4::jsonb)`,
      [
        id,
        auth.user.id,
        `Collaboration status updated from ${col.status} to ${nextStatus}.${note ? ` Note: ${note}` : ""}`,
        JSON.stringify({ previousStatus: col.status, newStatus: nextStatus }),
      ]
    );

    return {
      ok: true as const,
      collaborationCode: col.collaboration_code,
      status: nextStatus,
      otherUserId: isOwner ? col.requester_vendor_id : col.owner_vendor_id,
    };
  });

  if (!txResult.ok) {
    return jsonNoStore({ error: txResult.error }, txResult.statusCode);
  }

  await createNotification({
    userId: txResult.otherUserId,
    title: `Collaboration ${txResult.status}: ${txResult.collaborationCode}`,
    message: `${auth.user.vendorCompanyName || auth.user.fullName} marked collaboration ${txResult.collaborationCode} as ${txResult.status}.`,
    type: "collaboration",
    linkUrl: `/dashboard/vendor/collaborations/${id}`,
    metadata: { collaborationId: id, status: txResult.status },
  });

  await logSecurityEvent({
    eventType: `property_collaboration_${txResult.status.toLowerCase()}`,
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "property_collaborations",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
  });

  return jsonNoStore({ updated: true, id, status: txResult.status });
}

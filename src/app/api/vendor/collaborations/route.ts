import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { propertyCollaborationCreateSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateCollaborationCode } from "@/lib/mediator-network";
import { createNotification } from "@/lib/notifications";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const box = sanitizeText(request.nextUrl.searchParams.get("box") || "all", 24).toLowerCase();
  const statusFilter = sanitizeText(request.nextUrl.searchParams.get("status") || "", 24).toUpperCase();

  const conditions: string[] = ["(pc.owner_vendor_id = $1 OR pc.requester_vendor_id = $1)"];
  const params: unknown[] = [auth.user.id];

  if (box === "incoming") {
    conditions.push("pc.owner_vendor_id = $1 AND pc.status = 'PENDING'");
  } else if (box === "outgoing") {
    conditions.push("pc.requester_vendor_id = $1 AND pc.status = 'PENDING'");
  } else if (box === "active") {
    conditions.push("pc.status IN ('ACCEPTED', 'ACTIVE')");
  } else if (box === "history") {
    conditions.push("pc.status IN ('COMPLETED', 'CLOSED', 'REJECTED', 'CANCELLED')");
  }

  if (statusFilter && statusFilter !== "ALL") {
    params.push(statusFilter);
    conditions.push(`pc.status = $${params.length}`);
  }

  // Strictly avoid exposing private owner contact details unless ACCEPTED/ACTIVE & authorized
  const res = await query<{
    id: string;
    collaboration_code: string;
    property_id: string;
    property_code: string;
    property_title: string;
    property_category: string;
    property_city: string;
    property_locality: string;
    property_price: string | number;
    property_status: string;
    owner_vendor_id: string;
    requester_vendor_id: string;
    owner_name: string;
    owner_company: string;
    requester_name: string;
    requester_company: string;
    status: string;
    purpose: string;
    buyer_requirement: string;
    buyer_budget_range: string | null;
    required_property_type: string | null;
    preferred_location: string | null;
    message: string | null;
    response_note: string | null;
    share_owner_contact: boolean;
    created_at: Date;
    responded_at: Date | null;
    completed_at: Date | null;
  }>(
    `SELECT pc.id, pc.collaboration_code, pc.property_id,
            p.property_code, p.title AS property_title, p.category AS property_category,
            p.city AS property_city, p.locality AS property_locality,
            p.total_price AS property_price, p.status AS property_status,
            pc.owner_vendor_id, pc.requester_vendor_id,
            uo.full_name AS owner_name, vpo.company_name AS owner_company,
            ur.full_name AS requester_name, vpr.company_name AS requester_company,
            pc.status, pc.purpose, pc.buyer_requirement, pc.buyer_budget_range,
            pc.required_property_type, pc.preferred_location, pc.message,
            pc.response_note, pc.share_owner_contact,
            pc.created_at, pc.responded_at, pc.completed_at
     FROM property_collaborations pc
     JOIN properties p ON p.id = pc.property_id
     JOIN users uo ON uo.id = pc.owner_vendor_id
     JOIN vendor_profiles vpo ON vpo.user_id = uo.id
     JOIN users ur ON ur.id = pc.requester_vendor_id
     JOIN vendor_profiles vpr ON vpr.user_id = ur.id
     WHERE ${conditions.join(" AND ")}
     ORDER BY pc.updated_at DESC
     LIMIT 100`,
    params
  );

  const collaborations = res.rows.map((r) => ({
    ...r,
    property_price: Number(r.property_price),
    roleInCollaboration: r.owner_vendor_id === auth.user.id ? "OWNER" : "REQUESTER",
    created_at: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    responded_at: r.responded_at ? new Date(r.responded_at).toISOString() : null,
    completed_at: r.completed_at ? new Date(r.completed_at).toISOString() : null,
  }));

  return jsonNoStore({ collaborations });
}

export async function POST(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const rl = await checkRateLimit(`vendor:collab:create:${auth.user.id}`, 25, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Collaboration request rate limit exceeded. Please wait." }, 429);
  }

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = propertyCollaborationCreateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid collaboration request." },
      422
    );
  }

  const input = validated.data;
  const collaborationCode = await generateCollaborationCode();

  const txResult = await withTransaction(async (client) => {
    const propRes = await client.query<{
      id: string;
      vendor_id: string;
      title: string;
      property_code: string;
      status: string;
      owner_active: boolean;
      owner_approval: string;
    }>(
      `SELECT p.id, p.vendor_id, p.title, p.property_code, p.status,
              u.is_active AS owner_active, vp.approval_status AS owner_approval
       FROM properties p
       JOIN users u ON u.id = p.vendor_id
       JOIN vendor_profiles vp ON vp.user_id = u.id
       WHERE p.id = $1 AND p.deleted_at IS NULL
       LIMIT 1`,
      [input.propertyId]
    );

    if (propRes.rowCount === 0) {
      return { ok: false as const, statusCode: 404, error: "Property not found." };
    }

    const prop = propRes.rows[0];
    if (!prop.owner_active || prop.owner_approval !== "APPROVED") {
      return { ok: false as const, statusCode: 404, error: "Property listing is currently unavailable." };
    }
    if (!["PUBLISHED", "RESERVED", "APPROVED"].includes(prop.status)) {
      return {
        ok: false as const,
        statusCode: 400,
        error: "Collaboration can only be requested on published or approved properties.",
      };
    }
    if (prop.vendor_id === auth.user.id) {
      return {
        ok: false as const,
        statusCode: 400,
        error: "You cannot request collaboration on your own property.",
      };
    }

    // Strict Policy: Active ACCEPTED connection with listing mediator is required
    const connRes = await client.query<{ id: string }>(
      `SELECT id FROM mediator_connections
       WHERE LEAST(requester_id, recipient_id) = LEAST($1::uuid, $2::uuid)
         AND GREATEST(requester_id, recipient_id) = GREATEST($1::uuid, $2::uuid)
         AND status = 'ACCEPTED'
       LIMIT 1`,
      [auth.user.id, prop.vendor_id]
    );

    if (connRes.rowCount === 0) {
      return {
        ok: false as const,
        statusCode: 403,
        error: "An accepted mediator connection with the listing mediator is required before requesting property collaboration.",
      };
    }

    const dupRes = await client.query<{ id: string; status: string }>(
      `SELECT id, status FROM property_collaborations
       WHERE property_id = $1 AND requester_vendor_id = $2
         AND status IN ('PENDING', 'ACCEPTED', 'ACTIVE')
       FOR UPDATE`,
      [prop.id, auth.user.id]
    );

    if ((dupRes.rowCount || 0) > 0) {
      return {
        ok: false as const,
        statusCode: 409,
        error: `You already have a ${dupRes.rows[0].status.toLowerCase()} collaboration for this property.`,
      };
    }

    const ins = await client.query<{ id: string; collaboration_code: string; status: string }>(
      `INSERT INTO property_collaborations (
        collaboration_code, property_id, owner_vendor_id, requester_vendor_id, connection_id,
        status, purpose, buyer_requirement, buyer_budget_range, required_property_type,
        preferred_location, message
      ) VALUES ($1,$2,$3,$4,$5,'PENDING',$6,$7,$8,$9,$10,$11)
      RETURNING id, collaboration_code, status`,
      [
        collaborationCode,
        prop.id,
        prop.vendor_id,
        auth.user.id,
        connRes.rows[0].id,
        sanitizeText(input.purpose, 120),
        sanitizeText(input.buyerRequirement, 2000),
        input.buyerBudgetRange ? sanitizeText(input.buyerBudgetRange, 100) : null,
        input.requiredPropertyType ? sanitizeText(input.requiredPropertyType, 80) : null,
        input.preferredLocation ? sanitizeText(input.preferredLocation, 150) : null,
        input.message ? sanitizeText(input.message, 1500) : null,
      ]
    );

    const collab = ins.rows[0];

    await client.query(
      `INSERT INTO collaboration_activities (collaboration_id, actor_user_id, activity_type, content, metadata)
       VALUES ($1, $2, 'STATUS_CHANGE', $3, $4::jsonb)`,
      [
        collab.id,
        auth.user.id,
        `Collaboration request (${collab.collaboration_code}) submitted for ${prop.title}.`,
        JSON.stringify({ newStatus: "PENDING", purpose: sanitizeText(input.purpose, 120) }),
      ]
    );

    return {
      ok: true as const,
      collaboration: collab,
      ownerId: prop.vendor_id,
      propertyTitle: prop.title,
      propertyCode: prop.property_code,
    };
  });

  if (!txResult.ok) {
    return jsonNoStore({ error: txResult.error }, txResult.statusCode);
  }

  await createNotification({
    userId: txResult.ownerId,
    title: `Property Collaboration Request: ${txResult.collaboration.collaboration_code}`,
    message: `${auth.user.vendorCompanyName || auth.user.fullName} requested collaboration on "${txResult.propertyTitle}" (${txResult.propertyCode}).`,
    type: "collaboration",
    linkUrl: `/dashboard/vendor/collaborations/${txResult.collaboration.id}`,
    metadata: { collaborationId: txResult.collaboration.id, propertyId: input.propertyId },
  });

  await logSecurityEvent({
    eventType: "property_collaboration_requested",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "property_collaborations",
    targetId: txResult.collaboration.id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { propertyId: input.propertyId },
  });

  return jsonNoStore({ collaboration: txResult.collaboration }, 201);
}

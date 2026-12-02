import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { collaborationActivitySchema } from "@/lib/validation";
import { createNotification } from "@/lib/notifications";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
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
    owner_vendor_id: string;
    requester_vendor_id: string;
    status: string;
  }>(
    `SELECT id, collaboration_code, owner_vendor_id, requester_vendor_id, status
     FROM property_collaborations
     WHERE id = $1
     LIMIT 1`,
    [id]
  );

  if (colRes.rowCount === 0) {
    return jsonNoStore({ error: "Collaboration not found." }, 404);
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
      targetResource: "collaboration_activities",
      targetId: id,
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
      status: "blocked",
    });
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  if (!["ACCEPTED", "ACTIVE"].includes(col.status)) {
    return jsonNoStore(
      { error: "Messages and documents can only be added to active accepted collaborations." },
      409
    );
  }

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = collaborationActivitySchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid workspace activity payload." },
      422
    );
  }

  const input = validated.data;
  if (input.documentId) {
    // Strictly verify the sharing mediator owns the document
    const ownDoc = await query(
      `SELECT 1 FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [input.documentId, auth.user.id]
    );
    if (ownDoc.rowCount === 0) {
      await logSecurityEvent({
        eventType: "idor_attempt_blocked",
        severity: "warning",
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        targetResource: "documents",
        targetId: input.documentId,
        ipAddress: getClientIp(request),
        userAgent: getUserAgent(request),
        status: "blocked",
      });
      return jsonNoStore({ error: "You can only share documents that you own." }, 403);
    }
  }

  const ins = await query<{ id: string; created_at: Date }>(
    `INSERT INTO collaboration_activities (collaboration_id, actor_user_id, activity_type, content, document_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, created_at`,
    [
      id,
      auth.user.id,
      input.documentId ? "DOCUMENT_SHARE" : input.activityType,
      sanitizeText(input.content, 3000),
      input.documentId || null,
    ]
  );

  const otherUserId = isOwner ? col.requester_vendor_id : col.owner_vendor_id;
  await createNotification({
    userId: otherUserId,
    title: `Collaboration Activity: ${col.collaboration_code}`,
    message: `${auth.user.vendorCompanyName || auth.user.fullName} posted an update in collaboration ${col.collaboration_code}.`,
    type: "collaboration",
    linkUrl: `/dashboard/vendor/collaborations/${id}`,
    metadata: { collaborationId: id, activityId: ins.rows[0].id },
  });

  return jsonNoStore({ activity: ins.rows[0] }, 201);
}

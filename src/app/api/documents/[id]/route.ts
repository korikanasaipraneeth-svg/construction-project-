import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { getClientIp, getUserAgent, sanitizeFilename } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";
import { deleteStoredObject, readStoredObjectBuffer } from "@/lib/storage";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { requiredPermission: "documents:read_own" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid document identifier." }, 400);
  }

  const res = await query<{
    id: string;
    user_id: string;
    original_filename: string;
    stored_filename: string;
    mime_type: string;
  }>(
    `SELECT id, user_id, original_filename, stored_filename, mime_type
     FROM documents WHERE id = $1 LIMIT 1`,
    [id]
  );

  if (res.rowCount === 0) {
    return jsonNoStore({ error: "Document not found." }, 404);
  }

  const doc = res.rows[0];
  const canManageAll = auth.user.permissions.includes("documents:manage");
  if (!canManageAll && doc.user_id !== auth.user.id) {
    await logSecurityEvent({
      eventType: "idor_attempt_blocked",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: "documents",
      targetId: id,
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
      status: "blocked",
    });
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  const fileBuf = await readStoredObjectBuffer(doc.stored_filename);
  if (!fileBuf) {
    return jsonNoStore({ error: "Document file missing from storage." }, 404);
  }
  const isInline = request.nextUrl.searchParams.get("inline") === "1";
  const disposition = isInline && doc.mime_type.startsWith("image/") ? "inline" : "attachment";
  return new NextResponse(new Uint8Array(fileBuf), {
    status: 200,
    headers: {
      "Content-Type": doc.mime_type,
      "Content-Disposition": `${disposition}; filename="${sanitizeFilename(doc.original_filename)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store, private",
    },
  });
}

const docReviewSchema = z.object({
  status: z.enum(["pending_review", "verified", "rejected"]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { requiredPermission: "documents:manage" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid document identifier." }, 400);
  }

  const parsed = await parseJsonBody(request, 4 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = docReviewSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: "Invalid status." }, 422);
  }

  const res = await query(
    `UPDATE documents SET status = $2, reviewed_by = $3
     WHERE id = $1
     RETURNING id, status, reviewed_by, updated_at`,
    [id, validated.data.status, auth.user.id]
  );

  if (res.rowCount === 0) {
    return jsonNoStore({ error: "Document not found." }, 404);
  }

  await logSecurityEvent({
    eventType: "document_reviewed",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "documents",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { status: validated.data.status },
  });

  return jsonNoStore({ document: res.rows[0] });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { requiredPermission: "documents:read_own" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid document identifier." }, 400);
  }

  const res = await query<{ id: string; user_id: string; stored_filename: string }>(
    `SELECT id, user_id, stored_filename FROM documents WHERE id = $1`,
    [id]
  );
  if (res.rowCount === 0) {
    return jsonNoStore({ error: "Document not found." }, 404);
  }

  const doc = res.rows[0];
  const canManageAll = auth.user.permissions.includes("documents:manage");
  if (!canManageAll && doc.user_id !== auth.user.id) {
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  await query(`DELETE FROM documents WHERE id = $1`, [id]);

  await deleteStoredObject(doc.stored_filename);

  await logSecurityEvent({
    eventType: "document_deleted",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "documents",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
  });

  return jsonNoStore({ deleted: true, id });
}

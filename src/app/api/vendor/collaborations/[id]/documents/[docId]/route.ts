import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { getClientIp, getUserAgent, sanitizeFilename } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";
import { readStoredObjectBuffer } from "@/lib/storage";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id, docId } = await context.params;

  if (!UUID_RE.test(id) || !UUID_RE.test(docId)) {
    return jsonNoStore({ error: "Invalid identifier." }, 400);
  }

  // Strictly verify caller is a participant AND the document was explicitly shared in this collaboration
  const res = await query<{
    owner_vendor_id: string;
    requester_vendor_id: string;
    original_filename: string;
    stored_filename: string;
    mime_type: string;
  }>(
    `SELECT pc.owner_vendor_id, pc.requester_vendor_id,
            d.original_filename, d.stored_filename, d.mime_type
     FROM property_collaborations pc
     JOIN collaboration_activities ca ON ca.collaboration_id = pc.id
     JOIN documents d ON d.id = ca.document_id
     WHERE pc.id = $1 AND ca.document_id = $2
     LIMIT 1`,
    [id, docId]
  );

  if (res.rowCount === 0) {
    return jsonNoStore({ error: "Shared collaboration document not found." }, 404);
  }

  const row = res.rows[0];
  if (row.owner_vendor_id !== auth.user.id && row.requester_vendor_id !== auth.user.id) {
    await logSecurityEvent({
      eventType: "idor_attempt_blocked",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: "collaboration_documents",
      targetId: docId,
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
      status: "blocked",
    });
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  const fileBuf = await readStoredObjectBuffer(row.stored_filename);
  if (!fileBuf) {
    return jsonNoStore({ error: "Document file missing from storage." }, 404);
  }
  return new NextResponse(new Uint8Array(fileBuf), {
    status: 200,
    headers: {
      "Content-Type": row.mime_type,
      "Content-Disposition": `attachment; filename="${sanitizeFilename(row.original_filename)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store, private",
    },
  });
}

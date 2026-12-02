import { NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { mediatorConnectionActionSchema } from "@/lib/validation";
import { createNotification } from "@/lib/notifications";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent } from "@/lib/security";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;

  if (!UUID_RE.test(id)) {
    return jsonNoStore({ error: "Invalid connection identifier." }, 400);
  }

  const parsed = await parseJsonBody(request, 4 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = mediatorConnectionActionSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid connection action." },
      422
    );
  }

  const action = validated.data.action;

  const txResult = await withTransaction(async (client) => {
    const connRes = await client.query<{
      id: string;
      requester_id: string;
      recipient_id: string;
      status: string;
    }>(
      `SELECT id, requester_id, recipient_id, status
       FROM mediator_connections
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (connRes.rowCount === 0) {
      return { ok: false as const, statusCode: 404, error: "Connection request not found." };
    }

    const conn = connRes.rows[0];
    const isRequester = conn.requester_id === auth.user.id;
    const isRecipient = conn.recipient_id === auth.user.id;

    if (!isRequester && !isRecipient) {
      await logSecurityEvent({
        eventType: "idor_attempt_blocked",
        severity: "warning",
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        targetResource: "mediator_connections",
        targetId: id,
        ipAddress: getClientIp(request),
        userAgent: getUserAgent(request),
        status: "blocked",
      });
      return { ok: false as const, statusCode: 403, error: "Forbidden." };
    }

    if (action === "ACCEPT" || action === "REJECT") {
      if (!isRecipient) {
        return {
          ok: false as const,
          statusCode: 403,
          error: "Only the recipient mediator can accept or reject this request.",
        };
      }
      if (conn.status !== "PENDING") {
        return {
          ok: false as const,
          statusCode: 409,
          error: `Cannot ${action.toLowerCase()} a request with status '${conn.status}'.`,
        };
      }
      const nextStatus = action === "ACCEPT" ? "ACCEPTED" : "REJECTED";
      await client.query(
        `UPDATE mediator_connections
         SET status = $2, responded_at = NOW()
         WHERE id = $1`,
        [id, nextStatus]
      );
      return {
        ok: true as const,
        status: nextStatus,
        otherUserId: conn.requester_id,
      };
    }

    if (action === "CANCEL") {
      if (!isRequester) {
        return {
          ok: false as const,
          statusCode: 403,
          error: "Only the sender can cancel a pending connection request.",
        };
      }
      if (conn.status !== "PENDING") {
        return {
          ok: false as const,
          statusCode: 409,
          error: `Only PENDING requests can be cancelled (current status: ${conn.status}).`,
        };
      }
      await client.query(
        `UPDATE mediator_connections
         SET status = 'CANCELLED', responded_at = NOW()
         WHERE id = $1`,
        [id]
      );
      return {
        ok: true as const,
        status: "CANCELLED",
        otherUserId: conn.recipient_id,
      };
    }

    // REMOVE: either participant when ACCEPTED
    if (conn.status !== "ACCEPTED") {
      return {
        ok: false as const,
        statusCode: 409,
        error: "Only active accepted connections can be removed.",
      };
    }

    await client.query(
      `UPDATE mediator_connections
       SET status = 'REMOVED', removed_by = $2, removed_at = NOW()
       WHERE id = $1`,
      [id, auth.user.id]
    );

    return {
      ok: true as const,
      status: "REMOVED",
      otherUserId: isRequester ? conn.recipient_id : conn.requester_id,
    };
  });

  if (!txResult.ok) {
    return jsonNoStore({ error: txResult.error }, txResult.statusCode);
  }

  const actorLabel = auth.user.vendorCompanyName || auth.user.fullName;
  const notifMap: Record<string, { title: string; message: string; link: string }> = {
    ACCEPTED: {
      title: "Mediator Connection Accepted",
      message: `${actorLabel} accepted your mediator network connection request.`,
      link: "/dashboard/vendor/connections",
    },
    REJECTED: {
      title: "Mediator Connection Declined",
      message: `${actorLabel} declined your mediator connection request.`,
      link: "/dashboard/vendor/connections/requests",
    },
    CANCELLED: {
      title: "Connection Request Cancelled",
      message: `${actorLabel} cancelled their pending connection request.`,
      link: "/dashboard/vendor/connections/requests",
    },
    REMOVED: {
      title: "Mediator Connection Removed",
      message: `${actorLabel} ended the mediator network connection. Connection-only contact permissions have been revoked.`,
      link: "/dashboard/vendor/connections",
    },
  };

  const notif = notifMap[txResult.status];
  if (notif) {
    await createNotification({
      userId: txResult.otherUserId,
      title: notif.title,
      message: notif.message,
      type: "connection",
      linkUrl: notif.link,
      metadata: { connectionId: id, status: txResult.status },
    });
  }

  await logSecurityEvent({
    eventType: `mediator_connection_${txResult.status.toLowerCase()}`,
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "mediator_connections",
    targetId: id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
  });

  return jsonNoStore({ updated: true, id, status: txResult.status });
}

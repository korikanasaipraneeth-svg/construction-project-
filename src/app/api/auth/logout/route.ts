import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { clearSessionCookies, requireAuth } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request);
  if (!authCheck.ok) {
    return authCheck.response;
  }
  const { auth } = authCheck;

  await query(
    `UPDATE sessions SET revoked_at = NOW(), revoke_reason = 'user_logout' WHERE id = $1`,
    [auth.sessionId]
  );

  await logSecurityEvent({
    eventType: "logout",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "sessions",
    targetId: auth.sessionId,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
  });

  const response = jsonNoStore({ loggedOut: true });
  clearSessionCookies(response);
  return response;
}

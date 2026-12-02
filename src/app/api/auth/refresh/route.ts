import { NextRequest } from "next/server";
import {
  attachSessionCookies,
  clearSessionCookies,
  CSRF_COOKIE_NAME,
  rotateRefreshSession,
  verifyCsrfForMutation,
} from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp, getUserAgent, validateOrigin } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    return jsonNoStore({ error: "Forbidden request origin." }, 403);
  }

  // Enforce double-submit CSRF check whenever CSRF cookie is present
  if (request.cookies.get(CSRF_COOKIE_NAME)?.value && !verifyCsrfForMutation(request)) {
    return jsonNoStore({ error: "Invalid or missing CSRF token." }, 403);
  }

  const rl = await checkRateLimit(`auth:refresh:${ip}`, 30, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many refresh requests." }, 429);
  }

  const rotated = await rotateRefreshSession(request);
  if (!rotated.ok || !rotated.bundle) {
    const res = jsonNoStore({ error: rotated.reason || "Session refresh failed." }, 401);
    clearSessionCookies(res);
    return res;
  }

  await logSecurityEvent({
    eventType: "session_refreshed",
    severity: "info",
    actorUserId: rotated.userId || null,
    targetResource: "sessions",
    targetId: rotated.bundle.sessionId,
    ipAddress: ip,
    userAgent: ua,
    status: "success",
  });

  const response = jsonNoStore({
    refreshed: true,
    csrfToken: rotated.bundle.csrfToken,
    expiresAt: rotated.bundle.expiresAt.toISOString(),
  });
  attachSessionCookies(response, rotated.bundle);
  return response;
}

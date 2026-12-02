import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "audit:read" });
  if (!authCheck.ok) return authCheck.response;

  const eventType = sanitizeText(request.nextUrl.searchParams.get("eventType") || "", 80);
  const severity = sanitizeText(request.nextUrl.searchParams.get("severity") || "", 16);
  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit") || "100"), 1), 500);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (eventType) {
    params.push(eventType);
    conditions.push(`event_type = $${params.length}`);
  }
  if (severity && ["info", "warning", "critical"].includes(severity)) {
    params.push(severity);
    conditions.push(`severity = $${params.length}`);
  }

  params.push(limit);
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query(
    `SELECT id, event_type, severity, actor_user_id, actor_email, target_resource,
            target_id, ip_address, status, metadata, created_at
     FROM security_audit_logs
     ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${params.length}`,
    params
  );

  return jsonNoStore({ logs: res.rows });
}

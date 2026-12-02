import { query } from "./db";

const SENSITIVE_KEY_PATTERN =
  /pass(word)?|token|otp|secret|csrf|cookie|authorization|auth_?key|govt_?id|api_?key/i;

function sanitizeMetadata(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      clean[key] = "[REDACTED]";
    } else if (val && typeof val === "object" && !Array.isArray(val)) {
      clean[key] = sanitizeMetadata(val);
    } else if (typeof val === "string") {
      clean[key] = val.slice(0, 300);
    } else {
      clean[key] = val;
    }
  }
  return clean;
}

export interface AuditEventInput {
  eventType: string;
  severity?: "info" | "warning" | "critical";
  actorUserId?: string | null;
  actorEmail?: string | null;
  targetResource?: string | null;
  targetId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  status: "success" | "failure" | "blocked";
  metadata?: Record<string, unknown>;
}

export async function logSecurityEvent(input: AuditEventInput): Promise<void> {
  try {
    const safeMetadata = sanitizeMetadata(input.metadata || {});
    await query(
      `INSERT INTO security_audit_logs (
        event_type, severity, actor_user_id, actor_email, target_resource,
        target_id, ip_address, user_agent, status, metadata
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
      [
        input.eventType.slice(0, 80),
        input.severity || "info",
        input.actorUserId || null,
        input.actorEmail ? input.actorEmail.slice(0, 255).toLowerCase() : null,
        input.targetResource ? input.targetResource.slice(0, 80) : null,
        input.targetId ? input.targetId.slice(0, 120) : null,
        input.ipAddress ? input.ipAddress.slice(0, 64) : null,
        input.userAgent ? input.userAgent.slice(0, 512) : null,
        input.status,
        JSON.stringify(safeMetadata),
      ]
    );
  } catch (err) {
    console.error("[audit] Failed to persist security event:", (err as Error).message);
  }
}

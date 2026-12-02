import { query } from "./db";

export type NotificationType =
  | "info"
  | "security"
  | "consultation"
  | "compliance"
  | "enquiry"
  | "appointment"
  | "booking"
  | "property"
  | "vendor"
  | "announcement"
  | "query"
  | "connection"
  | "collaboration";

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type?: NotificationType;
  linkUrl?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO notifications (user_id, title, message, type, link_url, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        params.userId,
        params.title.slice(0, 180),
        params.message,
        params.type || "info",
        params.linkUrl || null,
        JSON.stringify(params.metadata || {}),
      ]
    );
  } catch (err) {
    console.error("[notifications] Failed to create notification:", (err as Error).message);
  }
}

export async function notifyAdmins(params: {
  title: string;
  message: string;
  type?: NotificationType;
  linkUrl?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO notifications (user_id, title, message, type, link_url, metadata)
       SELECT u.id, $1, $2, $3, $4, $5::jsonb
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE r.name = 'admin' AND u.is_active = TRUE`,
      [
        params.title.slice(0, 180),
        params.message,
        params.type || "info",
        params.linkUrl || null,
        JSON.stringify(params.metadata || {}),
      ]
    );
  } catch (err) {
    console.error("[notifications] Failed to notify admins:", (err as Error).message);
  }
}

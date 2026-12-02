import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { enquiryMessageSchema, enquiryStatusUpdateSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid enquiry ID." }, 400);

  const enqRes = await query<{ user_id: string; [key: string]: unknown }>(
    `SELECT e.*, p.title AS property_title, p.property_code, p.city, p.locality,
            u.full_name AS vendor_name, vp.company_name AS vendor_company
     FROM enquiries e
     JOIN properties p ON p.id = e.property_id
     JOIN users u ON u.id = e.vendor_id
     LEFT JOIN vendor_profiles vp ON vp.user_id = e.vendor_id
     WHERE e.id = $1 LIMIT 1`,
    [id]
  );

  if (enqRes.rowCount === 0) return jsonNoStore({ error: "Enquiry not found." }, 404);
  if (enqRes.rows[0].user_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);

  const msgs = await query(
    `SELECT em.id, em.sender_id, em.sender_role, em.message, em.created_at, u.full_name AS sender_name
     FROM enquiry_messages em
     JOIN users u ON u.id = em.sender_id
     WHERE em.enquiry_id = $1
     ORDER BY em.created_at ASC`,
    [id]
  );

  return jsonNoStore({ enquiry: enqRes.rows[0], messages: msgs.rows });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid enquiry ID." }, 400);

  const enqRes = await query<{ user_id: string; vendor_id: string; status: string; enquiry_code: string }>(
    `SELECT user_id, vendor_id, status, enquiry_code FROM enquiries WHERE id = $1 LIMIT 1`,
    [id]
  );
  if (enqRes.rowCount === 0) return jsonNoStore({ error: "Enquiry not found." }, 404);
  const enq = enqRes.rows[0];
  if (enq.user_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);
  if (enq.status === "WITHDRAWN" || enq.status === "CLOSED") {
    return jsonNoStore({ error: "Cannot reply to a closed or withdrawn enquiry." }, 400);
  }

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = enquiryMessageSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid message." }, 422);
  }

  const cleanMsg = sanitizeText(validated.data.message, 3000);
  const inserted = await withTransaction(async (client) => {
    const mRes = await client.query(
      `INSERT INTO enquiry_messages (enquiry_id, sender_id, sender_role, message)
       VALUES ($1, $2, 'customer', $3)
       RETURNING id, sender_id, sender_role, message, created_at`,
      [id, auth.user.id, cleanMsg]
    );
    await client.query(
      `UPDATE enquiries
       SET last_response_at = NOW(), last_response_preview = $2, status = 'OPEN'
       WHERE id = $1`,
      [id, cleanMsg.slice(0, 180)]
    );
    return mRes.rows[0];
  });

  await createNotification({
    userId: enq.vendor_id,
    title: `Buyer Reply on ${enq.enquiry_code}`,
    message: `${auth.user.fullName}: ${cleanMsg.slice(0, 120)}`,
    type: "enquiry",
    linkUrl: "/dashboard/vendor/leads",
  });

  return jsonNoStore({ message: inserted }, 201);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid enquiry ID." }, 400);

  const enqRes = await query<{ user_id: string }>(
    `SELECT user_id FROM enquiries WHERE id = $1 LIMIT 1`,
    [id]
  );
  if (enqRes.rowCount === 0) return jsonNoStore({ error: "Enquiry not found." }, 404);
  if (enqRes.rows[0].user_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = enquiryStatusUpdateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid status update." }, 422);
  }

  const input = validated.data;
  if (!["CLOSED", "WITHDRAWN"].includes(input.status) && !input.isReported) {
    return jsonNoStore({ error: "Buyers can only close, withdraw, or report enquiries." }, 400);
  }

  await query(
    `UPDATE enquiries
     SET status = COALESCE($2, status),
         is_reported = COALESCE($3, is_reported),
         report_reason = COALESCE($4, report_reason)
     WHERE id = $1 AND user_id = $5`,
    [
      id,
      input.status,
      input.isReported ?? null,
      input.reportReason ? sanitizeText(input.reportReason, 500) : null,
      auth.user.id,
    ]
  );

  return jsonNoStore({ updated: true, status: input.status });
}

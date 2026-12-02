import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { enquiryMessageSchema, leadUpdateSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid lead ID." }, 400);

  const leadRes = await query<{
    id: string;
    vendor_id: string;
    enquiry_id: string | null;
    [key: string]: unknown;
  }>(
    `SELECT l.*, p.title AS property_title, p.property_code, e.enquiry_code, e.subject, e.status AS enquiry_status
     FROM leads l
     JOIN properties p ON p.id = l.property_id
     LEFT JOIN enquiries e ON e.id = l.enquiry_id
     WHERE l.id = $1 LIMIT 1`,
    [id]
  );

  if (leadRes.rowCount === 0) return jsonNoStore({ error: "Lead not found." }, 404);
  const lead = leadRes.rows[0];
  if (lead.vendor_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);

  const messages = lead.enquiry_id
    ? (
        await query(
          `SELECT em.id, em.sender_id, em.sender_role, em.message, em.created_at, u.full_name AS sender_name
           FROM enquiry_messages em
           JOIN users u ON u.id = em.sender_id
           WHERE em.enquiry_id = $1
           ORDER BY em.created_at ASC`,
          [lead.enquiry_id]
        )
      ).rows
    : [];

  return jsonNoStore({ lead, messages });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid lead ID." }, 400);

  const leadRes = await query<{ vendor_id: string }>(
    `SELECT vendor_id FROM leads WHERE id = $1 LIMIT 1`,
    [id]
  );
  if (leadRes.rowCount === 0) return jsonNoStore({ error: "Lead not found." }, 404);
  if (leadRes.rows[0].vendor_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = leadUpdateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid lead update." }, 422);
  }

  const input = validated.data;
  await query(
    `UPDATE leads
     SET priority = COALESCE($2::varchar, priority),
         status = COALESCE($3::varchar, status),
         follow_up_date = CASE WHEN $4::text IS NULL THEN follow_up_date WHEN $4::text = '' THEN NULL ELSE $4::timestamptz END,
         internal_notes = COALESCE($5::text, internal_notes)
     WHERE id = $1::uuid AND vendor_id = $6::uuid`,
    [
      id,
      input.priority ?? null,
      input.status ?? null,
      input.followUpDate === undefined ? null : input.followUpDate || "",
      input.internalNotes !== undefined ? sanitizeText(input.internalNotes, 3000) : null,
      auth.user.id,
    ]
  );

  return jsonNoStore({ updated: true });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonNoStore({ error: "Invalid lead ID." }, 400);

  const leadRes = await query<{
    vendor_id: string;
    enquiry_id: string | null;
    user_id: string | null;
    status: string;
    property_id: string;
  }>(
    `SELECT vendor_id, enquiry_id, user_id, status, property_id FROM leads WHERE id = $1 LIMIT 1`,
    [id]
  );
  if (leadRes.rowCount === 0) return jsonNoStore({ error: "Lead not found." }, 404);
  const lead = leadRes.rows[0];
  if (lead.vendor_id !== auth.user.id) return jsonNoStore({ error: "Forbidden." }, 403);
  if (!lead.enquiry_id) {
    return jsonNoStore({ error: "This lead has no associated enquiry thread." }, 400);
  }

  const parsed = await parseJsonBody(request, 12 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = enquiryMessageSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore({ error: validated.error.issues[0]?.message || "Invalid reply." }, 422);
  }

  const cleanMsg = sanitizeText(validated.data.message, 3000);

  const inserted = await withTransaction(async (client) => {
    const mRes = await client.query(
      `INSERT INTO enquiry_messages (enquiry_id, sender_id, sender_role, message)
       VALUES ($1, $2, 'vendor', $3)
       RETURNING id, sender_id, sender_role, message, created_at`,
      [lead.enquiry_id, auth.user.id, cleanMsg]
    );
    await client.query(
      `UPDATE enquiries
       SET status = CASE WHEN status IN ('CLOSED', 'WITHDRAWN') THEN status ELSE 'RESPONDED' END,
           last_response_at = NOW(),
           last_response_preview = $2
       WHERE id = $1`,
      [lead.enquiry_id, cleanMsg.slice(0, 180)]
    );
    if (lead.status === "NEW") {
      await client.query(`UPDATE leads SET status = 'CONTACTED' WHERE id = $1`, [id]);
    }
    return mRes.rows[0];
  });

  if (lead.user_id) {
    await createNotification({
      userId: lead.user_id,
      title: `Vendor Response on Your Enquiry`,
      message: `${auth.user.vendorCompanyName || auth.user.fullName}: ${cleanMsg.slice(0, 140)}`,
      type: "enquiry",
      linkUrl: "/dashboard/user/enquiries",
    });
  }

  return jsonNoStore({ message: inserted }, 201);
}

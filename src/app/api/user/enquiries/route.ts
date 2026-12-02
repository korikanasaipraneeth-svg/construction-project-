import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { enquiryCreateSchema } from "@/lib/validation";
import { sanitizeText } from "@/lib/security";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const res = await query(
    `SELECT e.id, e.enquiry_code, e.property_id, e.vendor_id, e.subject, e.status,
            e.last_response_at, e.last_response_preview, e.created_at, e.updated_at,
            p.title AS property_title, p.property_code, p.city, p.locality,
            u.full_name AS vendor_name, vp.company_name AS vendor_company
     FROM enquiries e
     JOIN properties p ON p.id = e.property_id
     JOIN users u ON u.id = e.vendor_id
     LEFT JOIN vendor_profiles vp ON vp.user_id = e.vendor_id
     WHERE e.user_id = $1
     ORDER BY e.updated_at DESC
     LIMIT 100`,
    [auth.user.id]
  );

  return jsonNoStore({ enquiries: res.rows });
}

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["customer"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const parsed = await parseJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;
  const validated = enquiryCreateSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid enquiry payload." },
      422
    );
  }

  const input = validated.data;

  const propRes = await query<{
    id: string;
    vendor_id: string;
    title: string;
    status: string;
  }>(
    `SELECT p.id, p.vendor_id, p.title, p.status
     FROM properties p
     JOIN users u ON u.id = p.vendor_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE p.id = $1 AND p.deleted_at IS NULL
       AND p.status IN ('PUBLISHED', 'RESERVED')
       AND vp.approval_status = 'APPROVED' AND u.is_active = TRUE
     LIMIT 1`,
    [input.propertyId]
  );

  if (propRes.rowCount === 0) {
    return jsonNoStore({ error: "Property is not available for enquiries." }, 404);
  }

  const prop = propRes.rows[0];
  const enquiryCode = `ENQ-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const leadCode = `LEAD-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const cleanMsg = sanitizeText(input.message, 3000);
  const cleanSubject = sanitizeText(input.subject, 200);

  const created = await withTransaction(async (client) => {
    const enqRes = await client.query<{ id: string; enquiry_code: string }>(
      `INSERT INTO enquiries (
        enquiry_code, property_id, user_id, vendor_id, subject, status, last_response_at, last_response_preview
      ) VALUES ($1,$2,$3,$4,$5,'OPEN',NOW(),$6)
      RETURNING id, enquiry_code`,
      [enquiryCode, prop.id, auth.user.id, prop.vendor_id, cleanSubject, cleanMsg.slice(0, 180)]
    );
    const enq = enqRes.rows[0];

    await client.query(
      `INSERT INTO enquiry_messages (enquiry_id, sender_id, sender_role, message)
       VALUES ($1, $2, 'customer', $3)`,
      [enq.id, auth.user.id, cleanMsg]
    );

    await client.query(
      `INSERT INTO leads (
        lead_code, enquiry_id, property_id, vendor_id, user_id,
        customer_name, customer_email, customer_phone, priority, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'MEDIUM','NEW')`,
      [
        leadCode,
        enq.id,
        prop.id,
        prop.vendor_id,
        auth.user.id,
        auth.user.fullName,
        auth.user.email,
        auth.user.phone,
      ]
    );

    return enq;
  });

  await createNotification({
    userId: prop.vendor_id,
    title: `New Property Enquiry: ${created.enquiry_code}`,
    message: `${auth.user.fullName} submitted an enquiry on "${prop.title}": ${cleanSubject}`,
    type: "enquiry",
    linkUrl: "/dashboard/vendor/leads",
    metadata: { enquiryId: created.id, propertyId: prop.id },
  });

  return jsonNoStore({ enquiry: created }, 201);
}

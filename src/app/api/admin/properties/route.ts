import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;

  const sp = request.nextUrl.searchParams;
  const tab = sanitizeText(sp.get("tab") || "ALL", 32);
  const category = sanitizeText(sp.get("category") || "ALL", 64);
  const q = sanitizeText(sp.get("q") || "", 120);

  const conditions: string[] = ["p.deleted_at IS NULL"];
  const params: unknown[] = [];

  if (tab === "REPORTED") {
    conditions.push("p.is_reported = TRUE");
  } else if (tab && tab !== "ALL") {
    params.push(tab);
    conditions.push(`p.status = $${params.length}`);
  }

  if (category && category !== "ALL") {
    params.push(category);
    conditions.push(`p.category = $${params.length}`);
  }

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(p.title ILIKE $${params.length} OR p.property_code ILIKE $${params.length} OR p.city ILIKE $${params.length} OR vp.company_name ILIKE $${params.length})`
    );
  }

  const res = await query(
    `SELECT p.*,
            u.full_name AS vendor_name, u.email AS vendor_email,
            vp.company_name AS vendor_company, vp.approval_status AS vendor_approval_status,
            COALESCE(
              (SELECT CASE WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text ELSE pm.url END
               FROM property_media pm WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
               ORDER BY pm.is_primary DESC, pm.display_order ASC LIMIT 1),
              NULL
            ) AS primary_image,
            (SELECT COUNT(*)::int FROM property_documents pd WHERE pd.property_id = p.id) AS docs_count
     FROM properties p
     JOIN users u ON u.id = p.vendor_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE ${conditions.join(" AND ")}
     ORDER BY
       CASE p.status
         WHEN 'PENDING_APPROVAL' THEN 1
         WHEN 'PUBLISHED' THEN 2
         ELSE 3
       END,
       p.created_at DESC
     LIMIT 200`,
    params
  );

  return jsonNoStore({ properties: res.rows });
}

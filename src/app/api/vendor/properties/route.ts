import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import { propertyUpsertSchema } from "@/lib/validation";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";
import { notifyAdmins } from "@/lib/notifications";
import { logSecurityEvent } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { isSafeMediaUrl, listVendorProperties } from "@/lib/vendor-properties";
import { invalidatePublicPropertiesCache } from "@/lib/public-cache";

export const dynamic = "force-dynamic";

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "property"}-${crypto.randomBytes(3).toString("hex")}`;
}

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const rl = await checkRateLimit(`vendor:props:list:${auth.user.id}`, 90, 60);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many property listing requests. Please slow down." }, 429);
  }

  const sp = request.nextUrl.searchParams;
  const result = await listVendorProperties(auth.user.id, {
    q: sp.get("q"),
    category: sp.get("category"),
    location: sp.get("location"),
    status: sp.get("status"),
    page: sp.get("page"),
    limit: sp.get("limit"),
  });

  return jsonNoStore(result);
}

export async function POST(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const rl = await checkRateLimit(`vendor:props:create:${auth.user.id}`, 20, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Property submission rate limit exceeded. Please wait." }, 429);
  }

  const parsed = await parseJsonBody(request, 64 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = propertyUpsertSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      {
        error: validated.error.issues[0]?.message || "Invalid property submission.",
        issues: validated.error.issues,
      },
      422
    );
  }

  const input = validated.data;
  const propertyCode = `PRP-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const slug = slugifyTitle(input.title);
  // CRITICAL: Vendor can NEVER self-publish. Only DRAFT or PENDING_APPROVAL.
  const initialStatus = input.submitForApproval ? "PENDING_APPROVAL" : "DRAFT";
  const computedPricePerSqft =
    input.pricePerSqft ??
    (input.totalArea > 0 && input.areaUnit === "Sq.Ft"
      ? Math.round((input.totalPrice / input.totalArea) * 100) / 100
      : null);

  const created = await withTransaction(async (client) => {
    const pRes = await client.query<{ id: string; property_code: string; status: string; title: string }>(
      `INSERT INTO properties (
        vendor_id, property_code, title, slug, category, listing_purpose, property_type,
        country, state, district, city, locality, pincode, full_address, latitude, longitude,
        total_area, area_unit, plot_dimensions, facing, bedrooms, bathrooms, floors, construction_status,
        specifications, total_price, price_per_sqft, negotiable, maintenance_charges,
        amenities, description, highlights, nearby_facilities, status
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,
        $8,$9,$10,$11,$12,$13,$14,$15,$16,
        $17,$18,$19,$20,$21,$22,$23,$24,
        $25::jsonb,$26,$27,$28,$29,
        $30::jsonb,$31,$32::jsonb,$33::jsonb,$34
      )
      RETURNING id, property_code, status, title`,
      [
        auth.user.id,
        propertyCode,
        sanitizeText(input.title, 220),
        slug,
        input.category,
        input.listingPurpose,
        sanitizeText(input.propertyType, 80),
        sanitizeText(input.country, 80),
        sanitizeText(input.state, 100),
        input.district ? sanitizeText(input.district, 100) : null,
        sanitizeText(input.city, 100),
        sanitizeText(input.locality, 150),
        input.pincode ? sanitizeText(input.pincode, 20) : null,
        sanitizeText(input.fullAddress, 600),
        input.latitude ?? null,
        input.longitude ?? null,
        input.totalArea,
        input.areaUnit,
        input.plotDimensions ? sanitizeText(input.plotDimensions, 100) : null,
        input.facing ? sanitizeText(input.facing, 40) : null,
        input.bedrooms ?? null,
        input.bathrooms ?? null,
        input.floors ? sanitizeText(input.floors, 60) : null,
        input.constructionStatus ? sanitizeText(input.constructionStatus, 80) : null,
        JSON.stringify(input.specifications || {}),
        input.totalPrice,
        computedPricePerSqft,
        input.negotiable,
        input.maintenanceCharges ?? null,
        JSON.stringify(input.amenities || []),
        sanitizeText(input.description, 5000),
        JSON.stringify(input.highlights || []),
        JSON.stringify(input.nearbyFacilities || []),
        initialStatus,
      ]
    );

    const prop = pRes.rows[0];

    const mediaDocIds = (input.media || [])
      .map((m) => m.documentId)
      .filter((id): id is string => Boolean(id));
    const propDocIds = (input.documents || []).map((d) => d.documentId);
    const allDocIds = Array.from(new Set([...mediaDocIds, ...propDocIds]));
    let ownedDocIds = new Set<string>();
    if (allDocIds.length > 0) {
      const ownRes = await client.query<{ id: string }>(
        `SELECT id FROM documents WHERE id = ANY($1::uuid[]) AND user_id = $2`,
        [allDocIds, auth.user.id]
      );
      ownedDocIds = new Set(ownRes.rows.map((r) => r.id));
    }

    let videoAttached = false;
    const mediaRows = (input.media || []).flatMap((m, i) => {
      if (!m.url && !m.documentId) return [];
      if (m.url && !isSafeMediaUrl(m.url)) return [];
      if (m.documentId && !ownedDocIds.has(m.documentId)) return [];
      if (m.mediaType === "VIDEO") {
        if (videoAttached) return [];
        videoAttached = true;
      }
      return [
        {
          mediaType: m.mediaType,
          url: m.url ? sanitizeText(m.url, 1000) : null,
          documentId: m.documentId || null,
          caption: m.caption ? sanitizeText(m.caption, 200) : null,
          isPrimary: m.mediaType === "IMAGE" && Boolean(m.isPrimary || i === 0),
          displayOrder: i,
        },
      ];
    });

    if (mediaRows.length > 0) {
      await client.query(
        `INSERT INTO property_media (property_id, media_type, url, document_id, caption, is_primary, display_order)
         SELECT $1, t.media_type, t.url, t.document_id, t.caption, t.is_primary, t.display_order
         FROM UNNEST($2::text[], $3::text[], $4::uuid[], $5::text[], $6::boolean[], $7::int[])
           AS t(media_type, url, document_id, caption, is_primary, display_order)`,
        [
          prop.id,
          mediaRows.map((r) => r.mediaType),
          mediaRows.map((r) => r.url),
          mediaRows.map((r) => r.documentId),
          mediaRows.map((r) => r.caption),
          mediaRows.map((r) => r.isPrimary),
          mediaRows.map((r) => r.displayOrder),
        ]
      );
    }

    const docRows = (input.documents || []).filter((d) => ownedDocIds.has(d.documentId));
    if (docRows.length > 0) {
      await client.query(
        `INSERT INTO property_documents (property_id, document_id, doc_type, title, status)
         SELECT $1, t.document_id, t.doc_type, t.title, 'PENDING'
         FROM UNNEST($2::uuid[], $3::text[], $4::text[])
           AS t(document_id, doc_type, title)`,
        [
          prop.id,
          docRows.map((d) => d.documentId),
          docRows.map((d) => d.docType),
          docRows.map((d) => sanitizeText(d.title, 200)),
        ]
      );
    }

    await client.query(
      `INSERT INTO property_approval_history (property_id, previous_status, new_status, action, reason, actor_user_id)
       VALUES ($1, NULL, $2, $3, $4, $5)`,
      [
        prop.id,
        initialStatus,
        input.submitForApproval ? "SUBMITTED_FOR_APPROVAL" : "SAVED_DRAFT",
        input.submitForApproval
          ? "Submitted by vendor for Admin review and publication."
          : "Saved as vendor draft.",
        auth.user.id,
      ]
    );

    return prop;
  });

  if (input.submitForApproval) {
    await notifyAdmins({
      title: `New Property Pending Approval: ${created.property_code}`,
      message: `${auth.user.vendorCompanyName || auth.user.fullName} submitted "${created.title}" for approval.`,
      type: "property",
      linkUrl: "/dashboard/admin/properties",
      metadata: { propertyId: created.id, propertyCode: created.property_code },
    });
  }

  await logSecurityEvent({
    eventType: "vendor_property_created",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "properties",
    targetId: created.id,
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: "success",
    metadata: { status: created.status, propertyCode: created.property_code },
  });

  invalidatePublicPropertiesCache();

  return jsonNoStore({ property: created }, 201);
}

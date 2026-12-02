import crypto from "node:crypto";
import { query, withTransaction } from "./db";
import { sanitizeText } from "./security";
import { PROPERTY_CATEGORIES } from "./validation";
import { createNotification } from "./notifications";

export interface StructuredLocation {
  id: string;
  country: string;
  state: string;
  district: string;
  city: string;
  area: string;
  locality: string;
  pincode: string | null;
}

export type ConnectionButtonState =
  | "CONNECT"
  | "REQUEST_SENT"
  | "ACCEPT_REJECT"
  | "CONNECTED"
  | "REQUEST_REJECTED"
  | "UNAVAILABLE";

export interface MediatorCardItem {
  userId: string;
  mediatorCode: string;
  displayName: string;
  avatarUrl: string | null;
  companyName: string;
  vendorType: string;
  vendorCategory: string;
  bio: string | null;
  experienceYears: number;
  specializations: string[];
  verified: boolean;
  identityVerified: boolean;
  isActive: boolean;
  workingLocations: StructuredLocation[];
  activeListingCount: number;
  connectionStatus: ConnectionButtonState;
  connectionId: string | null;
  createdAt: string;
}

export interface MediatorProfileDetail extends MediatorCardItem {
  profileVisibility: string;
  connectionVisibility: string;
  contactPrivacy: string;
  reraRegistration: string | null;
  contactInfo: {
    email: string | null;
    phone: string | null;
    businessAddress: string | null;
    unlockedReason: string | null;
  };
  publicListings: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    listing_purpose: string;
    city: string;
    locality: string;
    total_area: number;
    area_unit: string;
    total_price: number;
    status: string;
    primary_image: string | null;
  }[];
  mutualConnections: {
    userId: string;
    mediatorCode: string;
    displayName: string;
    companyName: string;
  }[];
}

const ALLOWED_CAT_SET = new Set<string>(PROPERTY_CATEGORIES);

export async function listStructuredLocations(filters: {
  state?: string | null;
  district?: string | null;
  city?: string | null;
  area?: string | null;
  q?: string | null;
} = {}): Promise<{
  locations: StructuredLocation[];
  hierarchy: {
    states: string[];
    districts: string[];
    cities: string[];
    areas: string[];
  };
}> {
  const state = sanitizeText(filters.state || "", 100);
  const district = sanitizeText(filters.district || "", 100);
  const city = sanitizeText(filters.city || "", 100);
  const area = sanitizeText(filters.area || "", 120);
  const q = sanitizeText(filters.q || "", 120);

  const conditions: string[] = ["is_active = TRUE"];
  const params: unknown[] = [];

  if (state) {
    params.push(state);
    conditions.push(`LOWER(state) = LOWER($${params.length})`);
  }
  if (district) {
    params.push(district);
    conditions.push(`LOWER(district) = LOWER($${params.length})`);
  }
  if (city) {
    params.push(city);
    conditions.push(`LOWER(city) = LOWER($${params.length})`);
  }
  if (area) {
    params.push(area);
    conditions.push(`LOWER(area) = LOWER($${params.length})`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(state ILIKE $${params.length} OR district ILIKE $${params.length} OR city ILIKE $${params.length} OR area ILIKE $${params.length} OR locality ILIKE $${params.length} OR COALESCE(pincode, '') ILIKE $${params.length})`
    );
  }

  const [locRes, allRes] = await Promise.all([
    query<StructuredLocation>(
      `SELECT id, country, state, district, city, area, locality, pincode
       FROM locations
       WHERE ${conditions.join(" AND ")}
       ORDER BY state ASC, district ASC, city ASC, area ASC, locality ASC
       LIMIT 200`,
      params
    ),
    query<{ state: string; district: string; city: string; area: string }>(
      `SELECT DISTINCT state, district, city, area
       FROM locations
       WHERE is_active = TRUE
       ORDER BY state ASC, district ASC, city ASC, area ASC`
    ),
  ]);

  const statesSet = new Set<string>();
  const districtsSet = new Set<string>();
  const citiesSet = new Set<string>();
  const areasSet = new Set<string>();

  for (const row of allRes.rows) {
    statesSet.add(row.state);
    if (!state || row.state.toLowerCase() === state.toLowerCase()) {
      districtsSet.add(row.district);
    }
    if (
      (!state || row.state.toLowerCase() === state.toLowerCase()) &&
      (!district || row.district.toLowerCase() === district.toLowerCase())
    ) {
      citiesSet.add(row.city);
    }
    if (
      (!state || row.state.toLowerCase() === state.toLowerCase()) &&
      (!district || row.district.toLowerCase() === district.toLowerCase()) &&
      (!city || row.city.toLowerCase() === city.toLowerCase())
    ) {
      areasSet.add(row.area);
    }
  }

  return {
    locations: locRes.rows,
    hierarchy: {
      states: Array.from(statesSet),
      districts: Array.from(districtsSet),
      cities: Array.from(citiesSet),
      areas: Array.from(areasSet),
    },
  };
}

export async function getMediatorWorkingLocations(vendorUserId: string): Promise<
  (StructuredLocation & { is_primary: boolean })[]
> {
  const res = await query<StructuredLocation & { is_primary: boolean }>(
    `SELECT l.id, l.country, l.state, l.district, l.city, l.area, l.locality, l.pincode, mwl.is_primary
     FROM mediator_working_locations mwl
     JOIN locations l ON l.id = mwl.location_id
     WHERE mwl.vendor_user_id = $1 AND l.is_active = TRUE
     ORDER BY mwl.is_primary DESC, l.state ASC, l.city ASC, l.area ASC`,
    [vendorUserId]
  );
  return res.rows;
}

function mapConnectionButtonState(
  viewerId: string,
  targetId: string,
  row: {
    id: string;
    requester_id: string;
    recipient_id: string;
    status: string;
  } | null
): { status: ConnectionButtonState; connectionId: string | null } {
  if (viewerId === targetId) return { status: "UNAVAILABLE", connectionId: null };
  if (!row) return { status: "CONNECT", connectionId: null };
  if (row.status === "ACCEPTED") return { status: "CONNECTED", connectionId: row.id };
  if (row.status === "PENDING") {
    return row.requester_id === viewerId
      ? { status: "REQUEST_SENT", connectionId: row.id }
      : { status: "ACCEPT_REJECT", connectionId: row.id };
  }
  if (row.status === "REJECTED") {
    return { status: "REQUEST_REJECTED", connectionId: row.id };
  }
  return { status: "CONNECT", connectionId: null };
}

export async function discoverMediators(
  viewerId: string,
  filters: {
    q?: string | null;
    state?: string | null;
    district?: string | null;
    city?: string | null;
    area?: string | null;
    locationId?: string | null;
    specialization?: string | null;
    verifiedOnly?: boolean;
    minExperience?: number | null;
    matchScope?: "exact" | "district";
    page?: number | string | null;
    limit?: number | string | null;
  } = {}
): Promise<{
  mediators: MediatorCardItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const q = sanitizeText(String(filters.q || ""), 120);
  const state = sanitizeText(String(filters.state || ""), 100);
  const district = sanitizeText(String(filters.district || ""), 100);
  const city = sanitizeText(String(filters.city || ""), 100);
  const area = sanitizeText(String(filters.area || ""), 120);
  const locationId = sanitizeText(String(filters.locationId || ""), 64);
  const specialization = sanitizeText(String(filters.specialization || ""), 64);
  const minExp =
    filters.minExperience !== null &&
    filters.minExperience !== undefined &&
    Number.isFinite(Number(filters.minExperience))
      ? Math.max(0, Math.min(80, Math.floor(Number(filters.minExperience))))
      : null;

  const parsedPage = Number(filters.page ?? 1);
  const parsedLimit = Number(filters.limit ?? 12);
  const page = Number.isSafeInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const limit = Number.isSafeInteger(parsedLimit) && parsedLimit >= 1 ? Math.min(parsedLimit, 40) : 12;
  const offset = (page - 1) * limit;

  // Strict discovery security: ONLY active vendors whose profile is not HIDDEN
  const conditions: string[] = [
    "u.id <> $1",
    "r.name = 'vendor'",
    "u.is_active = TRUE",
    "vp.approval_status = 'APPROVED'",
    "vp.profile_visibility <> 'HIDDEN'",
  ];
  const params: unknown[] = [viewerId];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(u.full_name ILIKE $${params.length} OR vp.company_name ILIKE $${params.length} OR COALESCE(vp.mediator_code, '') ILIKE $${params.length} OR vp.vendor_category ILIKE $${params.length} OR COALESCE(vp.bio, '') ILIKE $${params.length})`
    );
  }

  if (filters.verifiedOnly) {
    conditions.push("vp.identity_verified = TRUE");
  }

  if (minExp !== null && minExp > 0) {
    params.push(minExp);
    conditions.push(`vp.experience_years >= $${params.length}`);
  }

  if (specialization && specialization !== "ALL" && ALLOWED_CAT_SET.has(specialization)) {
    params.push(specialization);
    conditions.push(
      `(vp.specializations ? $${params.length} OR EXISTS (
        SELECT 1 FROM properties p_cat
        WHERE p_cat.vendor_id = u.id AND p_cat.deleted_at IS NULL
          AND p_cat.status IN ('PUBLISHED', 'RESERVED')
          AND p_cat.category = $${params.length}
      ))`
    );
  }

  // Location matching strictly against persisted mediator_working_locations
  const locConds: string[] = [];
  if (locationId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(locationId)) {
    params.push(locationId);
    locConds.push(`l.id = $${params.length}`);
  } else {
    if (state) {
      params.push(state);
      locConds.push(`LOWER(l.state) = LOWER($${params.length})`);
    }
    if (district) {
      params.push(district);
      locConds.push(`LOWER(l.district) = LOWER($${params.length})`);
    }
    if (filters.matchScope !== "district") {
      if (city) {
        params.push(city);
        locConds.push(`LOWER(l.city) = LOWER($${params.length})`);
      }
      if (area) {
        params.push(area);
        locConds.push(`LOWER(l.area) = LOWER($${params.length})`);
      }
    }
  }

  if (locConds.length > 0) {
    conditions.push(
      `EXISTS (
        SELECT 1
        FROM mediator_working_locations mwl
        JOIN locations l ON l.id = mwl.location_id
        WHERE mwl.vendor_user_id = u.id
          AND l.is_active = TRUE
          AND ${locConds.join(" AND ")}
      )`
    );
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  // Note: NEVER select u.email, u.phone, or vp.business_address in discovery!
  const res = await query<{
    user_id: string;
    mediator_code: string;
    display_name: string;
    avatar_url: string | null;
    company_name: string;
    vendor_type: string;
    vendor_category: string;
    bio: string | null;
    experience_years: number;
    specializations: string[];
    approval_status: string;
    identity_verified: boolean;
    is_active: boolean;
    created_at: Date;
    active_listing_count: number;
    working_locations: StructuredLocation[];
    conn_id: string | null;
    conn_requester_id: string | null;
    conn_recipient_id: string | null;
    conn_status: string | null;
    __total_count: number;
  }>(
    `SELECT u.id AS user_id,
            COALESCE(vp.mediator_code, 'MED-' || UPPER(SUBSTRING(REPLACE(u.id::text, '-', '') FROM 1 FOR 8))) AS mediator_code,
            u.full_name AS display_name,
            u.avatar_url,
            vp.company_name,
            vp.vendor_type,
            vp.vendor_category,
            vp.bio,
            vp.experience_years,
            vp.specializations,
            vp.approval_status,
            vp.identity_verified,
            u.is_active,
            u.created_at,
            (
              SELECT COUNT(*)::int FROM properties p
              WHERE p.vendor_id = u.id AND p.deleted_at IS NULL AND p.status IN ('PUBLISHED', 'RESERVED')
            ) AS active_listing_count,
            COALESCE(
              (
                SELECT json_agg(
                  json_build_object(
                    'id', l.id,
                    'country', l.country,
                    'state', l.state,
                    'district', l.district,
                    'city', l.city,
                    'area', l.area,
                    'locality', l.locality,
                    'pincode', l.pincode
                  )
                  ORDER BY mwl.is_primary DESC, l.city ASC, l.area ASC
                )
                FROM mediator_working_locations mwl
                JOIN locations l ON l.id = mwl.location_id
                WHERE mwl.vendor_user_id = u.id AND l.is_active = TRUE
              ),
              '[]'::json
            ) AS working_locations,
            mc.id AS conn_id,
            mc.requester_id AS conn_requester_id,
            mc.recipient_id AS conn_recipient_id,
            mc.status AS conn_status,
            COUNT(*) OVER()::int AS __total_count
     FROM users u
     JOIN roles r ON r.id = u.role_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     LEFT JOIN LATERAL (
       SELECT id, requester_id, recipient_id, status
       FROM mediator_connections
       WHERE LEAST(requester_id, recipient_id) = LEAST($1::uuid, u.id)
         AND GREATEST(requester_id, recipient_id) = GREATEST($1::uuid, u.id)
         AND status IN ('PENDING', 'ACCEPTED', 'REJECTED')
       ORDER BY created_at DESC
       LIMIT 1
     ) mc ON TRUE
     ${whereClause}
     ORDER BY vp.identity_verified DESC, active_listing_count DESC, u.created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  const total = res.rows[0]?.__total_count ?? 0;

  const mediators: MediatorCardItem[] = res.rows.map((row) => {
    const connState = mapConnectionButtonState(
      viewerId,
      row.user_id,
      row.conn_id && row.conn_requester_id && row.conn_recipient_id && row.conn_status
        ? {
            id: row.conn_id,
            requester_id: row.conn_requester_id,
            recipient_id: row.conn_recipient_id,
            status: row.conn_status,
          }
        : null
    );
    return {
      userId: row.user_id,
      mediatorCode: row.mediator_code,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      companyName: row.company_name,
      vendorType: row.vendor_type,
      vendorCategory: row.vendor_category,
      bio: row.bio,
      experienceYears: row.experience_years,
      specializations: Array.isArray(row.specializations) ? row.specializations : [],
      verified: row.approval_status === "APPROVED",
      identityVerified: row.identity_verified,
      isActive: row.is_active,
      workingLocations: Array.isArray(row.working_locations) ? row.working_locations : [],
      activeListingCount: row.active_listing_count,
      connectionStatus: connState.status,
      connectionId: connState.connectionId,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
  });

  return {
    mediators,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

export async function getMediatorProfileForViewer(
  viewerId: string,
  targetUserId: string
): Promise<MediatorProfileDetail | null> {
  const res = await query<{
    user_id: string;
    mediator_code: string;
    display_name: string;
    avatar_url: string | null;
    email: string;
    phone: string | null;
    company_name: string;
    vendor_type: string;
    vendor_category: string;
    rera_registration: string | null;
    business_address: string | null;
    bio: string | null;
    experience_years: number;
    specializations: string[];
    profile_visibility: string;
    connection_visibility: string;
    contact_privacy: string;
    approval_status: string;
    identity_verified: boolean;
    is_active: boolean;
    created_at: Date;
  }>(
    `SELECT u.id AS user_id,
            COALESCE(vp.mediator_code, 'MED-' || UPPER(SUBSTRING(REPLACE(u.id::text, '-', '') FROM 1 FOR 8))) AS mediator_code,
            u.full_name AS display_name,
            u.avatar_url,
            u.email,
            u.phone,
            vp.company_name,
            vp.vendor_type,
            vp.vendor_category,
            vp.rera_registration,
            vp.business_address,
            vp.bio,
            vp.experience_years,
            vp.specializations,
            vp.profile_visibility,
            vp.connection_visibility,
            vp.contact_privacy,
            vp.approval_status,
            vp.identity_verified,
            u.is_active,
            u.created_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE u.id = $1 AND r.name = 'vendor' AND u.is_active = TRUE AND vp.approval_status = 'APPROVED'
     LIMIT 1`,
    [targetUserId]
  );

  if (res.rowCount === 0) return null;
  const row = res.rows[0];
  const isSelf = viewerId === targetUserId;

  if (!isSelf && row.profile_visibility === "HIDDEN") {
    return null;
  }

  const [locs, connRes, collabRes, listingsRes] = await Promise.all([
    getMediatorWorkingLocations(targetUserId),
    isSelf
      ? Promise.resolve({ rowCount: 0, rows: [] as { id: string; requester_id: string; recipient_id: string; status: string }[] })
      : query<{ id: string; requester_id: string; recipient_id: string; status: string }>(
          `SELECT id, requester_id, recipient_id, status
           FROM mediator_connections
           WHERE LEAST(requester_id, recipient_id) = LEAST($1::uuid, $2::uuid)
             AND GREATEST(requester_id, recipient_id) = GREATEST($1::uuid, $2::uuid)
             AND status IN ('PENDING', 'ACCEPTED', 'REJECTED')
           ORDER BY created_at DESC
           LIMIT 1`,
          [viewerId, targetUserId]
        ),
    isSelf
      ? Promise.resolve({ rowCount: 0 })
      : query(
          `SELECT 1 FROM property_collaborations
           WHERE ((owner_vendor_id = $1 AND requester_vendor_id = $2)
               OR (owner_vendor_id = $2 AND requester_vendor_id = $1))
             AND status IN ('ACCEPTED', 'ACTIVE')
           LIMIT 1`,
          [viewerId, targetUserId]
        ),
    query<{
      id: string;
      property_code: string;
      title: string;
      category: string;
      listing_purpose: string;
      city: string;
      locality: string;
      total_area: string | number;
      area_unit: string;
      total_price: string | number;
      status: string;
      primary_image: string | null;
    }>(
      `SELECT p.id, p.property_code, p.title, p.category, p.listing_purpose, p.city, p.locality,
              p.total_area, p.area_unit, p.total_price, p.status,
              (SELECT CASE WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text ELSE pm.url END
               FROM property_media pm WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
               ORDER BY pm.is_primary DESC, pm.display_order ASC LIMIT 1) AS primary_image
       FROM properties p
       WHERE p.vendor_id = $1 AND p.deleted_at IS NULL AND p.status IN ('PUBLISHED', 'RESERVED')
       ORDER BY p.published_at DESC NULLS LAST, p.created_at DESC
       LIMIT 12`,
      [targetUserId]
    ),
  ]);

  const connRow = connRes.rows[0] || null;
  const connState = mapConnectionButtonState(viewerId, targetUserId, connRow);
  const isConnected = connState.status === "CONNECTED";
  const hasActiveCollab = (collabRes.rowCount || 0) > 0;

  // Strict server-side contact privacy enforcement
  let canSeeContact = false;
  let unlockedReason: string | null = null;
  if (isSelf) {
    canSeeContact = true;
    unlockedReason = "Own profile";
  } else if (row.contact_privacy === "CONNECTIONS_ONLY" && isConnected) {
    canSeeContact = true;
    unlockedReason = "Connected mediator";
  } else if (row.contact_privacy === "COLLABORATION_ONLY" && hasActiveCollab) {
    canSeeContact = true;
    unlockedReason = "Active property collaboration";
  }

  let mutualConnections: MediatorProfileDetail["mutualConnections"] = [];
  if (
    !isSelf &&
    (row.connection_visibility === "PUBLIC" ||
      (row.connection_visibility === "CONNECTIONS_ONLY" && isConnected))
  ) {
    const mutRes = await query<{
      user_id: string;
      mediator_code: string;
      display_name: string;
      company_name: string;
    }>(
      `WITH viewer_conns AS (
         SELECT CASE WHEN requester_id = $1 THEN recipient_id ELSE requester_id END AS other_id
         FROM mediator_connections
         WHERE status = 'ACCEPTED' AND (requester_id = $1 OR recipient_id = $1)
       ),
       target_conns AS (
         SELECT CASE WHEN requester_id = $2 THEN recipient_id ELSE requester_id END AS other_id
         FROM mediator_connections
         WHERE status = 'ACCEPTED' AND (requester_id = $2 OR recipient_id = $2)
       )
       SELECT u.id AS user_id,
              COALESCE(vp.mediator_code, 'MED-' || UPPER(SUBSTRING(REPLACE(u.id::text, '-', '') FROM 1 FOR 8))) AS mediator_code,
              u.full_name AS display_name,
              vp.company_name
       FROM viewer_conns vc
       JOIN target_conns tc ON tc.other_id = vc.other_id
       JOIN users u ON u.id = vc.other_id
       JOIN vendor_profiles vp ON vp.user_id = u.id
       WHERE u.is_active = TRUE AND vp.approval_status = 'APPROVED' AND vp.profile_visibility <> 'HIDDEN'
       LIMIT 10`,
      [viewerId, targetUserId]
    );
    mutualConnections = mutRes.rows.map((m) => ({
      userId: m.user_id,
      mediatorCode: m.mediator_code,
      displayName: m.display_name,
      companyName: m.company_name,
    }));
  }

  return {
    userId: row.user_id,
    mediatorCode: row.mediator_code,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    companyName: row.company_name,
    vendorType: row.vendor_type,
    vendorCategory: row.vendor_category,
    bio: row.bio,
    experienceYears: row.experience_years,
    specializations: Array.isArray(row.specializations) ? row.specializations : [],
    verified: row.approval_status === "APPROVED",
    identityVerified: row.identity_verified,
    isActive: row.is_active,
    workingLocations: locs,
    activeListingCount: listingsRes.rowCount || 0,
    connectionStatus: connState.status,
    connectionId: connState.connectionId,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    profileVisibility: row.profile_visibility,
    connectionVisibility: row.connection_visibility,
    contactPrivacy: row.contact_privacy,
    reraRegistration: row.rera_registration,
    contactInfo: {
      email: canSeeContact ? row.email : null,
      phone: canSeeContact ? row.phone : null,
      businessAddress: canSeeContact ? row.business_address : null,
      unlockedReason,
    },
    publicListings: listingsRes.rows.map((p) => ({
      ...p,
      total_area: Number(p.total_area),
      total_price: Number(p.total_price),
    })),
    mutualConnections,
  };
}

export async function createConnectionRequest(params: {
  requesterId: string;
  requesterName: string;
  recipientId: string;
  message?: string;
}): Promise<
  | { ok: true; connectionId: string; status: string }
  | { ok: false; statusCode: number; error: string }
> {
  if (params.requesterId === params.recipientId) {
    return { ok: false, statusCode: 400, error: "You cannot send a connection request to yourself." };
  }

  const targetRes = await query<{ id: string; full_name: string; profile_visibility: string }>(
    `SELECT u.id, u.full_name, vp.profile_visibility
     FROM users u
     JOIN roles r ON r.id = u.role_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE u.id = $1 AND r.name = 'vendor' AND u.is_active = TRUE AND vp.approval_status = 'APPROVED'
     LIMIT 1`,
    [params.recipientId]
  );

  if (targetRes.rowCount === 0 || targetRes.rows[0].profile_visibility === "HIDDEN") {
    return { ok: false, statusCode: 404, error: "Mediator not found or unavailable for connections." };
  }

  const cleanMessage = params.message ? sanitizeText(params.message, 600) : null;

  const txResult = await withTransaction(async (client) => {
    const existingRes = await client.query<{
      id: string;
      requester_id: string;
      recipient_id: string;
      status: string;
    }>(
      `SELECT id, requester_id, recipient_id, status
       FROM mediator_connections
       WHERE LEAST(requester_id, recipient_id) = LEAST($1::uuid, $2::uuid)
         AND GREATEST(requester_id, recipient_id) = GREATEST($1::uuid, $2::uuid)
         AND status IN ('PENDING', 'ACCEPTED')
       FOR UPDATE`,
      [params.requesterId, params.recipientId]
    );

    if ((existingRes.rowCount || 0) > 0) {
      const existing = existingRes.rows[0];
      if (existing.status === "ACCEPTED") {
        return { ok: false as const, statusCode: 409, error: "You are already connected with this mediator." };
      }
      if (existing.requester_id === params.requesterId) {
        return { ok: false as const, statusCode: 409, error: "A pending connection request was already sent." };
      }
      return {
        ok: false as const,
        statusCode: 409,
        error: "This mediator has already sent you a pending connection request. Review it under Connection Requests.",
      };
    }

    const insRes = await client.query<{ id: string; status: string }>(
      `INSERT INTO mediator_connections (requester_id, recipient_id, status, message)
       VALUES ($1, $2, 'PENDING', $3)
       RETURNING id, status`,
      [params.requesterId, params.recipientId, cleanMessage]
    );

    return { ok: true as const, connectionId: insRes.rows[0].id, status: insRes.rows[0].status };
  });

  if (txResult.ok) {
    await createNotification({
      userId: params.recipientId,
      title: "New Mediator Connection Request",
      message: `${params.requesterName} sent you a mediator network connection request.`,
      type: "connection",
      linkUrl: "/dashboard/vendor/connections/requests",
      metadata: { connectionId: txResult.connectionId, requesterId: params.requesterId },
    });
  }

  return txResult;
}

export async function generateCollaborationCode(): Promise<string> {
  return `COL-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { query, withTransaction } from "./db";
import { isSecureCookies } from "./env";
import {
  constantTimeEqual,
  generateOpaqueToken,
  getClientIp,
  getUserAgent,
  sha256Hex,
  validateOrigin,
} from "./security";
import { logSecurityEvent } from "./audit";

export const SESSION_COOKIE_NAME = "anuradha_session";
export const REFRESH_COOKIE_NAME = "anuradha_refresh";
export const CSRF_COOKIE_NAME = "anuradha_csrf";

const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours absolute
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const INACTIVITY_TIMEOUT_MINUTES = 30;
const ROLE_PERMISSIONS_TTL_MS = 60 * 1000;

declare global {
  // eslint-disable-next-line no-var
  var __anuradhaRolePermissionsCache:
    | Map<number, { permissions: string[]; expiresAt: number }>
    | undefined;
}

async function getRolePermissions(roleId: number): Promise<string[]> {
  if (!globalThis.__anuradhaRolePermissionsCache) {
    globalThis.__anuradhaRolePermissionsCache = new Map();
  }
  const cacheMap = globalThis.__anuradhaRolePermissionsCache;
  const now = Date.now();
  const cached = cacheMap.get(roleId);
  if (cached && cached.expiresAt > now) {
    return cached.permissions;
  }
  const res = await query<{ code: string }>(
    `SELECT p.code
     FROM role_permissions rp
     JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = $1`,
    [roleId]
  );
  const permissions = res.rows.map((r) => r.code);
  cacheMap.set(roleId, { permissions, expiresAt: now + ROLE_PERMISSIONS_TTL_MS });
  return permissions;
}

export type AppRole = "customer" | "vendor" | "advisor" | "admin";
export type VendorApprovalStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "DOCUMENTS_REQUIRED"
  | "SUSPENDED";

export interface AuthenticatedUser {
  id: string;
  email: string;
  accountType: "customer" | "vendor" | "staff";
  role: AppRole;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  emailVerified: boolean;
  isActive: boolean;
  mfaEnabled: boolean;
  permissions: string[];
  vendorApprovalStatus?: VendorApprovalStatus | null;
  vendorRejectionReason?: string | null;
  vendorCompanyName?: string | null;
  unreadNotifications?: number;
  pendingConnectionRequests?: number;
}

export interface AuthContext {
  user: AuthenticatedUser;
  sessionId: string;
  tokenFamilyId: string;
  csrfToken: string;
  mfaVerified: boolean;
  expiresAt: string;
  lastActivityAt: string;
}

export interface SessionCookiesBundle {
  sessionToken: string;
  refreshToken: string;
  csrfToken: string;
  sessionId: string;
  expiresAt: Date;
  refreshExpiresAt: Date;
}

export function getDashboardPathForUser(user: {
  role: AppRole;
  vendorApprovalStatus?: VendorApprovalStatus | null;
}): string {
  if (user.role === "admin") return "/dashboard/admin";
  if (user.role === "vendor") {
    return user.vendorApprovalStatus === "APPROVED" ? "/dashboard/vendor" : "/vendor/pending";
  }
  return "/dashboard/user";
}

export async function createUserSession(params: {
  userId: string;
  mfaVerified: boolean;
  ipAddress: string;
  userAgent: string;
  tokenFamilyId?: string;
}): Promise<SessionCookiesBundle> {
  const sessionToken = generateOpaqueToken(32);
  const refreshToken = generateOpaqueToken(32);
  const csrfToken = generateOpaqueToken(32);
  const tokenFamilyId = params.tokenFamilyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_SECONDS * 1000);

  const res = await query<{ id: string }>(
    `INSERT INTO sessions (
      user_id, session_token_hash, refresh_token_hash, token_family_id,
      csrf_token, user_agent, ip_address, mfa_verified, expires_at, refresh_expires_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    RETURNING id`,
    [
      params.userId,
      sha256Hex(sessionToken),
      sha256Hex(refreshToken),
      tokenFamilyId,
      csrfToken,
      params.userAgent.slice(0, 512),
      params.ipAddress.slice(0, 64),
      params.mfaVerified,
      expiresAt,
      refreshExpiresAt,
    ]
  );

  return {
    sessionToken,
    refreshToken,
    csrfToken,
    sessionId: res.rows[0].id,
    expiresAt,
    refreshExpiresAt,
  };
}

export function attachSessionCookies(res: NextResponse, bundle: SessionCookiesBundle): void {
  const secure = isSecureCookies();

  res.cookies.set(SESSION_COOKIE_NAME, bundle.sessionToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: bundle.expiresAt,
  });

  res.cookies.set(REFRESH_COOKIE_NAME, bundle.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/auth",
    expires: bundle.refreshExpiresAt,
  });

  res.cookies.set(CSRF_COOKIE_NAME, bundle.csrfToken, {
    httpOnly: false, // Read by frontend JS and sent in X-CSRF-Token header
    secure,
    sameSite: "lax",
    path: "/",
    expires: bundle.expiresAt,
  });
}

export function clearSessionCookies(res: NextResponse): void {
  const secure = isSecureCookies();
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(REFRESH_COOKIE_NAME, "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 0,
  });
  res.cookies.set(CSRF_COOKIE_NAME, "", {
    httpOnly: false,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

async function resolveAuthContextFromToken(
  rawToken: string | undefined,
  options: { includeCounts?: boolean } = {}
): Promise<AuthContext | null> {
  if (!rawToken || rawToken.length < 32) {
    return null;
  }

  const includeCounts = Boolean(options.includeCounts);
  const tokenHash = sha256Hex(rawToken);
  const res = await query<{
    session_id: string;
    token_family_id: string;
    csrf_token: string;
    mfa_verified: boolean;
    expires_at: Date;
    last_activity_at: Date;
    revoked_at: Date | null;
    user_id: string;
    email: string;
    account_type: "customer" | "vendor" | "staff";
    role_id: number;
    role_name: AppRole;
    full_name: string;
    phone: string | null;
    avatar_url: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    email_verified: boolean;
    is_active: boolean;
    mfa_enabled: boolean;
    vendor_approval_status: VendorApprovalStatus | null;
    vendor_rejection_reason: string | null;
    vendor_company_name: string | null;
    unread_notifications: number | null;
    pending_connection_requests: number | null;
  }>(
    `SELECT
       s.id AS session_id,
       s.token_family_id,
       s.csrf_token,
       s.mfa_verified,
       s.expires_at,
       s.last_activity_at,
       s.revoked_at,
       u.id AS user_id,
       u.email,
       u.account_type,
       u.role_id,
       r.name AS role_name,
       u.full_name,
       u.phone,
       u.avatar_url,
       u.address,
       u.city,
       u.state,
       u.pincode,
       u.email_verified,
       u.is_active,
       u.mfa_enabled,
       vp.approval_status AS vendor_approval_status,
       vp.rejection_reason AS vendor_rejection_reason,
       vp.company_name AS vendor_company_name,
       ${
         includeCounts
           ? `(SELECT COUNT(*)::int FROM notifications n WHERE n.user_id = u.id AND n.is_read = FALSE) AS unread_notifications,
       CASE
         WHEN u.account_type = 'vendor' THEN
           (SELECT COUNT(*)::int FROM mediator_connections mc WHERE mc.recipient_id = u.id AND mc.status = 'PENDING')
         ELSE 0
       END AS pending_connection_requests`
           : `0 AS unread_notifications,
       0 AS pending_connection_requests`
       }
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN vendor_profiles vp ON vp.user_id = u.id
     WHERE s.session_token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );

  if (res.rowCount === 0) {
    return null;
  }

  const row = res.rows[0];
  const now = Date.now();

  if (row.revoked_at || !row.is_active || new Date(row.expires_at).getTime() <= now) {
    return null;
  }

  // Defense-in-depth: never allow an un-MFA-verified session when account MFA is enabled
  if (row.mfa_enabled && !row.mfa_verified) {
    return null;
  }

  const lastActivityMs = new Date(row.last_activity_at).getTime();
  if (now - lastActivityMs > INACTIVITY_TIMEOUT_MINUTES * 60 * 1000) {
    await query(
      `UPDATE sessions SET revoked_at = NOW(), revoke_reason = 'inactivity_timeout' WHERE id = $1 AND revoked_at IS NULL`,
      [row.session_id]
    );
    return null;
  }

  // Throttle activity update to once per 60 seconds (non-blocking)
  if (now - lastActivityMs > 60 * 1000) {
    void query(`UPDATE sessions SET last_activity_at = NOW() WHERE id = $1`, [row.session_id]).catch(() => {});
  }

  const permissions = await getRolePermissions(row.role_id);

  return {
    user: {
      id: row.user_id,
      email: row.email,
      accountType: row.account_type,
      role: row.role_name,
      fullName: row.full_name,
      phone: row.phone,
      avatarUrl: row.avatar_url,
      address: row.address,
      city: row.city,
      state: row.state,
      pincode: row.pincode,
      emailVerified: row.email_verified,
      isActive: row.is_active,
      mfaEnabled: row.mfa_enabled,
      permissions,
      vendorApprovalStatus: row.vendor_approval_status,
      vendorRejectionReason: row.vendor_rejection_reason,
      vendorCompanyName: row.vendor_company_name,
      unreadNotifications: row.unread_notifications ?? 0,
      pendingConnectionRequests: row.pending_connection_requests ?? 0,
    },
    sessionId: row.session_id,
    tokenFamilyId: row.token_family_id,
    csrfToken: row.csrf_token,
    mfaVerified: row.mfa_verified,
    expiresAt: new Date(row.expires_at).toISOString(),
    lastActivityAt: new Date(row.last_activity_at).toISOString(),
  };
}

export async function getAuthContext(
  request: NextRequest,
  options: { includeCounts?: boolean } = {}
): Promise<AuthContext | null> {
  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return resolveAuthContextFromToken(rawToken, options);
}

const getServerAuthContextCached = cache(async (includeCounts: boolean): Promise<AuthContext | null> => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveAuthContextFromToken(rawToken, { includeCounts });
});

export async function getServerAuthContext(
  _options: { includeCounts?: boolean } = {}
): Promise<AuthContext | null> {
  // Share one cached per-request session lookup between dashboard layouts and pages
  return getServerAuthContextCached(true);
}

export function verifyCsrfForMutation(request: NextRequest, sessionCsrfToken?: string): boolean {
  if (!validateOrigin(request)) {
    return false;
  }

  const headerCsrf = request.headers.get("x-csrf-token")?.trim();
  const cookieCsrf = request.cookies.get(CSRF_COOKIE_NAME)?.value?.trim();

  if (!headerCsrf || !cookieCsrf) {
    return false;
  }
  if (!constantTimeEqual(headerCsrf, cookieCsrf)) {
    return false;
  }
  if (sessionCsrfToken && !constantTimeEqual(headerCsrf, sessionCsrfToken)) {
    return false;
  }
  return true;
}

export async function requireAuth(
  request: NextRequest,
  options: {
    requiredPermission?: string;
    allowedRoles?: AppRole[];
    requireCsrf?: boolean;
  } = {}
): Promise<
  | { ok: true; auth: AuthContext }
  | { ok: false; response: NextResponse }
> {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    await logSecurityEvent({
      eventType: "suspicious_origin_blocked",
      severity: "warning",
      ipAddress: ip,
      userAgent: ua,
      targetResource: request.nextUrl.pathname,
      status: "blocked",
    });
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden request origin." }, { status: 403 }),
    };
  }

  const auth = await getAuthContext(request);
  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase());
  if ((options.requireCsrf ?? isMutation) && !verifyCsrfForMutation(request, auth.csrfToken)) {
    await logSecurityEvent({
      eventType: "csrf_validation_failed",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: request.nextUrl.pathname,
      ipAddress: ip,
      userAgent: ua,
      status: "blocked",
    });
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 }),
    };
  }

  if (options.allowedRoles && !options.allowedRoles.includes(auth.user.role)) {
    await logSecurityEvent({
      eventType: "unauthorized_role_access_attempt",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: request.nextUrl.pathname,
      ipAddress: ip,
      userAgent: ua,
      status: "blocked",
      metadata: { allowedRoles: options.allowedRoles, userRole: auth.user.role },
    });
    return {
      ok: false,
      response: NextResponse.json({ error: "Access denied for your role." }, { status: 403 }),
    };
  }

  if (options.requiredPermission && !auth.user.permissions.includes(options.requiredPermission)) {
    await logSecurityEvent({
      eventType: "unauthorized_access_attempt",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: request.nextUrl.pathname,
      ipAddress: ip,
      userAgent: ua,
      status: "blocked",
      metadata: { requiredPermission: options.requiredPermission, userRole: auth.user.role },
    });
    return {
      ok: false,
      response: NextResponse.json({ error: "Insufficient permissions." }, { status: 403 }),
    };
  }

  return { ok: true, auth };
}

/**
 * Strict backend authorization guard for ALL protected vendor APIs.
 * Verifies:
 * 1. Valid authenticated session & CSRF
 * 2. Exact VENDOR role
 * 3. Account active
 * 4. Vendor approval_status === 'APPROVED'
 */
export async function requireApprovedVendor(
  request: NextRequest,
  options: { requireCsrf?: boolean } = {}
): Promise<
  | { ok: true; auth: AuthContext }
  | { ok: false; response: NextResponse }
> {
  const authCheck = await requireAuth(request, {
    allowedRoles: ["vendor"],
    requireCsrf: options.requireCsrf,
  });
  if (!authCheck.ok) return authCheck;

  const { auth } = authCheck;
  const approvalStatus = auth.user.vendorApprovalStatus;
  if (!approvalStatus) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Vendor profile not found.", approvalStatus: "PENDING" },
        { status: 403 }
      ),
    };
  }

  if (approvalStatus !== "APPROVED") {
    await logSecurityEvent({
      eventType: "vendor_unapproved_access_blocked",
      severity: "warning",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: request.nextUrl.pathname,
      ipAddress: getClientIp(request),
      userAgent: getUserAgent(request),
      status: "blocked",
      metadata: { approvalStatus },
    });
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            approvalStatus === "SUSPENDED"
              ? "Your vendor account has been suspended."
              : approvalStatus === "REJECTED"
              ? "Your vendor application was rejected."
              : approvalStatus === "DOCUMENTS_REQUIRED"
              ? "Additional compliance documents are required before vendor access is enabled."
              : "Your vendor account is awaiting Admin approval.",
          approvalStatus,
          rejectionReason: auth.user.vendorRejectionReason || null,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, auth };
}

export async function rotateRefreshSession(request: NextRequest): Promise<{
  ok: boolean;
  bundle?: SessionCookiesBundle;
  userId?: string;
  reason?: string;
}> {
  const rawRefresh = request.cookies.get(REFRESH_COOKIE_NAME)?.value;
  if (!rawRefresh || rawRefresh.length < 32) {
    return { ok: false, reason: "Missing refresh token." };
  }

  const refreshHash = sha256Hex(rawRefresh);
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  return withTransaction(async (client) => {
    const existingRes = await client.query<{
      id: string;
      user_id: string;
      token_family_id: string;
      mfa_verified: boolean;
      refresh_expires_at: Date;
      revoked_at: Date | null;
      revoke_reason: string | null;
      is_active: boolean;
    }>(
      `SELECT s.id, s.user_id, s.token_family_id, s.mfa_verified, s.refresh_expires_at, s.revoked_at, s.revoke_reason, u.is_active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.refresh_token_hash = $1
       FOR UPDATE`,
      [refreshHash]
    );

    if (existingRes.rowCount === 0) {
      return { ok: false, reason: "Invalid refresh token." };
    }

    const row = existingRes.rows[0];

    if (row.revoked_at) {
      await client.query(
        `UPDATE sessions
         SET revoked_at = COALESCE(revoked_at, NOW()),
             revoke_reason = COALESCE(revoke_reason, 'refresh_token_reuse_detected')
         WHERE token_family_id = $1`,
        [row.token_family_id]
      );
      await logSecurityEvent({
        eventType: "refresh_token_reuse_detected",
        severity: "critical",
        actorUserId: row.user_id,
        targetResource: "sessions",
        targetId: row.token_family_id,
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
      });
      return { ok: false, reason: "Refresh token reuse detected. Session family revoked." };
    }

    if (!row.is_active || new Date(row.refresh_expires_at).getTime() <= Date.now()) {
      await client.query(
        `UPDATE sessions SET revoked_at = NOW(), revoke_reason = 'refresh_expired' WHERE id = $1`,
        [row.id]
      );
      return { ok: false, reason: "Refresh token expired." };
    }

    await client.query(
      `UPDATE sessions SET revoked_at = NOW(), revoke_reason = 'rotated' WHERE id = $1`,
      [row.id]
    );

    const sessionToken = generateOpaqueToken(32);
    const nextRefreshToken = generateOpaqueToken(32);
    const csrfToken = generateOpaqueToken(32);
    const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
    const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_SECONDS * 1000);

    const insertRes = await client.query<{ id: string }>(
      `INSERT INTO sessions (
        user_id, session_token_hash, refresh_token_hash, token_family_id,
        csrf_token, user_agent, ip_address, mfa_verified, expires_at, refresh_expires_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING id`,
      [
        row.user_id,
        sha256Hex(sessionToken),
        sha256Hex(nextRefreshToken),
        row.token_family_id,
        csrfToken,
        ua.slice(0, 512),
        ip.slice(0, 64),
        row.mfa_verified,
        expiresAt,
        refreshExpiresAt,
      ]
    );

    return {
      ok: true,
      userId: row.user_id,
      bundle: {
        sessionToken,
        refreshToken: nextRefreshToken,
        csrfToken,
        sessionId: insertRes.rows[0].id,
        expiresAt,
        refreshExpiresAt,
      },
    };
  });
}

export async function revokeAllUserSessions(userId: string, reason: string): Promise<void> {
  await query(
    `UPDATE sessions
     SET revoked_at = NOW(), revoke_reason = $2
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId, reason.slice(0, 120)]
  );
}

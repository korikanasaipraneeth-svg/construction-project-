import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import argon2 from "argon2";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPool, query } from "@/lib/db";

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));

const PORT = 3203;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const TEST_PASS = "MediatorNet!Test#9941";

interface TestUser {
  id: string;
  email: string;
  cookie: string;
  csrfToken: string;
}

let serverProc: ChildProcess | null = null;
const createdUserIds: string[] = [];
const createdDocFiles: string[] = [];
const runTag = crypto.randomBytes(4).toString("hex");

let m1!: TestUser; // Mediator 1 (Hyderabad, contactPrivacy = COLLABORATION_ONLY, owns prop1)
let m2!: TestUser; // Mediator 2 (Hyderabad, contactPrivacy = CONNECTIONS_ONLY)
let m3!: TestUser; // Mediator 3 (Bengaluru / HIDDEN initially, then PUBLIC_MEDIATORS for IDOR tests)
let pendingVendor!: TestUser;
let buyerUser!: TestUser;

let locHydGachibowliId = "";
let locHydBanjaraId = "";
let locBlrWhitefieldId = "";
let prop1Id = "";
let doc1Id = "";
let foreignDocId = "";

async function waitForServer(url: string, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Mediator Network E2E Next.js server did not respond on ${url}`);
}

async function createSeededUser(params: {
  roleName: "vendor" | "customer";
  fullName: string;
  email: string;
  phone: string;
  companyName?: string;
  approvalStatus?: "APPROVED" | "PENDING";
  profileVisibility?: "PUBLIC_MEDIATORS" | "MEDIATORS_ONLY" | "HIDDEN";
  contactPrivacy?: "HIDDEN" | "CONNECTIONS_ONLY" | "COLLABORATION_ONLY";
  experienceYears?: number;
  specializations?: string[];
  identityVerified?: boolean;
}): Promise<TestUser> {
  const roleRes = await query<{ id: number }>(
    `SELECT id FROM roles WHERE name = $1 LIMIT 1`,
    [params.roleName]
  );
  if (roleRes.rowCount === 0) throw new Error(`Missing role ${params.roleName}`);
  const roleId = roleRes.rows[0].id;
  const hash = await argon2.hash(TEST_PASS, { type: argon2.argon2id });

  const accountType = params.roleName === "vendor" ? "vendor" : "customer";
  const userRes = await query<{ id: string }>(
    `INSERT INTO users (
       role_id, account_type, full_name, email, phone, password_hash,
       city, state, pincode, is_active, email_verified, mfa_enabled
     ) VALUES ($1, $2, $3, $4, $5, $6, 'Hyderabad', 'Telangana', '500032', TRUE, TRUE, FALSE)
     RETURNING id`,
    [roleId, accountType, params.fullName, params.email, params.phone, hash]
  );
  const userId = userRes.rows[0].id;
  createdUserIds.push(userId);

  if (params.roleName === "vendor") {
    const code = `MED-T-${runTag.toUpperCase()}-${createdUserIds.length}`;
    const gstSuffix = crypto.randomBytes(2).toString("hex").toUpperCase();
    const gstin = `36AAACT${1000 + createdUserIds.length}${gstSuffix}`.slice(0, 15);
    await query(
      `INSERT INTO vendor_profiles (
         user_id, company_name, authorized_signatory, gstin, vendor_type, vendor_category,
         annual_turnover, compliance_status, business_address,
         approval_status, approved_at, identity_verified,
         mediator_code, bio, experience_years, specializations,
         profile_visibility, connection_visibility, contact_privacy
       ) VALUES (
         $1, $2, $3, $4, 'Company', 'Open Plots',
         '₹5 Cr - ₹25 Cr', 'approved', 'Plot 42, Financial District, Hyderabad',
         $5, NOW(), $6,
         $7, $8, $9, $10::jsonb,
         $11, 'PUBLIC', $12
       )`,
      [
        userId,
        params.companyName || `${params.fullName} Realty`,
        params.fullName,
        gstin,
        params.approvalStatus || "APPROVED",
        params.identityVerified ?? true,
        code,
        "Verified regional real-estate mediator specializing in residential & commercial plots.",
        params.experienceYears ?? 6,
        JSON.stringify(params.specializations || ["Open Plots", "Commercial Properties"]),
        params.profileVisibility || "PUBLIC_MEDIATORS",
        params.contactPrivacy || "CONNECTIONS_ONLY",
      ]
    );
  }

  return { id: userId, email: params.email, cookie: "", csrfToken: "" };
}

async function signIn(user: TestUser): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: BASE_URL,
    },
    body: JSON.stringify({ email: user.email, password: TEST_PASS }),
  });
  expect(res.status).toBe(200);
  const bodyData = (await res.json().catch(() => ({}))) as { csrfToken?: string };
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie") || ""];
  const cookiePair = setCookies
    .map((c) => c.split(";")[0])
    .filter(Boolean)
    .join("; ");
  expect(cookiePair).toContain("anuradha_session=");
  const csrfMatch = cookiePair.match(/anuradha_csrf=([^;]+)/);
  user.cookie = cookiePair;
  user.csrfToken = csrfMatch?.[1] || bodyData.csrfToken || "";
  expect(user.csrfToken.length).toBeGreaterThan(10);
  return cookiePair;
}

async function apiReq(
  user: TestUser | null,
  method: string,
  routePath: string,
  body?: unknown
) {
  const headers: Record<string, string> = {
    Origin: BASE_URL,
  };
  if (user?.cookie) headers.Cookie = user.cookie;
  if (user?.csrfToken && method !== "GET" && method !== "HEAD") {
    headers["X-CSRF-Token"] = user.csrfToken;
  }
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${routePath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get("content-type") || "";
  const data = ct.includes("application/json") ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, data };
}

beforeAll(async () => {
  const nextBin = path.resolve(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  serverProc = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: "production",
      COOKIE_SECURE: "false",
      ALLOWED_ORIGINS: BASE_URL,
    },
    stdio: "pipe",
  });
  await waitForServer(BASE_URL);

  // Locate seeded structured locations
  const locRes = await query<{ id: string; city: string; area: string }>(
    `SELECT id, city, area FROM locations WHERE is_active = TRUE`
  );
  locHydGachibowliId =
    locRes.rows.find((r) => r.city === "Hyderabad" && r.area === "Gachibowli")?.id ||
    locRes.rows[0].id;
  locHydBanjaraId =
    locRes.rows.find((r) => r.city === "Hyderabad" && r.area === "Banjara Hills")?.id ||
    locRes.rows[0].id;
  locBlrWhitefieldId =
    locRes.rows.find((r) => r.city === "Bengaluru" && r.area === "Whitefield")?.id ||
    locRes.rows[locRes.rows.length - 1].id;

  m1 = await createSeededUser({
    roleName: "vendor",
    fullName: `Arjun Mediator ${runTag}`,
    companyName: `Deccan Crest Realty ${runTag}`,
    email: `med1.${runTag}@anuradha.test`,
    phone: "+919848011001",
    contactPrivacy: "COLLABORATION_ONLY",
    experienceYears: 8,
    specializations: ["Open Plots", "Villas"],
  });

  m2 = await createSeededUser({
    roleName: "vendor",
    fullName: `Sneha Mediator ${runTag}`,
    companyName: `Jubilee Bridge Partners ${runTag}`,
    email: `med2.${runTag}@anuradha.test`,
    phone: "+919848022002",
    contactPrivacy: "CONNECTIONS_ONLY",
    experienceYears: 5,
    specializations: ["Open Plots", "Commercial Properties"],
  });

  m3 = await createSeededUser({
    roleName: "vendor",
    fullName: `Vikram Hidden ${runTag}`,
    companyName: `Hidden Horizon Estates ${runTag}`,
    email: `med3.${runTag}@anuradha.test`,
    phone: "+919848033003",
    profileVisibility: "HIDDEN",
    contactPrivacy: "CONNECTIONS_ONLY",
    experienceYears: 3,
    specializations: ["Open Plots"],
  });

  pendingVendor = await createSeededUser({
    roleName: "vendor",
    fullName: `Pending Mediator ${runTag}`,
    companyName: `Pending Realty ${runTag}`,
    email: `pending.${runTag}@anuradha.test`,
    phone: "+919848044004",
    approvalStatus: "PENDING",
  });

  buyerUser = await createSeededUser({
    roleName: "customer",
    fullName: `Customer User ${runTag}`,
    email: `buyer.${runTag}@anuradha.test`,
    phone: "+919848055005",
  });

  await Promise.all([signIn(m1), signIn(m2), signIn(m3), signIn(pendingVendor), signIn(buyerUser)]);

  // Assign m3 to Bengaluru location directly in DB for negative discovery / IDOR tests
  await query(
    `INSERT INTO mediator_working_locations (vendor_user_id, location_id, is_primary) VALUES ($1, $2, TRUE)`,
    [m3.id, locBlrWhitefieldId]
  );

  // Create one published property owned by m1
  const propRes = await query<{ id: string }>(
    `INSERT INTO properties (
       vendor_id, property_code, title, slug, category, listing_purpose, property_type,
       full_address, locality, city, district, state, pincode,
       total_area, area_unit, price_per_sqft, total_price,
       description, status, published_at
     ) VALUES (
       $1, $2, $3, $4, 'Open Plots', 'SALE', 'Villa Plot',
       'Plot 88, Gachibowli Circle, Hyderabad', 'Gachibowli', 'Hyderabad', 'Rangareddy', 'Telangana', '500032',
       2400, 'Sq.Ft', 9500, 22800000,
       'Verified gated villa plot available for co-broking collaboration.',
       'PUBLISHED', NOW()
     )
     RETURNING id`,
    [
      m1.id,
      `AC-MNET-${runTag.toUpperCase()}`,
      `Gachibowli Sovereign Plot ${runTag}`,
      `gachibowli-sovereign-plot-${runTag}`,
    ]
  );
  prop1Id = propRes.rows[0].id;

  // Create real document files in local upload storage for document-share E2E + IDOR verification
  const storageDir = process.env.UPLOAD_DIR || "storage/uploads";
  const resolvedDir = path.resolve(process.cwd(), storageDir);
  await fsp.mkdir(resolvedDir, { recursive: true });

  const stored1 = `collab-mnet-${runTag}-1.txt`;
  const stored2 = `collab-mnet-${runTag}-2.txt`;
  const path1 = path.join(resolvedDir, stored1);
  const path2 = path.join(resolvedDir, stored2);
  await fsp.writeFile(path1, "Confidential Title Deed Summary for Collaboration", "utf8");
  await fsp.writeFile(path2, "Buyer Foreign Document", "utf8");
  createdDocFiles.push(path1, path2);

  const doc1Res = await query<{ id: string }>(
    `INSERT INTO documents (user_id, category, original_filename, stored_filename, mime_type, size_bytes, sha256_checksum)
     VALUES ($1, 'architectural_brief', 'title-deed-summary.txt', $2, 'text/plain', 48, $3)
     RETURNING id`,
    [m1.id, stored1, crypto.randomBytes(32).toString("hex")]
  );
  doc1Id = doc1Res.rows[0].id;

  const foreignDocRes = await query<{ id: string }>(
    `INSERT INTO documents (user_id, category, original_filename, stored_filename, mime_type, size_bytes, sha256_checksum)
     VALUES ($1, 'kyc_id', 'foreign-doc.txt', $2, 'text/plain', 22, $3)
     RETURNING id`,
    [buyerUser.id, stored2, crypto.randomBytes(32).toString("hex")]
  );
  foreignDocId = foreignDocRes.rows[0].id;
});

afterAll(async () => {
  if (serverProc) {
    serverProc.kill("SIGTERM");
    serverProc = null;
  }

  for (const fp of createdDocFiles) {
    await fsp.unlink(fp).catch(() => undefined);
  }

  if (createdUserIds.length > 0) {
    await query(
      `DELETE FROM notifications WHERE user_id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
    await query(
      `DELETE FROM collaboration_activities WHERE actor_user_id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
    await query(
      `DELETE FROM property_collaborations WHERE owner_vendor_id = ANY($1::uuid[]) OR requester_vendor_id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
    await query(
      `DELETE FROM mediator_connections WHERE requester_id = ANY($1::uuid[]) OR recipient_id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
    await query(
      `DELETE FROM mediator_working_locations WHERE vendor_user_id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
    await query(
      `DELETE FROM properties WHERE vendor_id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
    await query(
      `DELETE FROM documents WHERE user_id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
    await query(
      `DELETE FROM sessions WHERE user_id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
    await query(
      `DELETE FROM vendor_profiles WHERE user_id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
    await query(
      `DELETE FROM users WHERE id = ANY($1::uuid[])`,
      [createdUserIds]
    ).catch(() => undefined);
  }

  await getPool().end();
});

describe("Mediator Network, Location Discovery, Connections & Collaborations E2E", () => {
  let activeConnectionId = "";
  let activeCollabId = "";

  it("enforces strict RBAC (401 unauth, 403 customer & unapproved vendor)", async () => {
    const rUnauth = await apiReq(null, "GET", "/api/vendor/mediators");
    expect(rUnauth.status).toBe(401);

    const rBuyer = await apiReq(buyerUser, "GET", "/api/vendor/mediators");
    expect(rBuyer.status).toBe(403);

    const rPending = await apiReq(pendingVendor, "GET", "/api/vendor/mediators");
    expect(rPending.status).toBe(403);

    const rBuyerLoc = await apiReq(buyerUser, "PATCH", "/api/vendor/locations", {
      workingLocationIds: [locHydGachibowliId],
    });
    expect(rBuyerLoc.status).toBe(403);
  });

  it("loads structured Indian location hierarchy and saves working locations", async () => {
    const locRes = await apiReq(m1, "GET", "/api/vendor/locations?state=Telangana");
    expect(locRes.status).toBe(200);
    expect(Array.isArray(locRes.data.locations)).toBe(true);
    expect(locRes.data.hierarchy.states).toContain("Telangana");
    expect(locRes.data.hierarchy.cities).toContain("Hyderabad");

    const updM1 = await apiReq(m1, "PATCH", "/api/vendor/locations", {
      workingLocationIds: [locHydGachibowliId, locHydBanjaraId],
      primaryLocationId: locHydGachibowliId,
    });
    expect(updM1.status).toBe(200);
    expect(updM1.data.workingLocations.length).toBe(2);

    const updM2 = await apiReq(m2, "PATCH", "/api/vendor/locations", {
      workingLocationIds: [locHydGachibowliId],
      primaryLocationId: locHydGachibowliId,
    });
    expect(updM2.status).toBe(200);
  });

  it("discovers mediators by location without exposing private contacts, self, or hidden profiles", async () => {
    const disc = await apiReq(
      m1,
      "GET",
      `/api/vendor/mediators?city=Hyderabad&area=Gachibowli&q=${encodeURIComponent(runTag)}`
    );
    expect(disc.status).toBe(200);
    const items = disc.data.mediators as Array<{
      userId: string;
      displayName: string;
      connectionStatus: string;
      email?: string;
      phone?: string;
    }>;
    // M2 must be found; M1 (self) and M3 (HIDDEN & Bengaluru) must NOT be in results
    expect(items.some((x) => x.userId === m2.id)).toBe(true);
    expect(items.some((x) => x.userId === m1.id)).toBe(false);
    expect(items.some((x) => x.userId === m3.id)).toBe(false);

    // Ensure no raw email/phone leaks in discovery payload
    const m2Card = items.find((x) => x.userId === m2.id)!;
    expect(m2Card.connectionStatus).toBe("CONNECT");
    expect(m2Card.email).toBeUndefined();
    expect(m2Card.phone).toBeUndefined();

    // Unconnected profile view must mask contact info
    const profRes = await apiReq(m1, "GET", `/api/vendor/mediators/${m2.id}`);
    expect(profRes.status).toBe(200);
    expect(profRes.data.mediator.contactInfo.email).toBeNull();
    expect(profRes.data.mediator.contactInfo.phone).toBeNull();
    expect(profRes.data.mediator.contactInfo.businessAddress).toBeNull();

    // Hidden profile m3 returns 404 to non-owner
    const hiddenProf = await apiReq(m1, "GET", `/api/vendor/mediators/${m3.id}`);
    expect(hiddenProf.status).toBe(404);
  });

  it("handles connection validation, cancel, reject, duplicate prevention, and acceptance", async () => {
    // Self connection rejected
    const selfConn = await apiReq(m1, "POST", "/api/vendor/connections", {
      recipientId: m1.id,
      message: "Self test",
    });
    expect(selfConn.status).toBe(400);

    // Non-mediator connection rejected
    const buyerConn = await apiReq(m1, "POST", "/api/vendor/connections", {
      recipientId: buyerUser.id,
    });
    expect(buyerConn.status).toBe(404);

    // Send & cancel flow
    const cCancelCreate = await apiReq(m1, "POST", "/api/vendor/connections", {
      recipientId: m2.id,
      message: "Connecting to cancel first",
    });
    expect(cCancelCreate.status).toBe(201);
    const cCancelId = cCancelCreate.data.connectionId as string;

    // Duplicate & reverse request while pending must 409
    const cDup = await apiReq(m1, "POST", "/api/vendor/connections", { recipientId: m2.id });
    expect(cDup.status).toBe(409);
    const cRev = await apiReq(m2, "POST", "/api/vendor/connections", { recipientId: m1.id });
    expect(cRev.status).toBe(409);

    // Recipient cannot cancel sender's request (403); third-party IDOR cannot accept (403)
    const cWrongCancel = await apiReq(m2, "PATCH", `/api/vendor/connections/${cCancelId}`, {
      action: "CANCEL",
    });
    expect(cWrongCancel.status).toBe(403);

    const cCancelOk = await apiReq(m1, "PATCH", `/api/vendor/connections/${cCancelId}`, {
      action: "CANCEL",
    });
    expect(cCancelOk.status).toBe(200);
    expect(cCancelOk.data.status).toBe("CANCELLED");

    // Send M2 -> M1 & M1 rejects
    const cRejectCreate = await apiReq(m2, "POST", "/api/vendor/connections", {
      recipientId: m1.id,
      message: "Test reject flow",
    });
    expect(cRejectCreate.status).toBe(201);
    const cRejectRes = await apiReq(
      m1,
      "PATCH",
      `/api/vendor/connections/${cRejectCreate.data.connectionId}`,
      { action: "REJECT" }
    );
    expect(cRejectRes.status).toBe(200);
    expect(cRejectRes.data.status).toBe("REJECTED");

    // Fresh request M1 -> M2 & M2 accepts
    const cCreate = await apiReq(m1, "POST", "/api/vendor/connections", {
      recipientId: m2.id,
      message: "Let us co-broke in Gachibowli",
    });
    expect(cCreate.status).toBe(201);
    activeConnectionId = cCreate.data.connectionId;

    const reqList = await apiReq(m2, "GET", "/api/vendor/connections/requests?box=incoming");
    expect(reqList.status).toBe(200);
    expect(
      (reqList.data.requests as Array<{ id: string }>).some((r) => r.id === activeConnectionId)
    ).toBe(true);

    // M3 IDOR cannot accept
    const m3Accept = await apiReq(m3, "PATCH", `/api/vendor/connections/${activeConnectionId}`, {
      action: "ACCEPT",
    });
    expect(m3Accept.status).toBe(403);

    // M2 accepts
    const acceptRes = await apiReq(m2, "PATCH", `/api/vendor/connections/${activeConnectionId}`, {
      action: "ACCEPT",
    });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.data.status).toBe("ACCEPTED");

    // M2 has contactPrivacy = CONNECTIONS_ONLY -> M1 can now see M2's email/phone
    const m2ProfAfter = await apiReq(m1, "GET", `/api/vendor/mediators/${m2.id}`);
    expect(m2ProfAfter.status).toBe(200);
    expect(m2ProfAfter.data.mediator.connectionStatus).toBe("CONNECTED");
    expect(m2ProfAfter.data.mediator.contactInfo.email).toBe(m2.email);

    // M1 has contactPrivacy = COLLABORATION_ONLY -> M2 still sees null contact until active collab!
    const m1ProfAfter = await apiReq(m2, "GET", `/api/vendor/mediators/${m1.id}`);
    expect(m1ProfAfter.status).toBe(200);
    expect(m1ProfAfter.data.mediator.connectionStatus).toBe("CONNECTED");
    expect(m1ProfAfter.data.mediator.contactInfo.email).toBeNull();
  });

  it("enforces connected-mediator gate and lifecycle on property collaborations & document sharing", async () => {
    // M3 (unconnected) blocked from collaborating on prop1 (403)
    const m3Collab = await apiReq(m3, "POST", "/api/vendor/collaborations", {
      propertyId: prop1Id,
      purpose: "Buyer Match",
      buyerRequirement: "Looking for villa plot in Gachibowli above 2000 sqft.",
    });
    expect(m3Collab.status).toBe(403);

    // Self-collaboration blocked (400)
    const selfCollab = await apiReq(m1, "POST", "/api/vendor/collaborations", {
      propertyId: prop1Id,
      purpose: "Buyer Match",
      buyerRequirement: "Self property collaboration test requirement.",
    });
    expect(selfCollab.status).toBe(400);

    // Connected M2 requests collaboration on prop1
    const cReq = await apiReq(m2, "POST", "/api/vendor/collaborations", {
      propertyId: prop1Id,
      purpose: "Direct Buyer Lead",
      buyerRequirement: "Verified NRI buyer seeking 2400 sqft villa plot in Gachibowli.",
      buyerBudgetRange: "2.1 Cr - 2.4 Cr",
      preferredLocation: "Gachibowli, Hyderabad",
    });
    expect(cReq.status).toBe(201);
    activeCollabId = cReq.data.collaboration.id;

    // Duplicate pending collaboration blocked (409)
    const cDup = await apiReq(m2, "POST", "/api/vendor/collaborations", {
      propertyId: prop1Id,
      purpose: "Direct Buyer Lead",
      buyerRequirement: "Duplicate collaboration check with same buyer.",
    });
    expect(cDup.status).toBe(409);

    // Before acceptance: M2 still cannot see M1's private contact details
    const beforeAccept = await apiReq(m2, "GET", `/api/vendor/collaborations/${activeCollabId}`);
    expect(beforeAccept.status).toBe(200);
    expect(beforeAccept.data.collaboration.participants.owner.email).toBeNull();

    // M3 IDOR read/mutate blocked (403)
    const m3View = await apiReq(m3, "GET", `/api/vendor/collaborations/${activeCollabId}`);
    expect(m3View.status).toBe(403);

    // Requester M2 cannot accept own request (403)
    const wrongAccept = await apiReq(m2, "PATCH", `/api/vendor/collaborations/${activeCollabId}`, {
      action: "ACCEPT",
    });
    expect(wrongAccept.status).toBe(403);

    // Owner M1 accepts collaboration with shareOwnerContact = true -> ACTIVE
    const acceptCollab = await apiReq(m1, "PATCH", `/api/vendor/collaborations/${activeCollabId}`, {
      action: "ACCEPT",
      responseNote: "Happy to co-broke. Please schedule client walkthrough.",
      shareOwnerContact: true,
    });
    expect(acceptCollab.status).toBe(200);
    expect(acceptCollab.data.status).toBe("ACTIVE");

    // After acceptance: M2 can see M1's contact details in workspace AND mediator profile
    const afterAccept = await apiReq(m2, "GET", `/api/vendor/collaborations/${activeCollabId}`);
    expect(afterAccept.status).toBe(200);
    expect(afterAccept.data.collaboration.participants.owner.email).toBe(m1.email);

    const m1ProfUnlocked = await apiReq(m2, "GET", `/api/vendor/mediators/${m1.id}`);
    expect(m1ProfUnlocked.status).toBe(200);
    expect(m1ProfUnlocked.data.mediator.contactInfo.email).toBe(m1.email);

    // Workspace message & IDOR document sharing check
    const msgRes = await apiReq(
      m2,
      "POST",
      `/api/vendor/collaborations/${activeCollabId}/activities`,
      { activityType: "MESSAGE", content: "Client confirmed visit for Saturday morning." }
    );
    expect(msgRes.status).toBe(201);

    // Sharing someone else's document blocked (403)
    const idorDocRes = await apiReq(
      m2,
      "POST",
      `/api/vendor/collaborations/${activeCollabId}/activities`,
      {
        activityType: "DOCUMENT_SHARE",
        content: "Attempting foreign doc attach",
        documentId: foreignDocId,
      }
    );
    expect(idorDocRes.status).toBe(403);

    // Owner M1 shares own doc1
    const shareDocRes = await apiReq(
      m1,
      "POST",
      `/api/vendor/collaborations/${activeCollabId}/activities`,
      {
        activityType: "DOCUMENT_SHARE",
        content: "Sharing Title Deed Summary for verification.",
        documentId: doc1Id,
      }
    );
    expect(shareDocRes.status).toBe(201);

    // M2 downloads shared doc1 -> 200
    const dlOk = await apiReq(
      m2,
      "GET",
      `/api/vendor/collaborations/${activeCollabId}/documents/${doc1Id}`
    );
    expect(dlOk.status).toBe(200);
    expect(String(dlOk.data)).toContain("Confidential Title Deed Summary");

    // M3 IDOR download -> 403
    const dlIdor = await apiReq(
      m3,
      "GET",
      `/api/vendor/collaborations/${activeCollabId}/documents/${doc1Id}`
    );
    expect(dlIdor.status).toBe(403);

    // Complete -> Close lifecycle
    const completeRes = await apiReq(
      m1,
      "PATCH",
      `/api/vendor/collaborations/${activeCollabId}`,
      { action: "COMPLETE", responseNote: "Token booking finalized." }
    );
    expect(completeRes.status).toBe(200);
    expect(completeRes.data.status).toBe("COMPLETED");

    const closeRes = await apiReq(
      m2,
      "PATCH",
      `/api/vendor/collaborations/${activeCollabId}`,
      { action: "CLOSE" }
    );
    expect(closeRes.status).toBe(200);
    expect(closeRes.data.status).toBe("CLOSED");

    // Closed collaboration blocks new activities (409)
    const closedMsg = await apiReq(
      m1,
      "POST",
      `/api/vendor/collaborations/${activeCollabId}/activities`,
      { activityType: "MESSAGE", content: "Late message" }
    );
    expect(closedMsg.status).toBe(409);
  });

  it("supports removing a connection while revoking contact access and preserving collaboration history & notifications", async () => {
    const removeRes = await apiReq(m2, "PATCH", `/api/vendor/connections/${activeConnectionId}`, {
      action: "REMOVE",
    });
    expect(removeRes.status).toBe(200);
    expect(removeRes.data.status).toBe("REMOVED");

    // M1 should no longer have active connection with M2
    const connList = await apiReq(m1, "GET", "/api/vendor/connections");
    expect(connList.status).toBe(200);
    expect(
      (connList.data.connections as Array<{ userId: string }>).some((c) => c.userId === m2.id)
    ).toBe(false);

    // M1 can no longer see M2's CONNECTIONS_ONLY contact info
    const m2ProfRevoked = await apiReq(m1, "GET", `/api/vendor/mediators/${m2.id}`);
    expect(m2ProfRevoked.status).toBe(200);
    expect(m2ProfRevoked.data.mediator.contactInfo.email).toBeNull();

    // Collaboration history remains preserved
    const histRes = await apiReq(m1, "GET", "/api/vendor/collaborations?box=history");
    expect(histRes.status).toBe(200);
    expect(
      (histRes.data.collaborations as Array<{ id: string }>).some((c) => c.id === activeCollabId)
    ).toBe(true);

    // Notifications persisted for both connection and collaboration events
    const notifRes = await query<{ type: string; cnt: number }>(
      `SELECT type, COUNT(*)::int AS cnt
       FROM notifications
       WHERE user_id = ANY($1::uuid[]) AND type IN ('connection', 'collaboration')
       GROUP BY type`,
      [[m1.id, m2.id]]
    );
    const types = notifRes.rows.map((r) => r.type);
    expect(types).toContain("connection");
    expect(types).toContain("collaboration");
  });
});

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, ChildProcess } from "node:child_process";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { query, getPool } from "@/lib/db";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const TEST_PORT = 3205;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

class CookieJar {
  private cookies = new Map<string, string>();

  capture(res: Response) {
    const getSetCookie = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const setCookies = typeof getSetCookie === "function" ? getSetCookie.call(res.headers) : [];
    for (const raw of setCookies) {
      const firstPart = raw.split(";")[0];
      const eq = firstPart.indexOf("=");
      if (eq === -1) continue;
      const name = firstPart.slice(0, eq).trim();
      const val = firstPart.slice(eq + 1).trim();
      if (!val) this.cookies.delete(name);
      else this.cookies.set(name, val);
    }
  }

  header(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  get(name: string): string | undefined {
    return this.cookies.get(name);
  }
}

async function req(
  pathname: string,
  opts: {
    method?: string;
    body?: unknown;
    formData?: FormData;
    jar?: CookieJar;
    headers?: Record<string, string>;
  } = {}
) {
  const method = opts.method || "GET";
  const headers: Record<string, string> = { Origin: BASE_URL, ...(opts.headers || {}) };

  if (opts.jar) {
    const cookieStr = opts.jar.header();
    if (cookieStr) headers["Cookie"] = cookieStr;
    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      const csrf = opts.jar.get("anuradha_csrf");
      if (csrf) headers["X-CSRF-Token"] = csrf;
    }
  }

  let body: BodyInit | undefined;
  if (opts.formData) {
    body = opts.formData;
  } else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  const res = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers,
    body,
    redirect: "manual",
  });

  if (opts.jar) opts.jar.capture(res);

  let json: Record<string, unknown> = {};
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    json = (await res.json()) as Record<string, unknown>;
  }

  return { res, status: res.status, json };
}

function makeMinimalMp4Buffer(size = 2048): Buffer {
  const buf = Buffer.alloc(size, 0);
  // [4-byte box size = 24]['ftyp']['isom'][minor=0]['isom']['mp41']
  buf.writeUInt32BE(24, 0);
  buf.write("ftyp", 4, "ascii");
  buf.write("isom", 8, "ascii");
  buf.writeUInt32BE(512, 12);
  buf.write("isom", 16, "ascii");
  buf.write("mp41", 20, "ascii");
  // Fill remaining bytes with deterministic pattern for range verification
  for (let i = 24; i < size; i++) {
    buf[i] = i % 251;
  }
  return buf;
}

function makeMinimalWebmBuffer(size = 1024): Buffer {
  const buf = Buffer.alloc(size, 0);
  // EBML header + "webm" doctype
  buf[0] = 0x1a;
  buf[1] = 0x45;
  buf[2] = 0xdf;
  buf[3] = 0xa3;
  buf.write("webm", 24, "ascii");
  return buf;
}

let serverProc: ChildProcess | null = null;
const ts = Date.now();
const buyerEmail = `vid-buyer-${ts}@test.anuradha.local`;
const vendorAEmail = `vid-vendora-${ts}@test.anuradha.local`;
const vendorBEmail = `vid-vendorb-${ts}@test.anuradha.local`;
const adminEmail = `vid-admin-${ts}@test.anuradha.local`;
const pass = "Anuradha!Video2026";

describe("Single Property Video Feature — E2E Upload, Streaming, RBAC & Cleanup", () => {
  const jarAdmin = new CookieJar();
  const jarBuyer = new CookieJar();
  const jarVendorA = new CookieJar();
  const jarVendorB = new CookieJar();

  let vendorAId = "";
  let vendorBId = "";
  let propWithVideoId = "";
  let propNoVideoId = "";
  let videoDocId1 = "";
  let videoDocId2 = "";
  let videoMediaId = "";
  const createdDocIds: string[] = [];

  beforeAll(async () => {
    await query(`DELETE FROM rate_limit_buckets`);

    const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
    serverProc = spawn(process.execPath, [nextBin, "start", "-p", String(TEST_PORT), "-H", "127.0.0.1"], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: "production", COOKIE_SECURE: "false", ALLOWED_ORIGINS: BASE_URL },
      stdio: ["ignore", "pipe", "pipe"],
    });

    const deadline = Date.now() + 50000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${BASE_URL}/api/health`);
        if (res.ok) return;
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error("Next.js server did not start in time.");
  }, 60000);

  afterAll(async () => {
    if (serverProc) serverProc.kill("SIGTERM");
    // Clean up any test uploaded files
    if (createdDocIds.length > 0) {
      const res = await query<{ stored_filename: string }>(
        `SELECT stored_filename FROM documents WHERE id = ANY($1::uuid[])`,
        [createdDocIds]
      );
      const storageDir = path.resolve(process.cwd(), process.env.UPLOAD_STORAGE_DIR || "./storage/uploads");
      for (const r of res.rows) {
        const fp = path.resolve(storageDir, path.basename(r.stored_filename));
        if (fp.startsWith(storageDir + path.sep)) {
          fs.unlinkSync(fp);
        }
      }
    }
    const emails = [buyerEmail, vendorAEmail, vendorBEmail, adminEmail];
    await query(`DELETE FROM users WHERE LOWER(email) = ANY($1::text[])`, [emails]);
    await query(`DELETE FROM rate_limit_buckets`);
    await getPool().end();
  });

  it("provisions Buyer, Vendor A, Vendor B, and Admin, and approves Vendors", async () => {
    // Register Buyer
    const rBuyer = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Video Buyer",
        email: buyerEmail,
        phone: "+91 9811111112",
        mfaEnabled: false,
        agreeTerms: true,
        password: pass,
        confirmPassword: pass,
      },
    });
    expect(rBuyer.status).toBe(201);

    // Register Vendor A & Vendor B
    for (const [email, gst, setter] of [
      [vendorAEmail, `29VIDAA${String(ts).slice(-4)}A1Z5`, (id: string) => (vendorAId = id)],
      [vendorBEmail, `29VIDBB${String(ts).slice(-4)}B1Z5`, (id: string) => (vendorBId = id)],
    ] as const) {
      const rV = await req("/api/auth/register", {
        method: "POST",
        body: {
          accountType: "vendor",
          companyName: `Video Estates ${gst}`,
          authorizedSignatory: "Vendor Signatory",
          phone: "+91 9822222223",
          email,
          gstin: gst,
          mfaEnabled: false,
          agreeCode: true,
          password: pass,
          confirmPassword: pass,
        },
      });
      expect(rV.status).toBe(201);
      setter((rV.json.user as { id: string }).id);
    }

    // Provision Admin directly in DB
    const { hashPassword } = await import("@/lib/security");
    const adminHash = await hashPassword(pass);
    const roleRes = await query<{ id: number }>(`SELECT id FROM roles WHERE name = 'admin' LIMIT 1`);
    await query(
      `INSERT INTO users (email, password_hash, account_type, role_id, full_name, email_verified, is_active, mfa_enabled, mfa_method)
       VALUES ($1, $2, 'staff', $3, 'Video Admin', TRUE, TRUE, FALSE, 'none')`,
      [adminEmail, adminHash, roleRes.rows[0].id]
    );
    await query(`UPDATE users SET email_verified = TRUE WHERE LOWER(email) = ANY($1::text[])`, [
      [buyerEmail, vendorAEmail, vendorBEmail],
    ]);

    // Login Admin and approve Vendor A & B
    const lAdmin = await req("/api/auth/login", {
      method: "POST",
      jar: jarAdmin,
      body: { email: adminEmail, password: pass },
    });
    expect(lAdmin.status).toBe(200);

    for (const vid of [vendorAId, vendorBId]) {
      const appRes = await req(`/api/admin/vendors/${vid}`, {
        method: "PATCH",
        jar: jarAdmin,
        body: { action: "APPROVE", reason: "Verified for video test" },
      });
      expect(appRes.status).toBe(200);
    }

    // Login Buyer, Vendor A, Vendor B
    expect((await req("/api/auth/login", { method: "POST", jar: jarBuyer, body: { email: buyerEmail, password: pass } })).status).toBe(200);
    expect((await req("/api/auth/login", { method: "POST", jar: jarVendorA, body: { email: vendorAEmail, password: pass } })).status).toBe(200);
    expect((await req("/api/auth/login", { method: "POST", jar: jarVendorB, body: { email: vendorBEmail, password: pass } })).status).toBe(200);
  });

  it("enforces negative upload validations (non-vendor blocked, invalid signature, empty file)", async () => {
    const mp4 = makeMinimalMp4Buffer(2048);

    // 1. Customer cannot upload property video (403)
    const fdBuyer = new FormData();
    fdBuyer.append("category", "property_media");
    fdBuyer.append("mediaKind", "VIDEO");
    fdBuyer.append("file", new Blob([new Uint8Array(mp4)], { type: "video/mp4" }), "tour.mp4");
    const rBuyerUpload = await req("/api/documents", { method: "POST", jar: jarBuyer, formData: fdBuyer });
    expect(rBuyerUpload.status).toBe(403);

    // 2. Renamed executable / fake MP4 rejected (422)
    const fakeExe = Buffer.from("MZ\x90\x00This is an executable pretending to be mp4");
    const fdFake = new FormData();
    fdFake.append("category", "property_media");
    fdFake.append("mediaKind", "VIDEO");
    fdFake.append("file", new Blob([fakeExe], { type: "video/mp4" }), "malware.mp4");
    const rFake = await req("/api/documents", { method: "POST", jar: jarVendorA, formData: fdFake });
    expect(rFake.status).toBe(422);

    // 3. Empty file rejected (413)
    const fdEmpty = new FormData();
    fdEmpty.append("category", "property_media");
    fdEmpty.append("mediaKind", "VIDEO");
    fdEmpty.append("file", new Blob([], { type: "video/mp4" }), "empty.mp4");
    const rEmpty = await req("/api/documents", { method: "POST", jar: jarVendorA, formData: fdEmpty });
    expect(rEmpty.status).toBe(413);
  });

  it("allows Approved Vendor to upload MP4 & WebM, enforces 1-video-per-property, and supports property without video", async () => {
    const mp4 = makeMinimalMp4Buffer(4096);
    const fd1 = new FormData();
    fd1.append("category", "property_media");
    fd1.append("mediaKind", "VIDEO");
    fd1.append("file", new Blob([new Uint8Array(mp4)], { type: "video/mp4" }), "walkthrough.mp4");
    const up1 = await req("/api/documents", { method: "POST", jar: jarVendorA, formData: fd1 });
    expect(up1.status).toBe(201);
    videoDocId1 = (up1.json.document as { id: string }).id;
    createdDocIds.push(videoDocId1);

    const webm = makeMinimalWebmBuffer(1024);
    const fd2 = new FormData();
    fd2.append("category", "property_media");
    fd2.append("mediaKind", "VIDEO");
    fd2.append("file", new Blob([new Uint8Array(webm)], { type: "video/webm" }), "replacement.webm");
    const up2 = await req("/api/documents", { method: "POST", jar: jarVendorA, formData: fd2 });
    expect(up2.status).toBe(201);
    videoDocId2 = (up2.json.document as { id: string }).id;
    createdDocIds.push(videoDocId2);

    const baseProp = {
      title: "Anuradha Sky Villa Video Test",
      category: "Villas",
      listingPurpose: "SALE",
      propertyType: "Luxury Villa",
      country: "India",
      state: "Telangana",
      city: "Hyderabad",
      locality: "Jubilee Hills",
      fullAddress: "Plot 42, Road No 12, Jubilee Hills, Hyderabad",
      totalArea: 3200,
      areaUnit: "Sq.Ft",
      totalPrice: 45000000,
      description: "A spacious luxury villa with full walkthrough videography.",
      submitForApproval: true,
    };

    // Attempt to attach TWO videos -> must fail with 422
    const twoVideosRes = await req("/api/vendor/properties", {
      method: "POST",
      jar: jarVendorA,
      body: {
        ...baseProp,
        media: [
          { mediaType: "VIDEO", documentId: videoDocId1, caption: "V1" },
          { mediaType: "VIDEO", documentId: videoDocId2, caption: "V2" },
        ],
      },
    });
    expect(twoVideosRes.status).toBe(422);

    // Attach ONE video -> succeeds (201)
    const oneVideoRes = await req("/api/vendor/properties", {
      method: "POST",
      jar: jarVendorA,
      body: {
        ...baseProp,
        media: [{ mediaType: "VIDEO", documentId: videoDocId1, caption: "Main Walkthrough" }],
      },
    });
    expect(oneVideoRes.status).toBe(201);
    propWithVideoId = (oneVideoRes.json.property as { id: string }).id;

    // Create property WITHOUT video -> succeeds (201)
    const noVideoRes = await req("/api/vendor/properties", {
      method: "POST",
      jar: jarVendorA,
      body: { ...baseProp, title: "Anuradha Villa Without Video" },
    });
    expect(noVideoRes.status).toBe(201);
    propNoVideoId = (noVideoRes.json.property as { id: string }).id;
  });

  it("protects pending property video from Buyer & Vendor B, while allowing Owner Vendor A & Admin", async () => {
    const adminDetail = await req(`/api/admin/properties/${propWithVideoId}`, { jar: jarAdmin });
    expect(adminDetail.status).toBe(200);
    const mediaList = adminDetail.json.media as { id: string; media_type: string; url: string }[];
    const vidItem = mediaList.find((m) => m.media_type === "VIDEO");
    expect(vidItem).toBeDefined();
    videoMediaId = vidItem!.id;

    // Pending property video: Buyer & Vendor B must get 403
    expect((await req(`/api/property-media/${videoMediaId}`, { jar: jarBuyer })).status).toBe(403);
    expect((await req(`/api/property-media/${videoMediaId}`, { jar: jarVendorB })).status).toBe(403);

    // Pending property video: Owner Vendor A & Admin get 200
    expect((await req(`/api/property-media/${videoMediaId}`, { jar: jarVendorA })).status).toBe(200);
    expect((await req(`/api/property-media/${videoMediaId}`, { jar: jarAdmin })).status).toBe(200);
  });

  it("publishes property via Admin and verifies HTTP 206 Range streaming, 416 handling, and cross-role viewing", async () => {
    const pubRes = await req(`/api/admin/properties/${propWithVideoId}`, {
      method: "PATCH",
      jar: jarAdmin,
      body: { action: "APPROVE_AND_PUBLISH" },
    });
    expect(pubRes.status).toBe(200);

    // Buyer, Vendor B, and Admin can all see the same video in property details
    for (const jar of [jarBuyer, jarVendorB, jarAdmin]) {
      const propRes = await req(`/api/properties/${propWithVideoId}`, { jar });
      expect(propRes.status).toBe(200);
      const prop = propRes.json.property as { media: { id: string; media_type: string }[] };
      expect(prop.media.filter((m) => m.media_type === "VIDEO").length).toBe(1);
    }

    // Range request: bytes=0-511 -> 206 Partial Content
    const rangeRes = await req(`/api/property-media/${videoMediaId}`, {
      jar: jarBuyer,
      headers: { Range: "bytes=0-511" },
    });
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.res.headers.get("accept-ranges")).toBe("bytes");
    expect(rangeRes.res.headers.get("content-range")).toBe("bytes 0-511/4096");
    const cl = rangeRes.res.headers.get("content-length");
    if (cl !== null) {
      expect(cl).toBe("512");
    }
    const chunk = Buffer.from(await rangeRes.res.arrayBuffer());
    expect(chunk.length).toBe(512);
    expect(chunk.equals(makeMinimalMp4Buffer(4096).subarray(0, 512))).toBe(true);

    // Unsatisfiable Range -> 416
    const badRangeRes = await req(`/api/property-media/${videoMediaId}`, {
      jar: jarBuyer,
      headers: { Range: "bytes=99999-100000" },
    });
    expect(badRangeRes.status).toBe(416);

    // HEAD request -> 200 with Accept-Ranges & Content-Length
    const headRes = await req(`/api/property-media/${videoMediaId}`, {
      method: "HEAD",
      jar: jarBuyer,
    });
    expect(headRes.status).toBe(200);
    expect(headRes.res.headers.get("accept-ranges")).toBe("bytes");
    const headCl = headRes.res.headers.get("content-length");
    if (headCl !== null) {
      expect(headCl).toBe("4096");
    }

    // Open-ended Range: bytes=1024- -> 206 Partial Content
    const openRangeRes = await req(`/api/property-media/${videoMediaId}`, {
      jar: jarBuyer,
      headers: { Range: "bytes=1024-" },
    });
    expect(openRangeRes.status).toBe(206);
    expect(openRangeRes.res.headers.get("content-range")).toBe("bytes 1024-4095/4096");
    const openChunk = Buffer.from(await openRangeRes.res.arrayBuffer());
    expect(openChunk.equals(makeMinimalMp4Buffer(4096).subarray(1024))).toBe(true);

    // Suffix Range: bytes=-512 -> 206 Partial Content
    const suffixRangeRes = await req(`/api/property-media/${videoMediaId}`, {
      jar: jarBuyer,
      headers: { Range: "bytes=-512" },
    });
    expect(suffixRangeRes.status).toBe(206);
    expect(suffixRangeRes.res.headers.get("content-range")).toBe("bytes 3584-4095/4096");
    const suffixChunk = Buffer.from(await suffixRangeRes.res.arrayBuffer());
    expect(suffixChunk.equals(makeMinimalMp4Buffer(4096).subarray(3584))).toBe(true);

    // Malformed Range -> 416
    const malformedRangeRes = await req(`/api/property-media/${videoMediaId}`, {
      jar: jarBuyer,
      headers: { Range: "bytes=abc-def" },
    });
    expect(malformedRangeRes.status).toBe(416);

    // Direct PostgreSQL duplicate VIDEO insert must be rejected by idx_property_media_single_video (23505)
    let dbDupCode = "";
    try {
      await query(
        `INSERT INTO property_media (property_id, media_type, url, caption) VALUES ($1, 'VIDEO', 'https://example.com/dup.mp4', 'Dup')`,
        [propWithVideoId]
      );
    } catch (err) {
      dbDupCode = (err as { code?: string }).code || "";
    }
    expect(dbDupCode).toBe("23505");

    // Non-owner Vendor B cannot modify Vendor A's property video (403)
    const idorPatch = await req(`/api/vendor/properties/${propWithVideoId}`, {
      method: "PATCH",
      jar: jarVendorB,
      body: {
        title: "Hijacked",
        category: "Villas",
        listingPurpose: "SALE",
        propertyType: "Luxury Villa",
        country: "India",
        state: "Telangana",
        city: "Hyderabad",
        locality: "Jubilee Hills",
        fullAddress: "Plot 42, Road No 12, Jubilee Hills, Hyderabad",
        totalArea: 3200,
        areaUnit: "Sq.Ft",
        totalPrice: 45000000,
        description: "Attempting IDOR video replacement.",
        media: [],
      },
    });
    expect(idorPatch.status).toBe(403);

    // Property without video works normally
    const noVidDetail = await req(`/api/properties/${propNoVideoId}`, { jar: jarVendorA });
    expect(noVidDetail.status).toBe(200);
  });

  it("safely replaces property video and cleans up the old unreferenced document", async () => {
    const patchRes = await req(`/api/vendor/properties/${propWithVideoId}`, {
      method: "PATCH",
      jar: jarVendorA,
      body: {
        title: "Anuradha Sky Villa Video Replaced",
        category: "Villas",
        listingPurpose: "SALE",
        propertyType: "Luxury Villa",
        country: "India",
        state: "Telangana",
        city: "Hyderabad",
        locality: "Jubilee Hills",
        fullAddress: "Plot 42, Road No 12, Jubilee Hills, Hyderabad",
        totalArea: 3200,
        areaUnit: "Sq.Ft",
        totalPrice: 45000000,
        description: "Updated property with replacement WebM video.",
        media: [{ mediaType: "VIDEO", documentId: videoDocId2, caption: "Updated Walkthrough" }],
      },
    });
    expect(patchRes.status).toBe(200);

    // Old document row should have been cleaned up
    const oldDocCheck = await query(`SELECT 1 FROM documents WHERE id = $1`, [videoDocId1]);
    expect(oldDocCheck.rowCount).toBe(0);

    // New video is linked
    const newMediaCheck = await query<{ document_id: string }>(
      `SELECT document_id FROM property_media WHERE property_id = $1 AND media_type = 'VIDEO'`,
      [propWithVideoId]
    );
    expect(newMediaCheck.rowCount).toBe(1);
    expect(newMediaCheck.rows[0].document_id).toBe(videoDocId2);
  });
});

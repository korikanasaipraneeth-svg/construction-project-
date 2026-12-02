import fs from "node:fs";
import path from "node:path";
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

const TEST_PORT = 3201;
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
    jar?: CookieJar;
    csrf?: boolean;
  } = {}
) {
  const method = opts.method || "GET";
  const headers: Record<string, string> = { Origin: BASE_URL };

  if (opts.jar) {
    const cookieStr = opts.jar.header();
    if (cookieStr) headers["Cookie"] = cookieStr;
    if (opts.csrf !== false && !["GET", "HEAD", "OPTIONS"].includes(method)) {
      const csrf = opts.jar.get("anuradha_csrf");
      if (csrf) headers["X-CSRF-Token"] = csrf;
    }
  }

  let body: BodyInit | undefined;
  if (opts.body !== undefined) {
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

let serverProc: ChildProcess | null = null;
const ts = Date.now();
const buyerEmail = `buyer-${ts}@test.anuradha.local`;
const vendorAEmail = `vendora-${ts}@test.anuradha.local`;
const vendorBEmail = `vendorb-${ts}@test.anuradha.local`;
const vendorRejectEmail = `vendorrej-${ts}@test.anuradha.local`;
const adminEmail = `adminmkt-${ts}@test.anuradha.local`;
const pass = "Anuradha!Mkt2026";

describe("Marketplace RBAC, Vendor Approval, Property Approval & End-to-End Workflows", () => {
  beforeAll(async () => {
    await query(`DELETE FROM rate_limit_buckets`);

    const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
    serverProc = spawn(process.execPath, [nextBin, "start", "-p", String(TEST_PORT), "-H", "127.0.0.1"], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: "production", COOKIE_SECURE: "false", ALLOWED_ORIGINS: BASE_URL },
      stdio: ["ignore", "pipe", "pipe"],
    });

    const deadline = Date.now() + 45000;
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
    const emails = [buyerEmail, vendorAEmail, vendorBEmail, vendorRejectEmail, adminEmail];
    await query(`DELETE FROM users WHERE LOWER(email) = ANY($1::text[])`, [emails]);
    await query(`DELETE FROM rate_limit_buckets`);
    await getPool().end();
  });

  const jarAdmin = new CookieJar();
  const jarBuyer = new CookieJar();
  const jarVendorA = new CookieJar();
  const jarVendorB = new CookieJar();
  const jarVendorRej = new CookieJar();

  let vendorAId = "";
  let vendorBId = "";
  let vendorRejId = "";
  let propertyAId = "";
  let propertyBId = "";

  it("provisions test actors and verifies TEST 1: unapproved vendor is blocked from Vendor Dashboard & APIs", async () => {
    // 1. Cannot self-register as admin
    const badAdminReg = await req("/api/auth/register", {
      method: "POST",
      body: { accountType: "admin", email: "fakeadmin@test.local" },
    });
    expect(badAdminReg.status).toBe(400);

    // 2. Register Buyer
    const rBuyer = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Buyer Test",
        email: buyerEmail,
        phone: "+91 9811111111",
        mfaEnabled: false,
        agreeTerms: true,
        password: pass,
        confirmPassword: pass,
      },
    });
    expect(rBuyer.status).toBe(201);

    // 3. Register Vendor A, Vendor B, and Vendor Reject
    const gstA = `29AAAAA${String(ts).slice(-4)}A1Z5`;
    const gstB = `29BBBBB${String(ts).slice(-4)}B1Z5`;
    const gstR = `29CCCCC${String(ts).slice(-4)}C1Z5`;

    const rVA = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "vendor",
        companyName: "Alpha Estates Pvt Ltd",
        authorizedSignatory: "Vendor Alpha",
        phone: "+91 9822222222",
        email: vendorAEmail,
        gstin: gstA,
        mfaEnabled: false,
        agreeCode: true,
        password: pass,
        confirmPassword: pass,
      },
    });
    expect(rVA.status).toBe(201);
    expect(rVA.json.approvalStatus).toBe("PENDING");
    vendorAId = (rVA.json.user as { id: string }).id;

    const rVB = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "vendor",
        companyName: "Beta Realty Corp",
        authorizedSignatory: "Vendor Beta",
        phone: "+91 9833333333",
        email: vendorBEmail,
        gstin: gstB,
        mfaEnabled: false,
        agreeCode: true,
        password: pass,
        confirmPassword: pass,
      },
    });
    expect(rVB.status).toBe(201);
    vendorBId = (rVB.json.user as { id: string }).id;

    const rVR = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "vendor",
        companyName: "Reject Realty",
        authorizedSignatory: "Vendor Reject",
        phone: "+91 9844444444",
        email: vendorRejectEmail,
        gstin: gstR,
        mfaEnabled: false,
        agreeCode: true,
        password: pass,
        confirmPassword: pass,
      },
    });
    expect(rVR.status).toBe(201);
    vendorRejId = (rVR.json.user as { id: string }).id;

    // 4. Provision Admin directly in DB (privileged provisioning)
    await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Platform Admin",
        email: adminEmail,
        phone: "+91 9855555555",
        mfaEnabled: false,
        agreeTerms: true,
        password: pass,
        confirmPassword: pass,
      },
    });
    await query(
      `UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'admin'), account_type = 'staff', email_verified = TRUE WHERE LOWER(email) = $1`,
      [adminEmail]
    );

    // Sign in Buyer, Admin, Vendor A (still PENDING), Vendor Reject (still PENDING)
    expect((await req("/api/auth/login", { method: "POST", body: { email: buyerEmail, password: pass }, jar: jarBuyer })).status).toBe(200);
    expect((await req("/api/auth/login", { method: "POST", body: { email: adminEmail, password: pass }, jar: jarAdmin })).status).toBe(200);

    const loginVA = await req("/api/auth/login", { method: "POST", body: { email: vendorAEmail, password: pass }, jar: jarVendorA });
    expect(loginVA.status).toBe(200);
    expect(loginVA.json.redirectPath).toBe("/vendor/pending");

    // TEST 1: Pending Vendor A is blocked from ALL protected vendor APIs & SSR dashboard
    expect((await req("/api/vendor/dashboard", { jar: jarVendorA })).status).toBe(403);
    expect((await req("/api/vendor/properties", { jar: jarVendorA })).status).toBe(403);
    const ssrBlocked = await req("/dashboard/vendor", { jar: jarVendorA });
    expect(ssrBlocked.status).toBe(307);
    expect(ssrBlocked.res.headers.get("location")).toContain("/vendor/pending");
  });

  it("verifies TEST 2 & TEST 3: Admin approves Vendor A/B and rejects Vendor Reject", async () => {
    // Admin approves Vendor A & Vendor B
    const appA = await req(`/api/admin/vendors/${vendorAId}`, {
      method: "PATCH",
      body: { action: "APPROVE" },
      jar: jarAdmin,
    });
    expect(appA.status).toBe(200);
    expect(appA.json.approvalStatus).toBe("APPROVED");

    const appB = await req(`/api/admin/vendors/${vendorBId}`, {
      method: "PATCH",
      body: { action: "APPROVE" },
      jar: jarAdmin,
    });
    expect(appB.status).toBe(200);

    // TEST 2: Approved Vendor A now accesses vendor dashboard & APIs
    expect((await req("/api/vendor/dashboard", { jar: jarVendorA })).status).toBe(200);
    expect((await req("/dashboard/vendor", { jar: jarVendorA })).status).toBe(200);

    // TEST 3: Admin rejects Vendor Reject -> remains blocked
    const rej = await req(`/api/admin/vendors/${vendorRejId}`, {
      method: "PATCH",
      body: { action: "REJECT", reason: "Invalid GST documents" },
      jar: jarAdmin,
    });
    expect(rej.status).toBe(200);
    expect(rej.json.approvalStatus).toBe("REJECTED");

    await req("/api/auth/login", { method: "POST", body: { email: vendorRejectEmail, password: pass }, jar: jarVendorRej });
    expect((await req("/api/vendor/dashboard", { jar: jarVendorRej })).status).toBe(403);
  });

  it("verifies TEST 5, TEST 6, TEST 7, TEST 8, TEST 9: Property approval, IDOR isolation, RBAC & real DB workflows", async () => {
    // Login Vendor B
    await req("/api/auth/login", { method: "POST", body: { email: vendorBEmail, password: pass }, jar: jarVendorB });

    // TEST 5: Approved Vendor A submits Property A -> remains PENDING_APPROVAL (invisible to buyers)
    const createA = await req("/api/vendor/properties", {
      method: "POST",
      body: {
        title: "Alpha Emerald Villa",
        category: "Villas",
        listingPurpose: "SALE",
        propertyType: "Independent Villa",
        country: "India",
        state: "Telangana",
        city: "Hyderabad",
        locality: "Jubilee Hills",
        fullAddress: "Plot 12, Road 45, Jubilee Hills, Hyderabad",
        totalArea: 4200,
        areaUnit: "Sq.Ft",
        totalPrice: 45000000,
        description: "Architectural luxury villa with courtyard and solar power integration.",
        amenities: ["24/7 Water Supply", "3-Phase Electricity"],
        submitForApproval: true,
      },
      jar: jarVendorA,
    });
    expect(createA.status).toBe(201);
    propertyAId = (createA.json.property as { id: string; status: string }).id;
    expect((createA.json.property as { status: string }).status).toBe("PENDING_APPROVAL");

    // Buyer cannot see unapproved property A
    const exploreBefore = await req("/api/properties?q=Alpha Emerald Villa", { jar: jarBuyer });
    expect(exploreBefore.status).toBe(200);
    expect((exploreBefore.json.properties as unknown[]).length).toBe(0);
    expect((await req(`/api/properties/${propertyAId}`, { jar: jarBuyer })).status).toBe(404);

    // Vendor B creates Property B
    const createB = await req("/api/vendor/properties", {
      method: "POST",
      body: {
        title: "Beta Horizon Plot",
        category: "Open Plots",
        listingPurpose: "SALE",
        propertyType: "HMDA Open Plot",
        country: "India",
        state: "Telangana",
        city: "Hyderabad",
        locality: "Kokapet",
        fullAddress: "Survey 88, Kokapet, Hyderabad",
        totalArea: 300,
        areaUnit: "Sq.Yds",
        totalPrice: 18000000,
        description: "Corner HMDA approved open plot in prime Kokapet corridor.",
        submitForApproval: true,
      },
      jar: jarVendorB,
    });
    expect(createB.status).toBe(201);
    propertyBId = (createB.json.property as { id: string }).id;

    // TEST 6: Admin approves Property A -> visible to Buyer!
    const pubA = await req(`/api/admin/properties/${propertyAId}`, {
      method: "PATCH",
      body: { action: "APPROVE_AND_PUBLISH" },
      jar: jarAdmin,
    });
    expect(pubA.status).toBe(200);
    expect(pubA.json.status).toBe("PUBLISHED");

    const exploreAfter = await req("/api/properties?q=Alpha Emerald Villa", { jar: jarBuyer });
    expect((exploreAfter.json.properties as unknown[]).length).toBe(1);
    expect((await req(`/api/properties/${propertyAId}`, { jar: jarBuyer })).status).toBe(200);

    // Buyer interacts: Wishlist, Enquiry, Appointment (with double-booking prevention), Booking request
    expect((await req("/api/user/wishlist", { method: "POST", body: { propertyId: propertyAId }, jar: jarBuyer })).status).toBe(201);

    const enqRes = await req("/api/user/enquiries", {
      method: "POST",
      body: { propertyId: propertyAId, subject: "Legal documents inquiry", message: "Please share RERA & link documents." },
      jar: jarBuyer,
    });
    expect(enqRes.status).toBe(201);

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const apt1 = await req("/api/user/appointments", {
      method: "POST",
      body: { propertyId: propertyAId, scheduledDate: tomorrow, timeSlot: "09:30 AM - 10:30 AM", visitMessage: "Morning visit" },
      jar: jarBuyer,
    });
    expect(apt1.status).toBe(201);

    // Double-booking prevention -> 409
    const aptDup = await req("/api/user/appointments", {
      method: "POST",
      body: { propertyId: propertyAId, scheduledDate: tomorrow, timeSlot: "09:30 AM - 10:30 AM" },
      jar: jarBuyer,
    });
    expect(aptDup.status).toBe(409);

    // Booking request -> property stays PUBLISHED (not legally sold!)
    const bkgRes = await req("/api/user/bookings", {
      method: "POST",
      body: { propertyId: propertyAId, tokenAmount: 500000, buyerNotes: "Ready for token" },
      jar: jarBuyer,
    });
    expect(bkgRes.status).toBe(201);
    const propCheck = await req(`/api/properties/${propertyAId}`, { jar: jarBuyer });
    expect((propCheck.json.property as { status: string }).status).toBe("PUBLISHED");

    // TEST 7: Vendor B cannot access Vendor A's property, leads, appointments, or bookings
    expect((await req(`/api/vendor/properties/${propertyAId}`, { jar: jarVendorB })).status).toBe(403);
    const leadsB = await req("/api/vendor/leads", { jar: jarVendorB });
    expect((leadsB.json.leads as unknown[]).length).toBe(0);
    const aptsB = await req("/api/vendor/appointments", { jar: jarVendorB });
    expect((aptsB.json.appointments as unknown[]).length).toBe(0);
    const bkgsB = await req("/api/vendor/bookings", { jar: jarVendorB });
    expect((bkgsB.json.bookings as unknown[]).length).toBe(0);

    // TEST 8: Buyer cannot access vendor or admin protected routes
    expect((await req("/api/vendor/dashboard", { jar: jarBuyer })).status).toBe(403);
    expect((await req("/api/admin/dashboard", { jar: jarBuyer })).status).toBe(403);
    expect((await req("/api/admin/vendors", { jar: jarBuyer })).status).toBe(403);
    expect((await req("/dashboard/vendor", { jar: jarBuyer })).status).toBe(307);
    expect((await req("/dashboard/admin", { jar: jarBuyer })).status).toBe(307);

    // TEST 9: Real DB dashboard statistics
    const userDash = await req("/api/user/dashboard", { jar: jarBuyer });
    expect(userDash.status).toBe(200);
    expect((userDash.json.kpis as { wishlistCount: number }).wishlistCount).toBe(1);
    expect((userDash.json.kpis as { activeEnquiries: number }).activeEnquiries).toBe(1);
    expect((userDash.json.kpis as { upcomingAppointments: number }).upcomingAppointments).toBe(1);
    expect((userDash.json.kpis as { activeBookings: number }).activeBookings).toBe(1);

    const vendDash = await req("/api/vendor/dashboard", { jar: jarVendorA });
    expect(vendDash.status).toBe(200);
    expect((vendDash.json.kpis as { activeListings: number }).activeListings).toBe(1);
    expect((vendDash.json.kpis as { totalEnquiries: number }).totalEnquiries).toBe(1);

    const adminDash = await req("/api/admin/dashboard", { jar: jarAdmin });
    expect(adminDash.status).toBe(200);
    expect((adminDash.json.kpis as { totalProperties: number }).totalProperties).toBeGreaterThanOrEqual(2);

    // Security check: Vendor A PATCH ignores unsafe javascript: media URL & foreign documentId IDOR
    const patchSec = await req(`/api/vendor/properties/${propertyAId}`, {
      method: "PATCH",
      body: {
        title: "Alpha Emerald Villa",
        category: "Villas",
        listingPurpose: "SALE",
        propertyType: "Independent Villa",
        country: "India",
        state: "Telangana",
        city: "Hyderabad",
        locality: "Jubilee Hills",
        fullAddress: "Plot 12, Road 45, Jubilee Hills, Hyderabad",
        totalArea: 4200,
        areaUnit: "Sq.Ft",
        totalPrice: 45000000,
        description: "Architectural luxury villa with courtyard and solar power integration.",
        media: [
          { mediaType: "IMAGE", url: "javascript:alert(1)" },
          { mediaType: "IMAGE", documentId: "00000000-0000-0000-0000-000000000000" },
        ],
      },
      jar: jarVendorA,
    });
    expect(patchSec.status).toBe(200);
    const propMediaCheck = await req(`/api/vendor/properties/${propertyAId}`, { jar: jarVendorA });
    expect(propMediaCheck.status).toBe(200);
    expect((propMediaCheck.json.media as unknown[]).length).toBe(0);
  });

  it("verifies TEST 4: Admin suspends approved vendor -> protected access is immediately blocked", async () => {
    const susp = await req(`/api/admin/vendors/${vendorAId}`, {
      method: "PATCH",
      body: { action: "SUSPEND", reason: "Compliance audit suspension" },
      jar: jarAdmin,
    });
    expect(susp.status).toBe(200);
    expect(susp.json.approvalStatus).toBe("SUSPENDED");

    // Existing session for Vendor A is immediately revoked -> 401
    expect((await req("/api/vendor/dashboard", { jar: jarVendorA })).status).toBe(401);
    // Re-login blocked -> 403
    const relogin = await req("/api/auth/login", {
      method: "POST",
      body: { email: vendorAEmail, password: pass },
    });
    expect(relogin.status).toBe(403);
  });
});

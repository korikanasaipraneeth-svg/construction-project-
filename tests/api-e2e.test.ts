import fs from "node:fs";
import path from "node:path";
import { spawn, ChildProcess } from "node:child_process";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { query, getPool } from "@/lib/db";
import { hashOtpCode } from "@/lib/security";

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

const TEST_PORT = 3199;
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
      if (!val) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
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
    headers?: Record<string, string>;
    formData?: FormData;
  } = {}
) {
  const method = opts.method || "GET";
  const headers: Record<string, string> = {
    Origin: BASE_URL,
    ...(opts.headers || {}),
  };

  if (opts.jar) {
    const cookieStr = opts.jar.header();
    if (cookieStr) headers["Cookie"] = cookieStr;
    if (opts.csrf !== false && !["GET", "HEAD", "OPTIONS"].includes(method)) {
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

let serverProc: ChildProcess | null = null;
const ts = Date.now();
const customerAEmail = `cust-a-${ts}@test.anuradha.local`;
const customerBEmail = `cust-b-${ts}@test.anuradha.local`;
const vendorEmail = `vendor-${ts}@test.anuradha.local`;
const adminEmail = `admin-${ts}@test.anuradha.local`;
const strongPass = "Anuradha!Str0ng2026";
const rotatedPass = "Anuradha!R0tated2026";
const testGstin = `29ABCDE${String(ts).slice(-4)}F1Z5`;

describe("End-to-End API, Auth, RBAC, Persistence & Security Verification", () => {
  beforeAll(async () => {
    // Clear rate limit buckets for clean test isolation
    await query(`DELETE FROM rate_limit_buckets`);

    const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
    serverProc = spawn(process.execPath, [nextBin, "start", "-p", String(TEST_PORT), "-H", "127.0.0.1"], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: "production", COOKIE_SECURE: "false", ALLOWED_ORIGINS: BASE_URL },
      stdio: ["ignore", "pipe", "pipe"],
    });

    // Wait for /api/health to respond
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${BASE_URL}/api/health`);
        if (res.ok) return;
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error("Next.js test server did not become healthy in time.");
  });

  afterAll(async () => {
    if (serverProc) {
      serverProc.kill("SIGTERM");
    }
    const testEmails = [customerAEmail, customerBEmail, vendorEmail, adminEmail];
    await query(`DELETE FROM consultations WHERE LOWER(email) = ANY($1::text[])`, [testEmails]);
    await query(`DELETE FROM otp_tokens WHERE LOWER(email) = ANY($1::text[])`, [testEmails]);
    await query(`DELETE FROM users WHERE LOWER(email) = ANY($1::text[])`, [testEmails]);
    await query(`DELETE FROM rate_limit_buckets`);
    await getPool().end();
  });

  it("returns 200 on /api/health and /api/projects with security headers and SQLi protection", async () => {
    const health = await req("/api/health");
    expect(health.status).toBe(200);
    expect(health.json.database).toBe("connected");
    expect(health.res.headers.get("x-frame-options")).toBe("DENY");
    expect(health.res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(health.res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");

    const projects = await req("/api/projects?includeMasterplan=true");
    expect(projects.status).toBe(200);
    expect((projects.json.projects as unknown[]).length).toBe(16);
    expect((projects.json.masterplanBuildings as unknown[]).length).toBe(4);

    // SQL Injection probe
    const sqli = await req("/api/projects?q=' OR 1=1 --");
    expect(sqli.status).toBe(200);
    expect((sqli.json.projects as unknown[]).length).toBe(0);
  });

  it("blocks disallowed CORS origins", async () => {
    const bad = await req("/api/projects", {
      headers: { Origin: "https://evil-attacker.example" },
    });
    expect(bad.status).toBe(403);
  });

  it("validates customer & vendor registration, enforces 422/409, and verifies email OTP", async () => {
    // Weak password rejected (422)
    const weak = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Test User",
        email: customerAEmail,
        phone: "+91 9876543210",
        agreeTerms: true,
        password: "weak",
        confirmPassword: "weak",
      },
    });
    expect(weak.status).toBe(422);

    // Valid Customer A registration (201)
    const regA = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Customer Alpha",
        email: customerAEmail,
        phone: "+91 9876543210",
        govtId: `ABCDE${String(ts).slice(-4)}F`,
        residenceType: "Resident Indian (Domestic)",
        propertyInterest: "Luxury Villas & Estates",
        mfaEnabled: true,
        agreeTerms: true,
        password: strongPass,
        confirmPassword: strongPass,
      },
    });
    expect(regA.status).toBe(201);

    // Duplicate email rejected (409)
    const dup = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Customer Alpha Dup",
        email: customerAEmail,
        phone: "+91 9876543210",
        agreeTerms: true,
        password: strongPass,
        confirmPassword: strongPass,
      },
    });
    expect(dup.status).toBe(409);

    // Email verification OTP flow
    await query(
      `UPDATE otp_tokens SET code_hash = $1 WHERE LOWER(email) = $2 AND purpose = 'email_verification' AND used_at IS NULL`,
      [hashOtpCode(customerAEmail, "email_verification", "612345"), customerAEmail]
    );
    const verEmail = await req("/api/auth/verify-email", {
      method: "POST",
      body: { email: customerAEmail, otp: "612345" },
    });
    expect(verEmail.status).toBe(200);
    expect(verEmail.json.verified).toBe(true);

    // Vendor registration with valid GSTIN (201)
    const regV = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "vendor",
        companyName: "Test Steel Corp",
        authorizedSignatory: "Vendor Lead",
        phone: "+91 9876500000",
        email: vendorEmail,
        gstin: testGstin,
        vendorCategory: "Structural Steel & Cement",
        annualTurnover: "₹5 Cr - ₹25 Cr",
        mfaEnabled: false,
        agreeCode: true,
        password: strongPass,
        confirmPassword: strongPass,
      },
    });
    expect(regV.status).toBe(201);
  });

  it("enforces login MFA, brute-force account lockout, CSRF, refresh rotation & reuse revocation", async () => {
    const jarA = new CookieJar();

    // Invalid password (401)
    const badLogin = await req("/api/auth/login", {
      method: "POST",
      body: { email: customerAEmail, password: "WrongPassword!999" },
    });
    expect(badLogin.status).toBe(401);

    // Valid login triggers MFA challenge (no session yet)
    const loginMfa = await req("/api/auth/login", {
      method: "POST",
      body: { email: customerAEmail, password: strongPass },
      jar: jarA,
    });
    expect(loginMfa.status).toBe(200);
    expect(loginMfa.json.mfaRequired).toBe(true);
    expect(jarA.get("anuradha_session")).toBeUndefined();

    // Verify MFA OTP
    await query(
      `UPDATE otp_tokens SET code_hash = $1 WHERE LOWER(email) = $2 AND purpose = 'login_mfa' AND used_at IS NULL`,
      [hashOtpCode(customerAEmail, "login_mfa", "741852"), customerAEmail]
    );
    const mfaRes = await req("/api/auth/verify-mfa", {
      method: "POST",
      body: { challengeToken: loginMfa.json.challengeToken, otp: "741852" },
      jar: jarA,
    });
    expect(mfaRes.status).toBe(200);
    expect(mfaRes.json.authenticated).toBe(true);
    expect(jarA.get("anuradha_session")).toBeTruthy();
    expect(jarA.get("anuradha_refresh")).toBeTruthy();

    // Authenticated /api/auth/me works
    const me = await req("/api/auth/me", { jar: jarA });
    expect(me.status).toBe(200);

    // CSRF protection: mutation without X-CSRF-Token returns 403
    const noCsrf = await req("/api/profile", {
      method: "PATCH",
      body: { fullName: "No CSRF" },
      jar: jarA,
      csrf: false,
    });
    expect(noCsrf.status).toBe(403);

    // Refresh token rotation & reuse detection
    const oldRefresh = jarA.get("anuradha_refresh")!;
    const refreshNoCsrf = await req("/api/auth/refresh", { method: "POST", jar: jarA, csrf: false });
    expect(refreshNoCsrf.status).toBe(403);

    const refreshOk = await req("/api/auth/refresh", { method: "POST", jar: jarA });
    expect(refreshOk.status).toBe(200);
    expect(jarA.get("anuradha_refresh")).not.toBe(oldRefresh);

    // Replay old refresh token -> detects reuse and revokes session family (401)
    const replayJar = new CookieJar();
    const replayRes = await req("/api/auth/refresh", {
      method: "POST",
      headers: { Cookie: `anuradha_refresh=${oldRefresh}` },
      jar: replayJar,
    });
    expect(replayRes.status).toBe(401);

    // Brute-force lockout test on Vendor account (5 failures -> 423 on 6th)
    for (let i = 0; i < 5; i++) {
      const f = await req("/api/auth/login", {
        method: "POST",
        body: { email: vendorEmail, password: "WrongPassword!111" },
      });
      expect(f.status).toBe(401);
    }
    const locked = await req("/api/auth/login", {
      method: "POST",
      body: { email: vendorEmail, password: strongPass },
    });
    expect(locked.status).toBe(423);
  });

  it("verifies forgot-password OTP recovery and session revocation", async () => {
    const forgot = await req("/api/auth/forgot-password", {
      method: "POST",
      body: { email: customerAEmail },
    });
    expect(forgot.status).toBe(200);

    await query(
      `UPDATE otp_tokens SET code_hash = $1 WHERE LOWER(email) = $2 AND purpose = 'password_reset' AND used_at IS NULL`,
      [hashOtpCode(customerAEmail, "password_reset", "963258"), customerAEmail]
    );

    const verOtp = await req("/api/auth/verify-otp", {
      method: "POST",
      body: { email: customerAEmail, otp: "963258" },
    });
    expect(verOtp.status).toBe(200);
    expect(verOtp.json.verified).toBe(true);
    const resetToken = String(verOtp.json.resetToken);

    const reset = await req("/api/auth/reset-password", {
      method: "POST",
      body: {
        resetToken,
        newPassword: rotatedPass,
        confirmNewPassword: rotatedPass,
      },
    });
    expect(reset.status).toBe(200);
    expect(reset.json.reset).toBe(true);

    // Replaying the same resetToken must fail (single-use enforcement)
    const replayReset = await req("/api/auth/reset-password", {
      method: "POST",
      body: {
        resetToken,
        newPassword: rotatedPass,
        confirmNewPassword: rotatedPass,
      },
    });
    expect(replayReset.status).toBe(401);

    // Login with new password works
    const loginNew = await req("/api/auth/login", {
      method: "POST",
      body: { email: customerAEmail, password: rotatedPass },
    });
    expect(loginNew.status).toBe(200);
    expect(loginNew.json.mfaRequired).toBe(true);
  });

  it("verifies consultations CRUD, file upload magic bytes, IDOR protection, and Admin RBAC", async () => {
    // Public consultation submission
    const pubConsult = await req("/api/consultations", {
      method: "POST",
      body: {
        name: "Public Visitor",
        email: customerAEmail,
        phone: "+91 9811111111",
        projectName: "The Grand Elysium Sky Mansions",
        consultationType: "Private Site Walkthrough",
        message: "Interested in 28th floor penthouse",
      },
    });
    expect(pubConsult.status).toBe(201);

    // Unauthenticated access to protected endpoints -> 401
    expect((await req("/api/consultations")).status).toBe(401);
    expect((await req("/api/documents")).status).toBe(401);
    expect((await req("/api/admin/users")).status).toBe(401);

    // Register Customer B (MFA disabled for fast session) & Admin user
    await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Customer Beta",
        email: customerBEmail,
        phone: "+91 9822222222",
        mfaEnabled: false,
        agreeTerms: true,
        password: strongPass,
        confirmPassword: strongPass,
      },
    });
    await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Admin User",
        email: adminEmail,
        phone: "+91 9833333333",
        mfaEnabled: false,
        agreeTerms: true,
        password: strongPass,
        confirmPassword: strongPass,
      },
    });
    // Promote adminEmail in DB
    await query(
      `UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'admin'), account_type = 'staff' WHERE LOWER(email) = $1`,
      [adminEmail]
    );

    const jarB = new CookieJar();
    await req("/api/auth/login", {
      method: "POST",
      body: { email: customerBEmail, password: strongPass },
      jar: jarB,
    });

    // Customer B creates consultation + uploads PDF
    const consultB = await req("/api/consultations", {
      method: "POST",
      body: {
        name: "Customer Beta",
        email: customerBEmail,
        projectName: "Villa Sereno Forest Estates",
        consultationType: "Virtual Architectural Briefing",
        message: "Private brief",
      },
      jar: jarB,
    });
    expect(consultB.status).toBe(201);
    const consultBId = (consultB.json.consultation as { id: string }).id;

    // Upload spoofed HTML-as-PDF -> rejected 422
    const badFd = new FormData();
    badFd.append("category", "kyc_id");
    badFd.append("file", new Blob(["<script>alert(1)</script>"], { type: "application/pdf" }), "evil.pdf");
    const badUpload = await req("/api/documents", { method: "POST", formData: badFd, jar: jarB });
    expect(badUpload.status).toBe(422);

    // Upload real PDF -> 201
    const goodFd = new FormData();
    goodFd.append("category", "kyc_id");
    goodFd.append("file", new Blob(["%PDF-1.4\n1 0 obj\n<<>>\nendobj\n"], { type: "application/pdf" }), "kyc.pdf");
    const goodUpload = await req("/api/documents", { method: "POST", formData: goodFd, jar: jarB });
    expect(goodUpload.status).toBe(201);
    const docBId = (goodUpload.json.document as { id: string }).id;

    // Customer B cannot access Admin endpoints (vertical privilege escalation blocked: 403)
    expect((await req("/api/admin/users", { jar: jarB })).status).toBe(403);
    expect((await req("/api/admin/audit-logs", { jar: jarB })).status).toBe(403);

    // Sign in Customer A (reset MFA off for Customer A first or use admin/another customer for IDOR test)
    const jarAdmin = new CookieJar();
    const adminLogin = await req("/api/auth/login", {
      method: "POST",
      body: { email: adminEmail, password: strongPass },
      jar: jarAdmin,
    });
    expect(adminLogin.status).toBe(200);

    // Admin can list users, unlock vendor account, and read audit logs
    const adminUsers = await req("/api/admin/users", { jar: jarAdmin });
    expect(adminUsers.status).toBe(200);
    const vendorRecord = (adminUsers.json.users as { id: string; email: string }[]).find(
      (u) => u.email === vendorEmail
    );
    expect(vendorRecord).toBeTruthy();

    // Admin unlocks vendor
    const unlockRes = await req(`/api/admin/users/${vendorRecord!.id}`, {
      method: "PATCH",
      body: { unlockAccount: true },
      jar: jarAdmin,
    });
    expect(unlockRes.status).toBe(200);

    // IDOR test: vendor cannot download or delete Customer B's document or consultation
    const jarVendor = new CookieJar();
    const vLogin = await req("/api/auth/login", {
      method: "POST",
      body: { email: vendorEmail, password: strongPass },
      jar: jarVendor,
    });
    expect(vLogin.status).toBe(200);

    expect((await req(`/api/documents/${docBId}`, { jar: jarVendor })).status).toBe(403);
    expect((await req(`/api/documents/${docBId}`, { method: "DELETE", jar: jarVendor })).status).toBe(403);
    expect((await req(`/api/consultations/${consultBId}`, { method: "DELETE", jar: jarVendor })).status).toBe(403);

    // Owner (Customer B) CAN download & delete their own document, and logout
    const dl = await req(`/api/documents/${docBId}`, { jar: jarB });
    expect(dl.status).toBe(200);
    expect((await req(`/api/documents/${docBId}`, { method: "DELETE", jar: jarB })).status).toBe(200);
    expect((await req("/api/auth/logout", { method: "POST", jar: jarB })).status).toBe(200);
    expect((await req("/api/auth/me", { jar: jarB })).status).toBe(401);

    // Admin reads audit logs & verifies events were recorded
    const audits = await req("/api/admin/audit-logs?limit=50", { jar: jarAdmin });
    expect(audits.status).toBe(200);
    expect((audits.json.logs as unknown[]).length).toBeGreaterThan(5);
  });

  it("verifies direct route navigation, duplicate consultation guard, XSS safe handling, and rate limiting (429)", async () => {
    // 1. Direct route navigation & refresh (all 200 OK) + no X-Powered-By + HSTS
    for (const route of ["/", "/login", "/signin", "/consultation", "/portal"]) {
      const r = await req(route);
      expect(r.status).toBe(200);
      expect(r.res.headers.get("x-powered-by")).toBeNull();
      expect(r.res.headers.get("strict-transport-security")).toContain("max-age=31536000");
    }

    // 1b. Session inactivity expiration (30-minute timeout enforced in PostgreSQL)
    const expJar = new CookieJar();
    const expLogin = await req("/api/auth/login", {
      method: "POST",
      body: { email: customerBEmail, password: strongPass },
      jar: expJar,
    });
    expect(expLogin.status).toBe(200);
    expect((await req("/api/auth/me", { jar: expJar })).status).toBe(200);
    await query(
      `UPDATE sessions SET last_activity_at = NOW() - INTERVAL '31 minutes'
       WHERE user_id = (SELECT id FROM users WHERE LOWER(email) = $1) AND revoked_at IS NULL`,
      [customerBEmail]
    );
    expect((await req("/api/auth/me", { jar: expJar })).status).toBe(401);

    // 2. Duplicate consultation submission blocked (409) + XSS payload stored safely as JSON
    const xssPayload = "<script>alert('xss')</script> Floor 18 inquiry";
    const firstConsult = await req("/api/consultations", {
      method: "POST",
      body: {
        name: "XSS & Dup Probe",
        email: customerBEmail,
        projectName: "Villa Sereno Forest Estates",
        consultationType: "Private Site Walkthrough",
        message: xssPayload,
      },
    });
    expect(firstConsult.status).toBe(201);

    const dupConsult = await req("/api/consultations", {
      method: "POST",
      body: {
        name: "XSS & Dup Probe",
        email: customerBEmail,
        projectName: "Villa Sereno Forest Estates",
        consultationType: "Private Site Walkthrough",
        message: xssPayload,
      },
    });
    expect(dupConsult.status).toBe(409);

    // 3. Rate limiting (429) on repeated forgot-password requests for same email
    let hit429 = false;
    for (let i = 0; i < 8; i++) {
      const r = await req("/api/auth/forgot-password", {
        method: "POST",
        body: { email: `ratelimit-${ts}@test.anuradha.local` },
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });
});

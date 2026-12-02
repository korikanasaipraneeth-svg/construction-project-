import fs from "node:fs";
import path from "node:path";
import { spawn, ChildProcess } from "node:child_process";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { query, getPool } from "@/lib/db";
import {
  getSmtpConfigSnapshot,
  sendTemplatedEmail,
  sendTransactionalEmail,
  verifySmtpConnection,
} from "@/lib/mailer";
import { renderEmailTemplate, EmailTemplateKey } from "@/lib/email-templates";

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

describe("Nodemailer SMTP Configuration, Templates & Reliability", () => {
  it("preserves existing SMTP configuration without exposing secrets in snapshot", () => {
    const snap = getSmtpConfigSnapshot();
    expect(snap.configured).toBe(true);
    expect(snap.host).toBe("smtp.gmail.com");
    expect(snap.port).toBe(587);
    expect(snap.secure).toBe(false);
    expect(snap.userConfigured).toBe(true);
    expect(snap.passConfigured).toBe(true);
    expect(snap.from).toBe("korikanasaipraneeth@gmail.com");
    expect(JSON.stringify(snap)).not.toContain(process.env.SMTP_PASS || "NO_PASS");
  });

  it("renders all 10 branded email templates with HTML escaping and plain-text fallbacks", () => {
    const xss = `<script>alert("xss")</script>`;
    const cases: { key: EmailTemplateKey; rendered: ReturnType<typeof renderEmailTemplate> }[] = [
      {
        key: "welcome",
        rendered: renderEmailTemplate("welcome", {
          fullName: `Client ${xss}`,
          accountType: "customer",
        }),
      },
      {
        key: "employee_registration",
        rendered: renderEmailTemplate("employee_registration", {
          fullName: "Advisory Lead",
          roleName: "advisor",
          department: "Architecture",
        }),
      },
      {
        key: "email_verification",
        rendered: renderEmailTemplate("email_verification", {
          fullName: "Test Buyer",
          otpCode: "123456",
          expiresMinutes: 10,
        }),
      },
      {
        key: "otp_verification",
        rendered: renderEmailTemplate("otp_verification", {
          fullName: "Partner Vendor",
          otpCode: "654321",
          expiresMinutes: 3,
        }),
      },
      {
        key: "password_reset",
        rendered: renderEmailTemplate("password_reset", {
          otpCode: "778899",
          expiresSeconds: 60,
        }),
      },
      {
        key: "account_security",
        rendered: renderEmailTemplate("account_security", {
          fullName: "Admin User",
          eventTitle: "Password Updated",
          summary: "Password rotated cleanly.",
          ipAddress: "127.0.0.1",
        }),
      },
      {
        key: "project_notification",
        rendered: renderEmailTemplate("project_notification", {
          fullName: "Buyer",
          projectTitle: "The Grand Elysium",
          referenceCode: "AC-2026-TEST",
          statusLabel: "PUBLISHED",
          summary: "Project approved.",
        }),
      },
      {
        key: "invoice_notification",
        rendered: renderEmailTemplate("invoice_notification", {
          fullName: "Buyer",
          invoiceNumber: "INV-2026-001",
          projectTitle: "Villa Sereno",
          amountFormatted: "INR 5,00,000",
          statusLabel: "PAYMENT_PENDING",
        }),
      },
      {
        key: "payment_confirmation",
        rendered: renderEmailTemplate("payment_confirmation", {
          fullName: "Buyer",
          receiptNumber: "RCPT-2026-001",
          bookingCode: "BKG-2026-001",
          projectTitle: "Villa Sereno",
          amountFormatted: "INR 5,00,000",
          paymentStatus: "PAID",
        }),
      },
      {
        key: "general_notification",
        rendered: renderEmailTemplate("general_notification", {
          fullName: "Vendor",
          title: "Compliance Review",
          message: "All compliance documents verified.",
        }),
      },
    ];

    expect(cases).toHaveLength(10);
    for (const c of cases) {
      expect(c.rendered.subject.length).toBeGreaterThan(5);
      expect(c.rendered.html).toContain("<!DOCTYPE html>");
      expect(c.rendered.html).toContain("ANURADHA CONSTRUCTION");
      expect(c.rendered.text.trim().length).toBeGreaterThan(10);
    }
    expect(cases[0].rendered.html).not.toContain("<script>");
    expect(cases[0].rendered.html).toContain("&lt;script&gt;");
  });

  it("rejects header injection, invalid recipients, and unsafe attachments", async () => {
    const badRecipient = await sendTransactionalEmail({
      to: "victim@example.com\r\nBcc:evil@attacker.example",
      subject: "Test",
      text: "Body",
      html: "<p>Body</p>",
    });
    expect(badRecipient.delivered).toBe(false);
    expect(badRecipient.deliveryStatus).toBe("rejected");

    const badMime = await sendTransactionalEmail({
      to: "korikanasaipraneeth@gmail.com",
      subject: "Bad Attachment",
      text: "Body",
      html: "<p>Body</p>",
      attachments: [
        {
          filename: "payload.exe",
          content: Buffer.from("MZ"),
          contentType: "application/x-msdownload",
        },
      ],
    });
    expect(badMime.delivered).toBe(false);
    expect(badMime.deliveryStatus).toBe("rejected");
  });

  it("handles invalid SMTP credentials and unavailable SMTP server gracefully without leaking secrets", async () => {
    const origPass = process.env.SMTP_PASS;
    const origHost = process.env.SMTP_HOST;
    const origPort = process.env.SMTP_PORT;
    const origTimeout = process.env.SMTP_CONNECTION_TIMEOUT_MS;

    try {
      // 1. Invalid credentials
      process.env.SMTP_PASS = "wrong_secret_pass_999";
      const badAuth = await verifySmtpConnection();
      expect(badAuth.ok).toBe(false);
      expect(badAuth.error || "").not.toContain("wrong_secret_pass_999");

      // 2. Unavailable server
      process.env.SMTP_HOST = "127.0.0.1";
      process.env.SMTP_PORT = "59999";
      process.env.SMTP_CONNECTION_TIMEOUT_MS = "2000";
      const downRes = await sendTransactionalEmail({
        to: "korikanasaipraneeth@gmail.com",
        subject: "Unavailable SMTP Test",
        text: "Test",
        html: "<p>Test</p>",
      });
      expect(downRes.delivered).toBe(false);
      expect(downRes.acceptedBySmtp).toBe(false);
      expect(downRes.deliveryStatus).toBe("failed");
    } finally {
      process.env.SMTP_PASS = origPass;
      process.env.SMTP_HOST = origHost;
      process.env.SMTP_PORT = origPort;
      if (origTimeout === undefined) delete process.env.SMTP_CONNECTION_TIMEOUT_MS;
      else process.env.SMTP_CONNECTION_TIMEOUT_MS = origTimeout;
    }
  });

  it("verifies live SMTP connection, sends a real templated email with attachment, and enforces idempotency", async () => {
    const verify = await verifySmtpConnection();
    expect(verify.ok).toBe(true);
    expect(verify.host).toBe("smtp.gmail.com");
    expect(verify.port).toBe(587);

    const idemKey = `vitest-live-${Date.now()}`;
    const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n", "utf8");

    const sendRes = await sendTemplatedEmail({
      to: "korikanasaipraneeth@gmail.com",
      template: "payment_confirmation",
      payload: {
        fullName: "Platform Administrator",
        receiptNumber: `RCPT-TEST-${Date.now()}`,
        bookingCode: "BKG-TEST-2026",
        projectTitle: "The Grand Elysium Sky Mansions",
        amountFormatted: "INR 5,00,000",
        paymentStatus: "PAID",
        portalPath: "/dashboard/admin",
      },
      attachments: [
        {
          filename: "anuradha-receipt.pdf",
          content: pdfBytes,
          contentType: "application/pdf",
        },
      ],
      idempotencyKey: idemKey,
    });

    expect(sendRes.delivered).toBe(true);
    expect(sendRes.acceptedBySmtp).toBe(true);
    expect(sendRes.deliveryStatus).toBe("accepted_by_smtp");
    expect(sendRes.channel).toBe("smtp");
    expect(sendRes.messageId).toBeTruthy();
    expect(sendRes.accepted).toContain("korikanasaipraneeth@gmail.com");

    // Duplicate send within 60s suppressed
    const dupRes = await sendTemplatedEmail({
      to: "korikanasaipraneeth@gmail.com",
      template: "payment_confirmation",
      payload: {
        fullName: "Platform Administrator",
        receiptNumber: "RCPT-DUP",
        bookingCode: "BKG-TEST-2026",
        projectTitle: "The Grand Elysium Sky Mansions",
        amountFormatted: "INR 5,00,000",
        paymentStatus: "PAID",
      },
      idempotencyKey: idemKey,
    });
    expect(dupRes.delivered).toBe(false);
    expect(dupRes.deliveryStatus).toBe("duplicate_suppressed");
  });
});

describe("Admin Email HTTP Endpoint & RBAC/CSRF/Rate-Limit Security", () => {
  const PORT = 3202;
  const BASE = `http://127.0.0.1:${PORT}`;
  let proc: ChildProcess | null = null;
  const ts = Date.now();
  const custEmail = `mail-cust-${ts}@test.anuradha.local`;
  const admEmail = `mail-adm-${ts}@test.anuradha.local`;
  const pass = "Anuradha!Mail2026";

  class Jar {
    private map = new Map<string, string>();
    capture(res: Response) {
      const fn = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
      const rawList = typeof fn === "function" ? fn.call(res.headers) : [];
      for (const raw of rawList) {
        const pair = raw.split(";")[0];
        const idx = pair.indexOf("=");
        if (idx <= 0) continue;
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (!v) this.map.delete(k);
        else this.map.set(k, v);
      }
    }
    cookie() {
      return Array.from(this.map.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    }
    get(k: string) {
      return this.map.get(k);
    }
  }

  async function callApi(
    p: string,
    opts: { method?: string; body?: unknown; jar?: Jar; csrf?: boolean } = {}
  ) {
    const method = opts.method || "GET";
    const headers: Record<string, string> = { Origin: BASE };
    if (opts.jar) {
      const c = opts.jar.cookie();
      if (c) headers["Cookie"] = c;
      if (opts.csrf !== false && !["GET", "HEAD", "OPTIONS"].includes(method)) {
        const t = opts.jar.get("anuradha_csrf");
        if (t) headers["X-CSRF-Token"] = t;
      }
    }
    let body: string | undefined;
    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(opts.body);
    }
    const res = await fetch(`${BASE}${p}`, { method, headers, body, redirect: "manual" });
    if (opts.jar) opts.jar.capture(res);
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, json };
  }

  beforeAll(async () => {
    const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
    proc = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: "production", COOKIE_SECURE: "false", ALLOWED_ORIGINS: BASE },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      try {
        const r = await fetch(`${BASE}/api/health`);
        if (r.ok) return;
      } catch {}
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error("Test server failed to start on port 3202");
  });

  afterAll(async () => {
    if (proc) proc.kill("SIGTERM");
    await query(`DELETE FROM otp_tokens WHERE LOWER(email) = ANY($1::text[])`, [[custEmail, admEmail]]);
    await query(`DELETE FROM users WHERE LOWER(email) = ANY($1::text[])`, [[custEmail, admEmail]]);
    await getPool().end();
  });

  it("enforces authentication, RBAC, CSRF, input validation, and credential non-exposure on /api/admin/email", async () => {
    // 1. Unauthenticated blocked (401)
    expect((await callApi("/api/admin/email")).status).toBe(401);
    expect(
      (
        await callApi("/api/admin/email", {
          method: "POST",
          body: {
            to: "korikanasaipraneeth@gmail.com",
            template: "general_notification",
            payload: { title: "Unauth", message: "Should be blocked" },
          },
        })
      ).status
    ).toBe(401);

    // 2. Register Customer & Admin
    await callApi("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Mail Customer",
        email: custEmail,
        phone: "+91 9800000001",
        mfaEnabled: false,
        agreeTerms: true,
        password: pass,
        confirmPassword: pass,
      },
    });
    await callApi("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Mail Admin",
        email: admEmail,
        phone: "+91 9800000002",
        mfaEnabled: false,
        agreeTerms: true,
        password: pass,
        confirmPassword: pass,
      },
    });
    await query(
      `UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'admin'), account_type = 'staff', email_verified = TRUE WHERE LOWER(email) = $1`,
      [admEmail]
    );

    const jarCust = new Jar();
    const jarAdm = new Jar();
    expect((await callApi("/api/auth/login", { method: "POST", body: { email: custEmail, password: pass }, jar: jarCust })).status).toBe(200);
    expect((await callApi("/api/auth/login", { method: "POST", body: { email: admEmail, password: pass }, jar: jarAdm })).status).toBe(200);

    // 3. Customer blocked from /api/admin/email (403)
    expect((await callApi("/api/admin/email", { jar: jarCust })).status).toBe(403);
    expect(
      (
        await callApi("/api/admin/email", {
          method: "POST",
          body: {
            to: "korikanasaipraneeth@gmail.com",
            template: "general_notification",
            payload: { title: "Forbidden", message: "Customer cannot send" },
          },
          jar: jarCust,
        })
      ).status
    ).toBe(403);

    // 4. Missing CSRF rejected (403)
    expect(
      (
        await callApi("/api/admin/email", {
          method: "POST",
          body: {
            to: "korikanasaipraneeth@gmail.com",
            template: "general_notification",
            payload: { title: "No CSRF", message: "Should fail CSRF" },
          },
          jar: jarAdm,
          csrf: false,
        })
      ).status
    ).toBe(403);

    // 5. Invalid recipient rejected (422)
    expect(
      (
        await callApi("/api/admin/email", {
          method: "POST",
          body: {
            to: "not-an-email",
            template: "general_notification",
            payload: { title: "Bad Email", message: "Invalid recipient" },
          },
          jar: jarAdm,
        })
      ).status
    ).toBe(422);

    // 6. Admin GET ?verify=true succeeds & hides SMTP_PASS
    const verifyRes = await callApi("/api/admin/email?verify=true", { jar: jarAdm });
    expect(verifyRes.status).toBe(200);
    expect((verifyRes.json.verification as { ok: boolean }).ok).toBe(true);
    expect(JSON.stringify(verifyRes.json)).not.toContain(process.env.SMTP_PASS || "NO_PASS");

    // 7. Admin dispatches real employee_registration template via SMTP
    const sendRes = await callApi("/api/admin/email", {
      method: "POST",
      body: {
        to: "korikanasaipraneeth@gmail.com",
        template: "employee_registration",
        payload: {
          fullName: "Platform Administrator",
          roleName: "admin",
          department: "Engineering & Security",
          portalPath: "/dashboard/admin",
        },
      },
      jar: jarAdm,
    });
    expect(sendRes.status).toBe(200);
    expect(sendRes.json.dispatched).toBe(true);
    expect(sendRes.json.acceptedBySmtp).toBe(true);
    expect(sendRes.json.deliveryStatus).toBe("accepted_by_smtp");
    expect(sendRes.json.channel).toBe("smtp");
    expect(sendRes.json.messageId).toBeTruthy();
  });
});

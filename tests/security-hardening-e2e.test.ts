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

const TEST_PORT = 3209;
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
  opts: { method?: string; body?: unknown; jar?: CookieJar } = {}
) {
  const method = opts.method || "GET";
  const headers: Record<string, string> = { Origin: BASE_URL };
  if (opts.jar) {
    const cookieStr = opts.jar.header();
    if (cookieStr) headers["Cookie"] = cookieStr;
    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      const csrf = opts.jar.get("anuradha_csrf");
      if (csrf) headers["X-CSRF-Token"] = csrf;
    }
  }
  let body: BodyInit | undefined;
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(`${BASE_URL}${pathname}`, { method, headers, body, redirect: "manual" });
  if (opts.jar) opts.jar.capture(res);
  let json: Record<string, unknown> = {};
  if ((res.headers.get("content-type") || "").includes("application/json")) {
    json = (await res.json()) as Record<string, unknown>;
  }
  return { status: res.status, json };
}

let serverProc: ChildProcess | null = null;
const ts = Date.now();
const testEmail = `sec-hardening-${ts}@test.anuradha.local`;
const unknownEmail = `sec-unknown-${ts}@test.anuradha.local`;
const pass = "Anuradha!Sec2026";

describe("Security Hardening Verification", () => {
  const jar = new CookieJar();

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
        const r = await fetch(`${BASE_URL}/api/health`);
        if (r.ok) return;
      } catch {}
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error("Next.js server did not start in time.");
  }, 60000);

  afterAll(async () => {
    if (serverProc) serverProc.kill("SIGTERM");
    await query(`DELETE FROM users WHERE LOWER(email) = $1`, [testEmail]);
    await query(`DELETE FROM rate_limit_buckets`);
    await getPool().end();
  });

  it("prevents account enumeration on /api/auth/forgot-password", async () => {
    const reg = await req("/api/auth/register", {
      method: "POST",
      body: {
        accountType: "customer",
        fullName: "Security User",
        email: testEmail,
        phone: "+91 9811111119",
        mfaEnabled: false,
        agreeTerms: true,
        password: pass,
        confirmPassword: pass,
      },
    });
    expect(reg.status).toBe(201);
    await query(`UPDATE users SET email_verified = TRUE WHERE LOWER(email) = $1`, [testEmail]);

    const resExisting = await req("/api/auth/forgot-password", {
      method: "POST",
      body: { email: testEmail },
    });
    const resUnknown = await req("/api/auth/forgot-password", {
      method: "POST",
      body: { email: unknownEmail },
    });

    expect(resExisting.status).toBe(200);
    expect(resUnknown.status).toBe(200);
    expect(resExisting.json.emailDelivery).toBe(resUnknown.json.emailDelivery);
    expect(resExisting.json.message).toBe(resUnknown.json.message);
  });

  it("rejects javascript: and data: URLs in PATCH /api/profile", async () => {
    const login = await req("/api/auth/login", {
      method: "POST",
      jar,
      body: { email: testEmail, password: pass },
    });
    expect(login.status).toBe(200);

    const badJs = await req("/api/profile", {
      method: "PATCH",
      jar,
      body: { avatarUrl: "javascript:alert(1)" },
    });
    expect(badJs.status).toBe(422);

    const badData = await req("/api/profile", {
      method: "PATCH",
      jar,
      body: { logoUrl: "data:text/html,<script>alert(1)</script>" },
    });
    expect(badData.status).toBe(422);

    const validUrl = await req("/api/profile", {
      method: "PATCH",
      jar,
      body: { avatarUrl: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c" },
    });
    expect(validUrl.status).toBe(200);
  });
});

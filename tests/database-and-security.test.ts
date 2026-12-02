import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { query, withTransaction, checkDbHealth, getPool } from "@/lib/db";
import {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  detectFileSignature,
  maskGovtId,
  sanitizeFilename,
} from "@/lib/security";
import { issueOtpToken, verifyOtpToken } from "@/lib/otp";
import { logSecurityEvent } from "@/lib/audit";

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

const TEST_EMAIL = `sec-unit-${Date.now()}@test.anuradha.local`;

describe("PostgreSQL Connectivity, Least Privilege & Security Primitives", () => {
  beforeAll(async () => {
    const health = await checkDbHealth();
    expect(health.ok).toBe(true);
  });

  afterAll(async () => {
    await query(`DELETE FROM otp_tokens WHERE LOWER(email) = $1`, [TEST_EMAIL]);
    await query(`DELETE FROM users WHERE LOWER(email) = $1`, [TEST_EMAIL]);
    await getPool().end();
  });

  it("executes parameterized queries and concurrent pool queries cleanly", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        query<{ val: number }>(`SELECT $1::int AS val`, [idx + 1])
      )
    );
    expect(results.map((r) => r.rows[0].val)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("enforces transaction rollback atomicity on error", async () => {
    const uniqueSlug = `tx-rollback-test-${Date.now()}`;
    await expect(
      withTransaction(async (client) => {
        await client.query(
          `INSERT INTO consultations (reference_code, name, email, project_name, consultation_type)
           VALUES ($1, 'Tx Test', $2, 'The Grand Elysium Sky Mansions', 'Private Site Walkthrough')`,
          [uniqueSlug, TEST_EMAIL]
        );
        throw new Error("Simulated transaction abort");
      })
    ).rejects.toThrow("Simulated transaction abort");

    const check = await query(`SELECT 1 FROM consultations WHERE reference_code = $1`, [uniqueSlug]);
    expect(check.rowCount).toBe(0);
  });

  it("enforces foreign key constraints on users.role_id", async () => {
    await expect(
      query(
        `INSERT INTO users (email, password_hash, account_type, role_id, full_name)
         VALUES ($1, 'hash', 'customer', 9999, 'Invalid Role')`,
        [TEST_EMAIL]
      )
    ).rejects.toThrow();
  });

  it("enforces least-privilege PostgreSQL grants (anuradha_app cannot tamper with audit logs or masterplan)", async () => {
    await expect(
      query(`UPDATE security_audit_logs SET status = 'success' WHERE id = -1`)
    ).rejects.toThrow(/permission denied/i);

    await expect(
      query(`DELETE FROM security_audit_logs WHERE id = -1`)
    ).rejects.toThrow(/permission denied/i);

    await expect(
      query(`DELETE FROM masterplan_buildings WHERE id = 'nonexistent'`)
    ).rejects.toThrow(/permission denied/i);
  });

  it("hashes and verifies passwords with Argon2id and enforces strong password policy", async () => {
    expect(validatePasswordStrength("short").valid).toBe(false);
    expect(validatePasswordStrength("alllowercase1!").valid).toBe(false);
    expect(validatePasswordStrength("ALLUPPERCASE1!").valid).toBe(false);
    expect(validatePasswordStrength("NoDigitsHere!").valid).toBe(false);
    expect(validatePasswordStrength("NoSpecialChar123").valid).toBe(false);
    expect(validatePasswordStrength("ValidStr0ng!Pass").valid).toBe(true);

    const hash = await hashPassword("ValidStr0ng!Pass");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "ValidStr0ng!Pass")).toBe(true);
    expect(await verifyPassword(hash, "WrongPassword!123")).toBe(false);
  });

  it("enforces single-use, expiration, and attempt limits on cryptographic OTP tokens", async () => {
    // 1. Issue & verify single-use
    const otp1 = await issueOtpToken({
      userId: null,
      email: TEST_EMAIL,
      purpose: "password_reset",
      ttlSeconds: 60,
      ipAddress: "127.0.0.1",
    });
    expect(otp1.code).toMatch(/^\d{6}$/);

    // Wrong code increments attempts
    const badAttempt = await verifyOtpToken({
      email: TEST_EMAIL,
      purpose: "password_reset",
      code: "000000",
    });
    if (otp1.code !== "000000") {
      expect(badAttempt.ok).toBe(false);
      expect(badAttempt.reason).toBe("invalid_code");
    }

    // Correct code succeeds once
    const goodAttempt = await verifyOtpToken({
      email: TEST_EMAIL,
      purpose: "password_reset",
      code: otp1.code,
    });
    expect(goodAttempt.ok).toBe(true);

    // Reusing same OTP fails
    const replayAttempt = await verifyOtpToken({
      email: TEST_EMAIL,
      purpose: "password_reset",
      code: otp1.code,
    });
    expect(replayAttempt.ok).toBe(false);

    // 2. Expired OTP fails
    const otpExpired = await issueOtpToken({
      userId: null,
      email: TEST_EMAIL,
      purpose: "password_reset",
      ttlSeconds: -5,
      ipAddress: "127.0.0.1",
    });
    const expRes = await verifyOtpToken({
      email: TEST_EMAIL,
      purpose: "password_reset",
      code: otpExpired.code,
    });
    expect(expRes.ok).toBe(false);
    expect(expRes.reason).toBe("expired");

    // 3. Max attempt lockout (5 wrong tries)
    const otpLock = await issueOtpToken({
      userId: null,
      email: TEST_EMAIL,
      purpose: "password_reset",
      ttlSeconds: 60,
      ipAddress: "127.0.0.1",
    });
    const wrongCode = otpLock.code === "111111" ? "222222" : "111111";
    for (let i = 0; i < 4; i++) {
      const r = await verifyOtpToken({
        email: TEST_EMAIL,
        purpose: "password_reset",
        code: wrongCode,
      });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_code");
    }
    const fifth = await verifyOtpToken({
      email: TEST_EMAIL,
      purpose: "password_reset",
      code: wrongCode,
    });
    expect(fifth.ok).toBe(false);
    expect(fifth.reason).toBe("attempts_exceeded");
  });

  it("validates file magic bytes, sanitizes filenames, masks Govt ID, and redacts audit secrets", async () => {
    const pdfBuf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
    expect(detectFileSignature(pdfBuf)).toEqual({ mime: "application/pdf", ext: ".pdf" });

    const xssBuf = Buffer.from("<script>alert('xss')</script>");
    expect(detectFileSignature(xssBuf)).toBeNull();

    expect(sanitizeFilename("../../etc/passwd")).not.toContain("..");
    expect(maskGovtId("ABCDE1234F")).toBe("******234F");

    await logSecurityEvent({
      eventType: "unit_test_redaction",
      actorEmail: TEST_EMAIL,
      status: "success",
      metadata: {
        password: "SuperSecretPassword!",
        otp: "123456",
        nested: { token: "secret-jwt" },
        safeField: "visible-value",
      },
    });

    const auditRow = await query<{ metadata: Record<string, unknown> }>(
      `SELECT metadata FROM security_audit_logs WHERE actor_email = $1 AND event_type = 'unit_test_redaction' ORDER BY id DESC LIMIT 1`,
      [TEST_EMAIL]
    );
    expect(auditRow.rowCount).toBe(1);
    expect(auditRow.rows[0].metadata.password).toBe("[REDACTED]");
    expect(auditRow.rows[0].metadata.otp).toBe("[REDACTED]");
    expect((auditRow.rows[0].metadata.nested as Record<string, unknown>).token).toBe("[REDACTED]");
    expect(auditRow.rows[0].metadata.safeField).toBe("visible-value");
  });
});

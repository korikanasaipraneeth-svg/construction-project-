import crypto from "node:crypto";
import argon2 from "argon2";
import { NextRequest } from "next/server";
import { getAllowedOrigins, getAuthSecrets } from "./env";

const ARGON2_OPTIONS = {
  type: argon2.argon2id as 2,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
  raw: false as const,
};

export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (typeof password !== "string" || password.length < 10) {
    return { valid: false, reason: "Password must be at least 10 characters long." };
  }
  if (password.length > 128) {
    return { valid: false, reason: "Password must not exceed 128 characters." };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, reason: "Password must include at least one lowercase letter." };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, reason: "Password must include at least one uppercase letter." };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, reason: "Password must include at least one number." };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, reason: "Password must include at least one special character." };
  }
  return { valid: true };
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function generateNumericOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtpCode(email: string, purpose: string, code: string): string {
  const { otpHmacSecret } = getAuthSecrets();
  const payload = `${email.trim().toLowerCase()}:${purpose}:${code.trim()}`;
  return crypto.createHmac("sha256", otpHmacSecret).update(payload).digest("hex");
}

export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signStatelessToken(payloadObj: Record<string, unknown>, ttlSeconds: number): string {
  const { authSecret } = getAuthSecrets();
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = Buffer.from(JSON.stringify({ ...payloadObj, exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", authSecret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyStatelessToken<T extends Record<string, unknown>>(token: string): (T & { exp: number }) | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const { authSecret } = getAuthSecrets();
  const expectedSig = crypto.createHmac("sha256", authSecret).update(body).digest("base64url");
  if (!constantTimeEqual(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp: number };
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function sanitizeText(input: string, maxLength = 500): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function maskGovtId(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length <= 4) return "****";
  return `${"*".repeat(cleaned.length - 4)}${cleaned.slice(-4)}`;
}

export function sanitizeFilename(name: string): string {
  const base = name
    .replace(/[/\\]/g, "_")
    .replace(/\.\.+/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^_+/, "");
  return base.slice(0, 180) || "document";
}

export function getClientIp(request: NextRequest | Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "127.0.0.1";
}

export function getUserAgent(request: NextRequest | Request): string {
  return (request.headers.get("user-agent") || "unknown").slice(0, 500);
}

export function validateOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser or same-origin requests without Origin header are still checked by CSRF token for mutations
    return true;
  }
  const normalizedOrigin = origin.replace(/\/+$/, "");
  const allowed = getAllowedOrigins();
  if (allowed.includes(normalizedOrigin)) return true;

  const host = request.headers.get("host");
  if (host && (normalizedOrigin === `http://${host}` || normalizedOrigin === `https://${host}`)) {
    return true;
  }
  return false;
}

export function detectFileSignature(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 4) return null;
  // PDF: %PDF-
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return { mime: "application/pdf", ext: ".pdf" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: "image/png", ext: ".png" };
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: ".jpg" };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", ext: ".webp" };
  }
  return null;
}

export function detectVideoSignature(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;

  // MP4 / ISO Base Media File Format: [4-byte size]['ftyp'][4-byte major brand]
  if (buffer.toString("ascii", 4, 8) === "ftyp") {
    const brand = buffer.toString("ascii", 8, 12);
    const allowedMp4Brands = new Set([
      "isom",
      "iso2",
      "iso3",
      "iso4",
      "iso5",
      "iso6",
      "mp41",
      "mp42",
      "avc1",
      "hvc1",
      "hev1",
      "M4V ",
      "M4VP",
      "dash",
    ]);
    if (allowedMp4Brands.has(brand)) {
      return { mime: "video/mp4", ext: ".mp4" };
    }
  }

  // WebM: EBML header 1A 45 DF A3 followed by "webm" DocType within first 64 bytes
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    const headerSlice = buffer.subarray(0, Math.min(buffer.length, 64)).toString("ascii");
    if (headerSlice.includes("webm")) {
      return { mime: "video/webm", ext: ".webm" };
    }
  }

  return null;
}

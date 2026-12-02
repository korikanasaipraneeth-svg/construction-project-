import crypto from "node:crypto";
import nodemailer, { Transporter } from "nodemailer";
import type SMTPPool from "nodemailer/lib/smtp-pool";
import { sanitizeFilename } from "./security";
import {
  EmailTemplateKey,
  EmailTemplatePayloadMap,
  renderEmailTemplate,
} from "./email-templates";

if (typeof window !== "undefined") {
  throw new Error("src/lib/mailer.ts is server-only and cannot be used in browser bundles.");
}

export type EmailDeliveryStatus =
  | "accepted_by_smtp"
  | "provider_accepted"
  | "rejected"
  | "failed"
  | "unconfigured"
  | "duplicate_suppressed";

export interface EmailAttachmentInput {
  filename: string;
  content: Buffer | string;
  contentType: string;
}

export interface EmailSendResult {
  delivered: boolean;
  acceptedBySmtp: boolean;
  deliveryStatus: EmailDeliveryStatus;
  channel: "resend" | "smtp" | "unconfigured";
  messageId?: string;
  accepted?: string[];
  rejected?: string[];
  error?: string;
}

export interface SmtpConfigSnapshot {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  userConfigured: boolean;
  passConfigured: boolean;
  from: string;
  resendConfigured: boolean;
}

interface CachedTransporter {
  fingerprint: string;
  transporter: Transporter<SMTPPool.SentMessageInfo>;
}

declare global {
  // eslint-disable-next-line no-var
  var __anuradhaSmtpCache: CachedTransporter | undefined;
  // eslint-disable-next-line no-var
  var __anuradhaSmtpShutdownHooked: boolean | undefined;
  // eslint-disable-next-line no-var
  var __anuradhaEmailIdempotency: Map<string, number> | undefined;
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:\x00-\x1f"]+@[^\s@<>()[\]\\,;:\x00-\x1f"]+\.[^\s@<>()[\]\\,;:\x00-\x1f"]+$/;
const HEADER_INJECTION_RE = /[\r\n\0]/;
const ALLOWED_ATTACHMENT_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
]);
const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MiB per file
const MAX_TOTAL_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MiB total
const IDEMPOTENCY_WINDOW_MS = 60_000;

function sanitizeErrorMessage(raw: string, secrets: string[]): string {
  let msg = raw.replace(/[\r\n]+/g, " ").slice(0, 300);
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      msg = msg.split(secret).join("[REDACTED]");
    }
  }
  return msg;
}

function validateSingleEmailAddress(address: string): string {
  const cleaned = address.trim();
  if (!cleaned || HEADER_INJECTION_RE.test(cleaned) || cleaned.length > 255 || !EMAIL_RE.test(cleaned)) {
    throw new Error("Invalid email address format.");
  }
  return cleaned.toLowerCase();
}

export function resolveServerSenderAddress(): string {
  const configured =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    "security@anuradhaconstruction.com";
  if (HEADER_INJECTION_RE.test(configured) || !EMAIL_RE.test(configured)) {
    return "security@anuradhaconstruction.com";
  }
  return configured;
}

export function getSmtpConfigSnapshot(): SmtpConfigSnapshot {
  const host = process.env.SMTP_HOST?.trim() || "";
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER?.trim() || "";
  const pass = process.env.SMTP_PASS?.trim() || "";
  const resendApiKey = process.env.RESEND_API_KEY?.trim() || "";
  const secure = port === 465;

  return {
    configured: Boolean(host && user && pass && Number.isFinite(port) && port > 0 && port <= 65535),
    host,
    port: Number.isFinite(port) ? port : 587,
    secure,
    userConfigured: Boolean(user),
    passConfigured: Boolean(pass),
    from: resolveServerSenderAddress(),
    resendConfigured: Boolean(resendApiKey),
  };
}

function registerSmtpShutdownHook() {
  if (globalThis.__anuradhaSmtpShutdownHooked || typeof process === "undefined" || !process.once) {
    return;
  }
  globalThis.__anuradhaSmtpShutdownHooked = true;
  const close = () => {
    try {
      globalThis.__anuradhaSmtpCache?.transporter.close();
    } catch {
      // Ignore shutdown close errors
    }
  };
  process.once("SIGTERM", close);
  process.once("SIGINT", close);
}

function getOrCreateSmtpTransporter(): {
  transporter: Transporter<SMTPPool.SentMessageInfo>;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
} | null {
  const host = process.env.SMTP_HOST?.trim() || "";
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER?.trim() || "";
  const pass = process.env.SMTP_PASS?.trim() || "";

  if (!host || !user || !pass || !Number.isFinite(port) || port <= 0 || port > 65535) {
    return null;
  }

  const secure = port === 465;
  const connectionTimeout = Math.max(2000, Number(process.env.SMTP_CONNECTION_TIMEOUT_MS || "10000"));
  const greetingTimeout = Math.max(2000, Number(process.env.SMTP_GREETING_TIMEOUT_MS || "10000"));
  const socketTimeout = Math.max(3000, Number(process.env.SMTP_SOCKET_TIMEOUT_MS || "15000"));

  const fingerprint = crypto
    .createHash("sha256")
    .update(`${host}|${port}|${secure}|${user}|${pass}|${connectionTimeout}|${socketTimeout}`)
    .digest("hex");

  if (!globalThis.__anuradhaSmtpCache || globalThis.__anuradhaSmtpCache.fingerprint !== fingerprint) {
    if (globalThis.__anuradhaSmtpCache) {
      try {
        globalThis.__anuradhaSmtpCache.transporter.close();
      } catch {
        // Ignore previous pool close error
      }
    }

    const transporter = nodemailer.createTransport({
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      host,
      port,
      secure,
      auth: { user, pass },
      connectionTimeout,
      greetingTimeout,
      socketTimeout,
      tls: {
        minVersion: "TLSv1.2",
      },
    });

    globalThis.__anuradhaSmtpCache = { fingerprint, transporter };
    registerSmtpShutdownHook();
  }

  return {
    transporter: globalThis.__anuradhaSmtpCache.transporter,
    host,
    port,
    secure,
    user,
    pass,
  };
}

function isTransientSmtpError(err: unknown): boolean {
  const e = err as { code?: string; responseCode?: number; message?: string };
  if (e?.code && ["ETIMEDOUT", "ECONNRESET", "ESOCKET", "EAI_AGAIN", "ENOTFOUND"].includes(e.code)) {
    return true;
  }
  if (typeof e?.responseCode === "number" && e.responseCode >= 400 && e.responseCode < 500) {
    return true;
  }
  return false;
}

function validateAttachments(attachments?: EmailAttachmentInput[]) {
  if (!attachments || attachments.length === 0) return [];
  if (attachments.length > MAX_ATTACHMENTS) {
    throw new Error(`At most ${MAX_ATTACHMENTS} attachments are permitted per email.`);
  }

  let totalBytes = 0;
  return attachments.map((att) => {
    const mime = att.contentType.trim().toLowerCase();
    if (!ALLOWED_ATTACHMENT_MIMES.has(mime)) {
      throw new Error(`Unsupported attachment MIME type: ${mime}`);
    }
    const buf = Buffer.isBuffer(att.content) ? att.content : Buffer.from(att.content, "utf8");
    if (buf.byteLength === 0 || buf.byteLength > MAX_ATTACHMENT_BYTES) {
      throw new Error("Attachment exceeds the 5 MiB per-file limit.");
    }
    totalBytes += buf.byteLength;
    if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
      throw new Error("Total attachments exceed the 10 MiB limit.");
    }
    return {
      filename: sanitizeFilename(att.filename),
      content: buf,
      contentType: mime,
    };
  });
}

function checkAndRecordIdempotency(key: string | undefined): boolean {
  if (!key) return true;
  if (!globalThis.__anuradhaEmailIdempotency) {
    globalThis.__anuradhaEmailIdempotency = new Map<string, number>();
  }
  const store = globalThis.__anuradhaEmailIdempotency;
  const now = Date.now();

  if (store.size > 500) {
    for (const [k, expiresAt] of store.entries()) {
      if (expiresAt <= now) store.delete(k);
    }
  }

  const existingExpiry = store.get(key);
  if (existingExpiry && existingExpiry > now) {
    return false;
  }
  store.set(key, now + IDEMPOTENCY_WINDOW_MS);
  return true;
}

export async function verifySmtpConnection(): Promise<{
  ok: boolean;
  configured: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  from: string;
  error?: string;
}> {
  const snapshot = getSmtpConfigSnapshot();
  const smtp = getOrCreateSmtpTransporter();
  if (!smtp) {
    return {
      ok: false,
      configured: false,
      from: snapshot.from,
      error: "SMTP is not configured (SMTP_HOST, SMTP_USER, or SMTP_PASS missing).",
    };
  }

  try {
    await smtp.transporter.verify();
    return {
      ok: true,
      configured: true,
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      from: snapshot.from,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      from: snapshot.from,
      error: sanitizeErrorMessage((err as Error).message, [smtp.pass]),
    };
  }
}

export async function sendTransactionalEmail(params: {
  to: string | string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  attachments?: EmailAttachmentInput[];
  idempotencyKey?: string;
}): Promise<EmailSendResult> {
  const from = resolveServerSenderAddress();
  const resendApiKey = process.env.RESEND_API_KEY?.trim() || "";

  let recipients: string[];
  try {
    const rawList = Array.isArray(params.to) ? params.to : [params.to];
    if (rawList.length === 0 || rawList.length > 20) {
      return {
        delivered: false,
        acceptedBySmtp: false,
        deliveryStatus: "rejected",
        channel: "unconfigured",
        error: "Recipient count must be between 1 and 20.",
      };
    }
    recipients = rawList.map(validateSingleEmailAddress);
  } catch (err) {
    return {
      delivered: false,
      acceptedBySmtp: false,
      deliveryStatus: "rejected",
      channel: "unconfigured",
      error: (err as Error).message,
    };
  }

  const cleanSubject = params.subject.replace(/[\r\n\0]+/g, " ").trim().slice(0, 200);
  if (!cleanSubject) {
    return {
      delivered: false,
      acceptedBySmtp: false,
      deliveryStatus: "rejected",
      channel: "unconfigured",
      error: "Email subject is required.",
    };
  }

  let cleanReplyTo: string | undefined;
  if (params.replyTo) {
    try {
      cleanReplyTo = validateSingleEmailAddress(params.replyTo);
    } catch {
      return {
        delivered: false,
        acceptedBySmtp: false,
        deliveryStatus: "rejected",
        channel: "unconfigured",
        error: "Invalid reply-to address.",
      };
    }
  }

  let validatedAttachments: ReturnType<typeof validateAttachments>;
  try {
    validatedAttachments = validateAttachments(params.attachments);
  } catch (err) {
    return {
      delivered: false,
      acceptedBySmtp: false,
      deliveryStatus: "rejected",
      channel: "unconfigured",
      error: (err as Error).message,
    };
  }

  if (!checkAndRecordIdempotency(params.idempotencyKey)) {
    return {
      delivered: false,
      acceptedBySmtp: false,
      deliveryStatus: "duplicate_suppressed",
      channel: getSmtpConfigSnapshot().configured ? "smtp" : resendApiKey ? "resend" : "unconfigured",
    };
  }

  // Prefer existing Resend configuration only when RESEND_API_KEY is explicitly set
  if (resendApiKey) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: recipients,
          subject: cleanSubject,
          text: params.text,
          html: params.html,
          ...(cleanReplyTo ? { reply_to: cleanReplyTo } : {}),
        }),
      });
      if (!response.ok) {
        return {
          delivered: false,
          acceptedBySmtp: false,
          deliveryStatus: "failed",
          channel: "resend",
          error: `Resend HTTP ${response.status}`,
        };
      }
      const data = (await response.json().catch(() => ({}))) as { id?: string };
      return {
        delivered: true,
        acceptedBySmtp: false,
        deliveryStatus: "provider_accepted",
        channel: "resend",
        messageId: data.id,
      };
    } catch (err) {
      return {
        delivered: false,
        acceptedBySmtp: false,
        deliveryStatus: "failed",
        channel: "resend",
        error: sanitizeErrorMessage((err as Error).message, [resendApiKey]),
      };
    }
  }

  // Primary existing SMTP infrastructure via Nodemailer
  const smtp = getOrCreateSmtpTransporter();
  if (smtp) {
    const maxAttempts = 3;
    let lastError = "";

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const info = await smtp.transporter.sendMail({
          from: `"Anuradha Construction" <${from}>`,
          to: recipients.join(", "),
          subject: cleanSubject,
          text: params.text,
          html: params.html,
          ...(cleanReplyTo ? { replyTo: cleanReplyTo } : {}),
          ...(validatedAttachments.length > 0 ? { attachments: validatedAttachments } : {}),
        });

        const accepted = (info.accepted || []).map(String);
        const rejected = (info.rejected || []).map(String);
        const allRejected = accepted.length === 0 && rejected.length > 0;

        console.info(
          `[mailer] smtp status=${allRejected ? "rejected" : "accepted_by_smtp"} messageId=${info.messageId || "n/a"} recipients=${recipients.length} attempt=${attempt}`
        );

        return {
          delivered: !allRejected,
          acceptedBySmtp: !allRejected,
          deliveryStatus: allRejected ? "rejected" : "accepted_by_smtp",
          channel: "smtp",
          messageId: info.messageId,
          accepted,
          rejected,
        };
      } catch (err) {
        lastError = sanitizeErrorMessage((err as Error).message, [smtp.pass]);
        const transient = isTransientSmtpError(err);
        console.error(
          `[mailer] smtp error attempt=${attempt}/${maxAttempts} transient=${transient} detail=${lastError}`
        );

        if (!transient || attempt === maxAttempts) {
          break;
        }
        await new Promise((r) => setTimeout(r, 300 * attempt));
      }
    }

    return {
      delivered: false,
      acceptedBySmtp: false,
      deliveryStatus: "failed",
      channel: "smtp",
      error: lastError || "SMTP delivery failed.",
    };
  }

  // Never log OTP codes, passwords, or secret links
  return {
    delivered: false,
    acceptedBySmtp: false,
    deliveryStatus: "unconfigured",
    channel: "unconfigured",
  };
}

export function getActiveEmailChannel(): "resend" | "smtp" | "unconfigured" {
  const snap = getSmtpConfigSnapshot();
  if (snap.resendConfigured) return "resend";
  if (snap.configured) return "smtp";
  return "unconfigured";
}

export async function sendTemplatedEmail<K extends EmailTemplateKey>(params: {
  to: string | string[];
  template: K;
  payload: EmailTemplatePayloadMap[K];
  replyTo?: string;
  attachments?: EmailAttachmentInput[];
  idempotencyKey?: string;
}): Promise<EmailSendResult> {
  const rendered = renderEmailTemplate(params.template, params.payload);
  return sendTransactionalEmail({
    to: params.to,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
    replyTo: params.replyTo,
    attachments: params.attachments,
    idempotencyKey: params.idempotencyKey,
  });
}

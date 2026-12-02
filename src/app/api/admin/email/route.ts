import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/http";
import {
  getSmtpConfigSnapshot,
  sendTemplatedEmail,
  verifySmtpConnection,
} from "@/lib/mailer";
import { checkRateLimit } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";
import { getClientIp, getUserAgent, sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

const adminEmailSchema = z.discriminatedUnion("template", [
  z.object({
    to: z.string().trim().toLowerCase().email().max(255),
    template: z.literal("general_notification"),
    payload: z.object({
      fullName: z.string().trim().max(150).optional(),
      title: z.string().trim().min(3).max(160),
      categoryLabel: z.string().trim().max(80).optional(),
      message: z.string().trim().min(5).max(3000),
      ctaLabel: z.string().trim().max(60).optional(),
      portalPath: z.string().trim().max(200).optional(),
    }),
  }),
  z.object({
    to: z.string().trim().toLowerCase().email().max(255),
    template: z.literal("employee_registration"),
    payload: z.object({
      fullName: z.string().trim().min(2).max(150),
      roleName: z.string().trim().min(2).max(80),
      department: z.string().trim().max(80).optional(),
      portalPath: z.string().trim().max(200).optional(),
    }),
  }),
  z.object({
    to: z.string().trim().toLowerCase().email().max(255),
    template: z.literal("invoice_notification"),
    payload: z.object({
      fullName: z.string().trim().max(150).optional(),
      invoiceNumber: z.string().trim().min(2).max(80),
      projectTitle: z.string().trim().min(2).max(200),
      amountFormatted: z.string().trim().min(1).max(60),
      statusLabel: z.string().trim().min(2).max(60),
      dueDate: z.string().trim().max(60).optional(),
      portalPath: z.string().trim().max(200).optional(),
    }),
  }),
  z.object({
    to: z.string().trim().toLowerCase().email().max(255),
    template: z.literal("payment_confirmation"),
    payload: z.object({
      fullName: z.string().trim().max(150).optional(),
      receiptNumber: z.string().trim().min(2).max(80),
      bookingCode: z.string().trim().min(2).max(80),
      projectTitle: z.string().trim().min(2).max(200),
      amountFormatted: z.string().trim().min(1).max(60),
      paymentStatus: z.string().trim().min(2).max(60),
      portalPath: z.string().trim().max(200).optional(),
    }),
  }),
]);

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;

  const verify = request.nextUrl.searchParams.get("verify") === "true";
  const snapshot = getSmtpConfigSnapshot();

  // Never return SMTP_PASS or raw secret material
  const safeConfig = {
    configured: snapshot.configured,
    host: snapshot.host,
    port: snapshot.port,
    secure: snapshot.secure,
    userConfigured: snapshot.userConfigured,
    passConfigured: snapshot.passConfigured,
    from: snapshot.from,
    resendConfigured: snapshot.resendConfigured,
  };

  if (!verify) {
    return jsonNoStore({ smtp: safeConfig });
  }

  const verification = await verifySmtpConnection();
  await logSecurityEvent({
    eventType: "admin_smtp_verified",
    severity: verification.ok ? "info" : "warning",
    actorUserId: authCheck.auth.user.id,
    actorEmail: authCheck.auth.user.email,
    targetResource: "smtp",
    ipAddress: getClientIp(request),
    userAgent: getUserAgent(request),
    status: verification.ok ? "success" : "failure",
    metadata: { host: verification.host, port: verification.port, secure: verification.secure },
  });

  return jsonNoStore({ smtp: safeConfig, verification });
}

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  const rl = await checkRateLimit(`admin:email:${auth.user.id}`, 20, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Too many admin email requests. Please wait before retrying." }, 429);
  }

  const parsed = await parseJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const validated = adminEmailSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonNoStore(
      { error: validated.error.issues[0]?.message || "Invalid email dispatch request." },
      422
    );
  }

  const { to, template, payload } = validated.data;
  const result = await sendTemplatedEmail({
    to,
    template,
    payload:
      template === "general_notification"
        ? {
            ...payload,
            title: sanitizeText(payload.title, 160),
            message: sanitizeText(payload.message, 3000),
          }
        : (payload as never),
  });

  await logSecurityEvent({
    eventType: "admin_email_dispatched",
    severity: "info",
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    targetResource: "mailer",
    ipAddress: ip,
    userAgent: ua,
    status: result.acceptedBySmtp || result.delivered ? "success" : "failure",
    metadata: {
      template,
      channel: result.channel,
      deliveryStatus: result.deliveryStatus,
      messageId: result.messageId,
    },
  });

  return jsonNoStore(
    {
      dispatched: result.delivered,
      acceptedBySmtp: result.acceptedBySmtp,
      deliveryStatus: result.deliveryStatus,
      channel: result.channel,
      messageId: result.messageId,
      error: result.error,
    },
    result.delivered ? 200 : 502
  );
}

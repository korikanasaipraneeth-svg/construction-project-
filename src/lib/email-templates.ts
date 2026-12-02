if (typeof window !== "undefined") {
  throw new Error("src/lib/email-templates.ts is server-only.");
}

export type EmailTemplateKey =
  | "welcome"
  | "employee_registration"
  | "email_verification"
  | "otp_verification"
  | "password_reset"
  | "account_security"
  | "project_notification"
  | "invoice_notification"
  | "payment_confirmation"
  | "general_notification";

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export interface EmailTemplatePayloadMap {
  welcome: {
    fullName: string;
    accountType: "customer" | "vendor" | "staff";
    portalPath?: string;
  };
  employee_registration: {
    fullName: string;
    roleName: string;
    department?: string;
    portalPath?: string;
  };
  email_verification: {
    fullName?: string;
    otpCode: string;
    expiresMinutes?: number;
  };
  otp_verification: {
    fullName?: string;
    otpCode: string;
    expiresMinutes?: number;
    purposeLabel?: string;
  };
  password_reset: {
    otpCode: string;
    expiresSeconds?: number;
  };
  account_security: {
    fullName?: string;
    eventTitle: string;
    summary: string;
    actionTime?: string;
    ipAddress?: string;
  };
  project_notification: {
    fullName?: string;
    projectTitle: string;
    referenceCode?: string;
    statusLabel: string;
    summary: string;
    portalPath?: string;
  };
  invoice_notification: {
    fullName?: string;
    invoiceNumber: string;
    projectTitle: string;
    amountFormatted: string;
    statusLabel: string;
    dueDate?: string;
    portalPath?: string;
  };
  payment_confirmation: {
    fullName?: string;
    receiptNumber: string;
    bookingCode: string;
    projectTitle: string;
    amountFormatted: string;
    paymentStatus: string;
    portalPath?: string;
  };
  general_notification: {
    fullName?: string;
    title: string;
    categoryLabel?: string;
    message: string;
    ctaLabel?: string;
    portalPath?: string;
  };
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getAppBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

function resolveSafeActionUrl(pathOrUrl?: string): string | null {
  if (!pathOrUrl) return null;
  const trimmed = pathOrUrl.trim();
  if (trimmed.startsWith("/")) {
    return `${getAppBaseUrl()}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function wrapBrandedLayout(params: {
  preheader: string;
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string | null;
  footnote?: string;
}): string {
  const safePreheader = escapeHtml(params.preheader);
  const safeEyebrow = escapeHtml(params.eyebrow);
  const safeHeading = escapeHtml(params.heading);
  const safeFootnote = escapeHtml(
    params.footnote ||
      "This is an automated transactional communication from Anuradha Construction. Please do not share verification codes or security credentials with anyone."
  );

  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<tr>
          <td style="padding: 8px 32px 24px 32px;">
            <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background-color:#D4A72C;color:#0B1F3A;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:8px;">
              ${escapeHtml(params.ctaLabel)}
            </a>
          </td>
        </tr>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeHeading}</title>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:Arial,Helvetica,sans-serif;color:#0F172A;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${safePreheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F1F5F9;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background-color:#0B1F3A;padding:24px 32px;border-bottom:3px solid #D4A72C;">
              <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D4A72C;font-weight:700;">
                ANURADHA CONSTRUCTION
              </div>
              <div style="font-size:13px;color:#CBD5E1;margin-top:4px;">
                Luxury Estates &amp; Architectural Engineering Portal
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 12px 32px;">
              <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#C2410C;font-weight:700;margin-bottom:8px;">
                ${safeEyebrow}
              </div>
              <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;color:#0B1F3A;font-weight:700;">
                ${safeHeading}
              </h1>
              <div style="font-size:15px;line-height:1.65;color:#334155;">
                ${params.bodyHtml}
              </div>
            </td>
          </tr>
          ${ctaBlock}
          <tr>
            <td style="background-color:#F8FAFC;padding:20px 32px;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 8px 0;font-size:12px;line-height:1.5;color:#64748B;">
                ${safeFootnote}
              </p>
              <p style="margin:0;font-size:11px;color:#94A3B8;">
                Anuradha Construction Real Estate Marketplace &middot; Hyderabad, India
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderOtpCard(code: string, validityNote: string): string {
  return `<div style="margin:20px 0;padding:18px 20px;background-color:#F8FAFC;border:1px solid #CBD5E1;border-left:4px solid #D4A72C;border-radius:10px;text-align:center;">
    <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#64748B;margin-bottom:8px;">
      One-Time Verification Code
    </div>
    <div style="font-family:'Courier New',Courier,monospace;font-size:30px;font-weight:700;letter-spacing:6px;color:#0B1F3A;">
      ${escapeHtml(code)}
    </div>
    <div style="font-size:12px;color:#64748B;margin-top:8px;">
      ${escapeHtml(validityNote)}
    </div>
  </div>`;
}

export function renderEmailTemplate<K extends EmailTemplateKey>(
  template: K,
  payload: EmailTemplatePayloadMap[K]
): RenderedEmailTemplate {
  switch (template) {
    case "welcome": {
      const p = payload as EmailTemplatePayloadMap["welcome"];
      const ctaUrl = resolveSafeActionUrl(p.portalPath || "/login");
      const roleDesc =
        p.accountType === "vendor"
          ? "Partner / Vendor B2B Account"
          : p.accountType === "staff"
          ? "Enterprise Staff Account"
          : "Private Client & Buyer Account";
      return {
        subject: "Welcome to Anuradha Construction — Your Portal Access Is Active",
        html: wrapBrandedLayout({
          preheader: `Welcome ${p.fullName} — your Anuradha Construction account is verified.`,
          eyebrow: "Onboarding Complete",
          heading: `Welcome, ${p.fullName}`,
          bodyHtml: `<p style="margin:0 0 12px 0;">Your <strong>${escapeHtml(
            roleDesc
          )}</strong> on the Anuradha Construction Portal has been verified and activated.</p>
          <p style="margin:0;">You can now sign in to manage architectural consultations, documents, and estate workflows.</p>`,
          ctaLabel: "Open Anuradha Portal",
          ctaUrl,
        }),
        text: `Welcome, ${p.fullName}.\n\nYour ${roleDesc} on the Anuradha Construction Portal is verified and active.\nSign in at: ${ctaUrl || getAppBaseUrl()}`,
      };
    }

    case "employee_registration": {
      const p = payload as EmailTemplatePayloadMap["employee_registration"];
      const ctaUrl = resolveSafeActionUrl(p.portalPath || "/login");
      const dept = p.department ? ` (${p.department})` : "";
      return {
        subject: `Anuradha Construction — Staff Registration Confirmed (${p.roleName})`,
        html: wrapBrandedLayout({
          preheader: `Staff onboarding confirmed for ${p.fullName}.`,
          eyebrow: "Staff & Employee Onboarding",
          heading: "Employee Registration Confirmed",
          bodyHtml: `<p style="margin:0 0 12px 0;">Hello <strong>${escapeHtml(
            p.fullName
          )}</strong>,</p>
          <p style="margin:0 0 12px 0;">Your internal workspace credentials have been provisioned with role <strong>${escapeHtml(
            p.roleName
          )}${escapeHtml(dept)}</strong>.</p>
          <p style="margin:0;">Please complete your first sign-in using your assigned work email and enable email MFA in Profile &amp; Security.</p>`,
          ctaLabel: "Sign In to Workspace",
          ctaUrl,
        }),
        text: `Hello ${p.fullName},\n\nYour Anuradha Construction employee account has been provisioned with role: ${p.roleName}${dept}.\nSign in at: ${ctaUrl || getAppBaseUrl()}`,
      };
    }

    case "email_verification": {
      const p = payload as EmailTemplatePayloadMap["email_verification"];
      const mins = p.expiresMinutes ?? 10;
      const greeting = p.fullName ? `Hello ${escapeHtml(p.fullName)},` : "Hello,";
      return {
        subject: "Anuradha Construction — Verify Your Email Address",
        html: wrapBrandedLayout({
          preheader: `Your 6-digit email verification code expires in ${mins} minutes.`,
          eyebrow: "Email Verification",
          heading: "Confirm Your Email Address",
          bodyHtml: `<p style="margin:0 0 12px 0;">${greeting}</p>
          <p style="margin:0;">Use the single-use verification code below to confirm your email address on the Anuradha Construction Portal:</p>
          ${renderOtpCard(p.otpCode, `Valid for ${mins} minutes · Single-use only`)}`,
        }),
        text: `${p.fullName ? `Hello ${p.fullName},\n\n` : ""}Your Anuradha Construction email verification code is: ${p.otpCode}\nIt expires in ${mins} minutes and can only be used once.`,
      };
    }

    case "otp_verification": {
      const p = payload as EmailTemplatePayloadMap["otp_verification"];
      const mins = p.expiresMinutes ?? 3;
      const label = p.purposeLabel || "Multi-Factor Sign-In Verification";
      return {
        subject: "Anuradha Construction — Sign-In Verification Code (MFA)",
        html: wrapBrandedLayout({
          preheader: `Your 6-digit verification code expires in ${mins} minutes.`,
          eyebrow: label,
          heading: "Verify Your Sign-In",
          bodyHtml: `<p style="margin:0 0 12px 0;">${
            p.fullName ? `Hello ${escapeHtml(p.fullName)},` : "Hello,"
          }</p>
          <p style="margin:0;">Enter the 6-digit Multi-Factor Authentication code below to complete your sign-in:</p>
          ${renderOtpCard(p.otpCode, `Expires in ${mins} minutes · Do not share this code`)}
          <p style="margin:0;font-size:13px;color:#64748B;">If you did not attempt to sign in, please reset your password immediately.</p>`,
        }),
        text: `Your Anuradha Construction 6-digit MFA login verification code is ${p.otpCode}. It expires in ${mins} minutes.`,
      };
    }

    case "password_reset": {
      const p = payload as EmailTemplatePayloadMap["password_reset"];
      const secs = p.expiresSeconds ?? 60;
      return {
        subject: "Anuradha Construction — Password Recovery OTP",
        html: wrapBrandedLayout({
          preheader: `Your single-use password reset code expires in ${secs} seconds.`,
          eyebrow: "Password Recovery",
          heading: "Reset Your Account Password",
          bodyHtml: `<p style="margin:0;">A password recovery request was initiated for your Anuradha Construction account. Enter the single-use code below to proceed:</p>
          ${renderOtpCard(p.otpCode, `Expires in ${secs} seconds · Single-use only`)}
          <p style="margin:0;font-size:13px;color:#64748B;">If you did not request a password reset, you can safely ignore this message.</p>`,
        }),
        text: `Your 6-digit password reset OTP is ${p.otpCode}. It expires in ${secs} seconds and can only be used once.`,
      };
    }

    case "account_security": {
      const p = payload as EmailTemplatePayloadMap["account_security"];
      const ctaUrl = resolveSafeActionUrl("/login");
      const metaParts = [
        p.actionTime ? `<li><strong>Timestamp:</strong> ${escapeHtml(p.actionTime)}</li>` : "",
        p.ipAddress ? `<li><strong>Request IP:</strong> ${escapeHtml(p.ipAddress)}</li>` : "",
      ]
        .filter(Boolean)
        .join("");
      return {
        subject: `Anuradha Construction Security Alert — ${p.eventTitle}`,
        html: wrapBrandedLayout({
          preheader: p.summary,
          eyebrow: "Security Notice",
          heading: p.eventTitle,
          bodyHtml: `<p style="margin:0 0 12px 0;">${
            p.fullName ? `Hello ${escapeHtml(p.fullName)},` : "Hello,"
          }</p>
          <p style="margin:0 0 12px 0;">${escapeHtml(p.summary)}</p>
          ${metaParts ? `<ul style="margin:12px 0;padding-left:18px;font-size:13px;color:#475569;">${metaParts}</ul>` : ""}
          <p style="margin:0;font-size:13px;color:#64748B;">If this activity was not authorized by you, contact Anuradha Construction security immediately.</p>`,
          ctaLabel: "Review Account Security",
          ctaUrl,
        }),
        text: `Anuradha Construction Security Alert: ${p.eventTitle}\n\n${p.summary}${p.actionTime ? `\nTimestamp: ${p.actionTime}` : ""}${p.ipAddress ? `\nIP: ${p.ipAddress}` : ""}`,
      };
    }

    case "project_notification": {
      const p = payload as EmailTemplatePayloadMap["project_notification"];
      const ctaUrl = resolveSafeActionUrl(p.portalPath || "/portal");
      return {
        subject: `Anuradha Construction — ${p.projectTitle} (${p.statusLabel})`,
        html: wrapBrandedLayout({
          preheader: `${p.projectTitle}: ${p.statusLabel}`,
          eyebrow: "Project & Property Update",
          heading: p.projectTitle,
          bodyHtml: `<p style="margin:0 0 12px 0;">${
            p.fullName ? `Hello ${escapeHtml(p.fullName)},` : "Hello,"
          }</p>
          <p style="margin:0 0 12px 0;"><strong>Status:</strong> ${escapeHtml(p.statusLabel)}${
            p.referenceCode ? ` &middot; <strong>Ref:</strong> ${escapeHtml(p.referenceCode)}` : ""
          }</p>
          <p style="margin:0;">${escapeHtml(p.summary)}</p>`,
          ctaLabel: "View in Portal",
          ctaUrl,
        }),
        text: `${p.projectTitle} (${p.statusLabel})${p.referenceCode ? ` [Ref: ${p.referenceCode}]` : ""}\n\n${p.summary}\n${ctaUrl ? `\nPortal: ${ctaUrl}` : ""}`,
      };
    }

    case "invoice_notification": {
      const p = payload as EmailTemplatePayloadMap["invoice_notification"];
      const ctaUrl = resolveSafeActionUrl(p.portalPath || "/dashboard/user/bookings");
      return {
        subject: `Anuradha Construction — Invoice ${p.invoiceNumber} (${p.statusLabel})`,
        html: wrapBrandedLayout({
          preheader: `Invoice ${p.invoiceNumber} for ${p.projectTitle}: ${p.amountFormatted}`,
          eyebrow: "Billing & Booking Invoice",
          heading: `Invoice ${p.invoiceNumber}`,
          bodyHtml: `<p style="margin:0 0 12px 0;">${
            p.fullName ? `Hello ${escapeHtml(p.fullName)},` : "Hello,"
          }</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="margin:12px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-size:14px;">
            <tr><td><strong>Project</strong></td><td align="right">${escapeHtml(p.projectTitle)}</td></tr>
            <tr><td><strong>Invoice / Booking Ref</strong></td><td align="right">${escapeHtml(p.invoiceNumber)}</td></tr>
            <tr><td><strong>Amount</strong></td><td align="right"><strong>${escapeHtml(p.amountFormatted)}</strong></td></tr>
            <tr><td><strong>Status</strong></td><td align="right">${escapeHtml(p.statusLabel)}</td></tr>
            ${p.dueDate ? `<tr><td><strong>Due Date</strong></td><td align="right">${escapeHtml(p.dueDate)}</td></tr>` : ""}
          </table>`,
          ctaLabel: "View Booking & Invoice",
          ctaUrl,
        }),
        text: `Invoice ${p.invoiceNumber}\nProject: ${p.projectTitle}\nAmount: ${p.amountFormatted}\nStatus: ${p.statusLabel}${p.dueDate ? `\nDue Date: ${p.dueDate}` : ""}`,
      };
    }

    case "payment_confirmation": {
      const p = payload as EmailTemplatePayloadMap["payment_confirmation"];
      const ctaUrl = resolveSafeActionUrl(p.portalPath || "/dashboard/user/bookings");
      return {
        subject: `Anuradha Construction — Payment Confirmation (${p.receiptNumber})`,
        html: wrapBrandedLayout({
          preheader: `Payment confirmed for ${p.projectTitle} (Receipt ${p.receiptNumber}).`,
          eyebrow: "Payment Receipt",
          heading: "Payment Confirmed",
          bodyHtml: `<p style="margin:0 0 12px 0;">${
            p.fullName ? `Hello ${escapeHtml(p.fullName)},` : "Hello,"
          }</p>
          <p style="margin:0 0 12px 0;">We have recorded your payment update for <strong>${escapeHtml(
            p.projectTitle
          )}</strong>.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="margin:12px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-size:14px;">
            <tr><td><strong>Receipt Number</strong></td><td align="right">${escapeHtml(p.receiptNumber)}</td></tr>
            <tr><td><strong>Booking Code</strong></td><td align="right">${escapeHtml(p.bookingCode)}</td></tr>
            <tr><td><strong>Amount</strong></td><td align="right"><strong>${escapeHtml(p.amountFormatted)}</strong></td></tr>
            <tr><td><strong>Payment Status</strong></td><td align="right">${escapeHtml(p.paymentStatus)}</td></tr>
          </table>`,
          ctaLabel: "View Payment Details",
          ctaUrl,
        }),
        text: `Payment Confirmed\nReceipt: ${p.receiptNumber}\nBooking: ${p.bookingCode}\nProject: ${p.projectTitle}\nAmount: ${p.amountFormatted}\nStatus: ${p.paymentStatus}`,
      };
    }

    case "general_notification": {
      const p = payload as EmailTemplatePayloadMap["general_notification"];
      const ctaUrl = resolveSafeActionUrl(p.portalPath || "/portal");
      return {
        subject: `Anuradha Construction — ${p.title}`,
        html: wrapBrandedLayout({
          preheader: p.message.slice(0, 120),
          eyebrow: p.categoryLabel || "Portal Notification",
          heading: p.title,
          bodyHtml: `<p style="margin:0 0 12px 0;">${
            p.fullName ? `Hello ${escapeHtml(p.fullName)},` : "Hello,"
          }</p>
          <p style="margin:0;">${escapeHtml(p.message)}</p>`,
          ctaLabel: p.ctaLabel || "Open Portal",
          ctaUrl,
        }),
        text: `${p.title}\n\n${p.message}${ctaUrl ? `\n\nOpen Portal: ${ctaUrl}` : ""}`,
      };
    }
  }
}

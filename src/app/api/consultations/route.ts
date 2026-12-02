import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { getAuthContext, requireAuth, verifyCsrfForMutation } from "@/lib/auth";
import { parseJsonBody, jsonNoStore } from "@/lib/http";
import { consultationCreateSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp, getUserAgent, sanitizeText, validateOrigin } from "@/lib/security";
import { logSecurityEvent } from "@/lib/audit";
import { sendTemplatedEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  try {
    const canReadAll = auth.user.permissions.includes("consultations:read_all");
    const statusFilter = sanitizeText(request.nextUrl.searchParams.get("status") || "", 24);
    const search = sanitizeText(request.nextUrl.searchParams.get("q") || "", 120);

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!canReadAll) {
      params.push(auth.user.id);
      conditions.push(`c.user_id = $${params.length}`);
    }

    if (statusFilter && statusFilter !== "all") {
      params.push(statusFilter);
      conditions.push(`c.status = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(c.reference_code ILIKE $${params.length} OR c.project_name ILIKE $${params.length} OR c.name ILIKE $${params.length} OR c.email ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const res = await query(
      `SELECT c.id, c.reference_code, c.user_id, c.name, c.email, c.phone, c.project_id,
              c.project_name, c.consultation_type, c.message, c.status,
              c.assigned_advisor_id, c.created_at, c.updated_at
       FROM consultations c
       ${whereClause}
       ORDER BY c.created_at DESC
       LIMIT 100`,
      params
    );

    return jsonNoStore({ consultations: res.rows });
  } catch (err) {
    console.error("[api/consultations GET] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to retrieve consultations." }, 500);
  }
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  if (!validateOrigin(request)) {
    return jsonNoStore({ error: "Forbidden request origin." }, 403);
  }

  const rl = await checkRateLimit(`consult:create:${ip}`, 10, 900);
  if (!rl.allowed) {
    await logSecurityEvent({
      eventType: "rate_limit_exceeded",
      severity: "warning",
      targetResource: "/api/consultations",
      ipAddress: ip,
      userAgent: ua,
      status: "blocked",
    });
    return jsonNoStore(
      { error: "Too many consultation requests. Please wait before trying again." },
      429
    );
  }

  const auth = await getAuthContext(request);
  if (auth && !verifyCsrfForMutation(request, auth.csrfToken)) {
    return jsonNoStore({ error: "Invalid or missing CSRF token." }, 403);
  }

  const parsedBody = await parseJsonBody(request, 16 * 1024);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = consultationCreateSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonNoStore(
      {
        error: validated.error.issues[0]?.message || "Invalid consultation request data.",
        issues: validated.error.issues,
      },
      422
    );
  }

  const input = validated.data;
  const referenceCode = `AC-${new Date().getFullYear()}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

  try {
    const created = await withTransaction(async (client) => {
      // Prevent duplicate consultation spam within 2 minutes for same email + project + type
      const dupCheck = await client.query<{ id: string; reference_code: string }>(
        `SELECT id, reference_code
         FROM consultations
         WHERE LOWER(email) = LOWER($1)
           AND LOWER(project_name) = LOWER($2)
           AND consultation_type = $3
           AND created_at > NOW() - INTERVAL '2 minutes'
         LIMIT 1`,
        [input.email, sanitizeText(input.projectName, 200), input.consultationType]
      );
      if (dupCheck.rowCount && dupCheck.rowCount > 0) {
        return { duplicate: true as const, existingRef: dupCheck.rows[0].reference_code };
      }

      const projRes = await client.query<{ id: string }>(
        `SELECT id FROM projects WHERE LOWER(title) = LOWER($1) OR LOWER(slug) = LOWER($1) LIMIT 1`,
        [input.projectName]
      );
      const projectId = projRes.rows[0]?.id || null;

      const insRes = await client.query(
        `INSERT INTO consultations (
          reference_code, user_id, name, email, phone, project_id, project_name, consultation_type, message, status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'new')
        RETURNING id, reference_code, project_name, consultation_type, status, created_at`,
        [
          referenceCode,
          auth?.user.id || null,
          sanitizeText(input.name, 150),
          input.email,
          input.phone ? sanitizeText(input.phone, 30) : null,
          projectId,
          sanitizeText(input.projectName, 200),
          input.consultationType,
          input.message ? sanitizeText(input.message, 2000) : null,
        ]
      );

      if (auth?.user.id) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, type)
           VALUES ($1, $2, $3, 'consultation')`,
          [
            auth.user.id,
            "Consultation Request Logged",
            `Your request (${referenceCode}) for ${input.projectName} has been registered with our architectural desk.`,
          ]
        );
      }

      return { duplicate: false as const, row: insRes.rows[0] };
    });

    if (created.duplicate) {
      await logSecurityEvent({
        eventType: "consultation_duplicate_blocked",
        severity: "info",
        actorUserId: auth?.user.id || null,
        actorEmail: auth?.user.email || input.email,
        targetResource: "consultations",
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
        metadata: { existingRef: created.existingRef },
      });
      return jsonNoStore(
        {
          error: `A consultation request for this project was already submitted recently (Reference: ${created.existingRef}).`,
        },
        409
      );
    }

    await logSecurityEvent({
      eventType: "consultation_created",
      severity: "info",
      actorUserId: auth?.user.id || null,
      actorEmail: auth?.user.email || input.email,
      targetResource: "consultations",
      targetId: created.row.id,
      ipAddress: ip,
      userAgent: ua,
      status: "success",
      metadata: { referenceCode: created.row.reference_code },
    });

    void sendTemplatedEmail({
      to: input.email,
      template: "project_notification",
      payload: {
        fullName: sanitizeText(input.name, 150),
        projectTitle: sanitizeText(input.projectName, 200),
        referenceCode: created.row.reference_code,
        statusLabel: input.consultationType,
        summary: `Your private consultation request (${created.row.reference_code}) has been logged with the Anuradha Construction architectural advisory desk.`,
        portalPath: "/portal",
      },
      idempotencyKey: `consult:${created.row.reference_code}`,
    }).catch(() => {});

    return jsonNoStore(
      {
        message: "Consultation request saved successfully.",
        consultation: created.row,
      },
      201
    );
  } catch (err) {
    console.error("[api/consultations POST] Error:", (err as Error).message);
    return jsonNoStore({ error: "Unable to save consultation request." }, 500);
  }
}

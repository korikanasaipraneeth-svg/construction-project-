import crypto from "node:crypto";
import fs from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { getUploadConfig } from "@/lib/env";
import {
  deleteStoredObject,
  isObjectStorageConfigured,
  putStoredObject,
} from "@/lib/storage";
import {
  detectFileSignature,
  detectVideoSignature,
  getClientIp,
  getUserAgent,
  sanitizeFilename,
} from "@/lib/security";
import { checkRateLimit } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES = new Set([
  "kyc_id",
  "vendor_gst",
  "vendor_cin",
  "architectural_brief",
  "vendor_identity",
  "vendor_license",
  "property_ownership",
  "property_legal",
  "property_approval",
  "property_supporting",
  "property_media",
  "query_attachment",
  "booking_receipt",
  "avatar",
]);

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "documents:read_own" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const canManageAll = auth.user.permissions.includes("documents:manage");
  const res = canManageAll
    ? await query(
        `SELECT d.id, d.user_id, u.email AS owner_email, u.full_name AS owner_name,
                d.original_filename, d.mime_type, d.size_bytes, d.sha256_checksum,
                d.category, d.status, d.created_at
         FROM documents d
         JOIN users u ON u.id = d.user_id
         ORDER BY d.created_at DESC
         LIMIT 100`
      )
    : await query(
        `SELECT id, user_id, original_filename, mime_type, size_bytes, sha256_checksum,
                category, status, created_at
         FROM documents
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 100`,
        [auth.user.id]
      );

  return jsonNoStore({ documents: res.rows });
}

export async function POST(request: NextRequest) {
  const authCheck = await requireAuth(request, { requiredPermission: "documents:upload" });
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;

  const ip = getClientIp(request);
  const ua = getUserAgent(request);

  const rl = await checkRateLimit(`docs:upload:${auth.user.id}`, 20, 900);
  if (!rl.allowed) {
    return jsonNoStore({ error: "Upload rate limit exceeded. Please wait." }, 429);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonNoStore({ error: "Invalid multipart form data." }, 400);
  }

  const file = formData.get("file");
  const category = String(formData.get("category") || "kyc_id");
  const mediaKind = String(formData.get("mediaKind") || "").toUpperCase();
  const isVideoUpload = category === "property_media" && mediaKind === "VIDEO";

  if (!ALLOWED_CATEGORIES.has(category)) {
    return jsonNoStore({ error: "Unsupported document category." }, 422);
  }

  if (isVideoUpload) {
    const isApprovedVendor =
      auth.user.role === "vendor" && auth.user.vendorApprovalStatus === "APPROVED";
    if (!isApprovedVendor) {
      return jsonNoStore(
        { error: "Only approved vendors can upload property walkthrough videos." },
        403
      );
    }
  }

  if (!(file instanceof File)) {
    return jsonNoStore({ error: "A document file is required." }, 422);
  }

  const { storageDir, maxSizeBytes, maxVideoSizeBytes } = getUploadConfig();
  const effectiveMaxBytes = isVideoUpload ? maxVideoSizeBytes : maxSizeBytes;

  if (file.size <= 0 || file.size > effectiveMaxBytes) {
    return jsonNoStore(
      {
        error: `File size must be between 1 byte and ${Math.round(effectiveMaxBytes / (1024 * 1024))} MB.`,
      },
      413
    );
  }

  const useObjectStorage = isObjectStorageConfigured();
  const resolvedRoot = useObjectStorage ? os.tmpdir() : path.resolve(process.cwd(), storageDir);
  if (!useObjectStorage) {
    await fs.mkdir(resolvedRoot, { recursive: true });
  }

  let signature: { mime: string; ext: string } | null = null;
  let totalBytes = 0;
  let checksum = "";
  let targetPath = "";
  let storedFilename = "";

  if (isVideoUpload) {
    const tempFilename = `tmp-${crypto.randomUUID()}.part`;
    const tempPath = path.resolve(resolvedRoot, tempFilename);
    if (!tempPath.startsWith(resolvedRoot + path.sep)) {
      return jsonNoStore({ error: "Invalid storage path." }, 400);
    }

    const hash = crypto.createHash("sha256");
    const headerChunks: Buffer[] = [];
    let headerBytes = 0;
    const reader = file.stream().getReader();
    const writeStream = createWriteStream(tempPath, { flags: "wx" });

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = Buffer.from(value);
        totalBytes += chunk.length;
        if (totalBytes > effectiveMaxBytes) {
          throw new Error("FILE_TOO_LARGE");
        }
        if (headerBytes < 64) {
          const needed = Math.min(chunk.length, 64 - headerBytes);
          headerChunks.push(chunk.subarray(0, needed));
          headerBytes += needed;
        }
        hash.update(chunk);
        if (!writeStream.write(chunk)) {
          await new Promise<void>((resolve, reject) => {
            writeStream.once("drain", resolve);
            writeStream.once("error", reject);
          });
        }
      }
      await new Promise<void>((resolve, reject) => {
        writeStream.end(() => resolve());
        writeStream.once("error", reject);
      });
    } catch (err) {
      writeStream.destroy();
      await fs.unlink(tempPath).catch(() => {});
      if ((err as Error).message === "FILE_TOO_LARGE") {
        return jsonNoStore(
          { error: `Video exceeds maximum allowed size of ${Math.round(effectiveMaxBytes / (1024 * 1024))} MB.` },
          413
        );
      }
      return jsonNoStore({ error: "Video upload interrupted or failed." }, 500);
    }

    if (totalBytes <= 0) {
      await fs.unlink(tempPath).catch(() => {});
      return jsonNoStore({ error: "Uploaded video file is empty." }, 422);
    }

    const headerBuf = Buffer.concat(headerChunks);
    signature = detectVideoSignature(headerBuf);
    if (!signature) {
      await fs.unlink(tempPath).catch(() => {});
      await logSecurityEvent({
        eventType: "insecure_file_upload_blocked",
        severity: "warning",
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        targetResource: "documents",
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
        metadata: { declaredType: file.type, originalFilename: sanitizeFilename(file.name), mediaKind: "VIDEO" },
      });
      return jsonNoStore(
        { error: "Only verified MP4 or WebM video files are permitted." },
        422
      );
    }

    checksum = hash.digest("hex");
    storedFilename = `${crypto.randomUUID()}${signature.ext}`;
    if (useObjectStorage) {
      try {
        await putStoredObject({
          storedFilename,
          body: createReadStream(tempPath),
          contentType: signature.mime,
          contentLength: totalBytes,
        });
      } finally {
        await fs.unlink(tempPath).catch(() => {});
      }
    } else {
      targetPath = path.resolve(resolvedRoot, storedFilename);
      if (!targetPath.startsWith(resolvedRoot + path.sep)) {
        await fs.unlink(tempPath).catch(() => {});
        return jsonNoStore({ error: "Invalid storage path." }, 400);
      }
      await fs.rename(tempPath, targetPath);
    }
  } else {
    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length > effectiveMaxBytes) {
      return jsonNoStore({ error: "File exceeds maximum allowed size." }, 413);
    }

    // Verify magic bytes (never trust client-provided Content-Type or file extension)
    signature = detectFileSignature(buffer);
    if (!signature) {
      await logSecurityEvent({
        eventType: "insecure_file_upload_blocked",
        severity: "warning",
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        targetResource: "documents",
        ipAddress: ip,
        userAgent: ua,
        status: "blocked",
        metadata: { declaredType: file.type, originalFilename: sanitizeFilename(file.name) },
      });
      return jsonNoStore(
        { error: "Only verified PDF, PNG, JPEG, or WEBP files are permitted." },
        422
      );
    }

    storedFilename = `${crypto.randomUUID()}${signature.ext}`;
    await putStoredObject({
      storedFilename,
      body: buffer,
      contentType: signature.mime,
      contentLength: buffer.length,
    });
    totalBytes = buffer.length;
    checksum = crypto.createHash("sha256").update(buffer).digest("hex");
  }

  const safeOriginalName = sanitizeFilename(file.name);

  try {
    const ins = await query(
      `INSERT INTO documents (
        user_id, original_filename, stored_filename, mime_type, size_bytes, sha256_checksum, category, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,'pending_review')
      RETURNING id, original_filename, mime_type, size_bytes, sha256_checksum, category, status, created_at`,
      [
        auth.user.id,
        safeOriginalName,
        storedFilename,
        signature.mime,
        totalBytes,
        checksum,
        category,
      ]
    );

    await logSecurityEvent({
      eventType: "document_uploaded",
      severity: "info",
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      targetResource: "documents",
      targetId: ins.rows[0].id,
      ipAddress: ip,
      userAgent: ua,
      status: "success",
      metadata: { category, mime: signature.mime, sizeBytes: totalBytes, mediaKind: mediaKind || undefined },
    });

    return jsonNoStore({ document: ins.rows[0] }, 201);
  } catch (err) {
    await deleteStoredObject(storedFilename).catch(() => {});
    console.error("[api/documents POST] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to persist document metadata." }, 500);
  }
}

import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getAuthContext } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";
import { sanitizeFilename } from "@/lib/security";
import { getStoredObjectStream, headStoredObject } from "@/lib/storage";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_STATUSES = new Set(["PUBLISHED", "RESERVED", "SOLD", "RENTED"]);

interface MediaRow {
  document_id: string;
  original_filename: string;
  stored_filename: string;
  mime_type: string;
  property_status: string;
  vendor_id: string;
  vendor_approval_status: string;
  vendor_active: boolean;
}

async function authorizeMediaAccess(
  request: NextRequest,
  id: string
): Promise<
  | { ok: true; row: MediaRow; isPubliclyVisible: boolean }
  | { ok: false; response: NextResponse }
> {
  if (!UUID_RE.test(id)) {
    return { ok: false, response: jsonNoStore({ error: "Invalid media identifier." }, 400) };
  }

  const res = await query<MediaRow>(
    `SELECT d.id AS document_id, d.original_filename, d.stored_filename, d.mime_type,
            p.status AS property_status, p.vendor_id,
            vp.approval_status AS vendor_approval_status,
            u.is_active AS vendor_active
     FROM property_media pm
     JOIN properties p ON p.id = pm.property_id
     JOIN users u ON u.id = p.vendor_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     JOIN documents d ON d.id = pm.document_id
     WHERE pm.id = $1 AND p.deleted_at IS NULL
     LIMIT 1`,
    [id]
  );

  if (res.rowCount === 0) {
    return { ok: false, response: jsonNoStore({ error: "Media not found." }, 404) };
  }

  const row = res.rows[0];
  const isPubliclyVisible =
    PUBLIC_STATUSES.has(row.property_status) &&
    row.vendor_approval_status === "APPROVED" &&
    row.vendor_active;

  if (!isPubliclyVisible) {
    const auth = await getAuthContext(request);
    const isAdmin = auth?.user.role === "admin";
    const isOwner = auth?.user.id === row.vendor_id && auth?.user.isActive;
    if (!auth || (!isAdmin && !isOwner)) {
      return { ok: false, response: jsonNoStore({ error: "Forbidden." }, 403) };
    }
  }

  return { ok: true, row, isPubliclyVisible };
}

function parseByteRange(
  rangeHeader: string,
  fileSize: number
): { ok: true; start: number; end: number } | { ok: false } {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return { ok: false };

  const startStr = match[1];
  const endStr = match[2];

  if (!startStr && !endStr) return { ok: false };

  let start: number;
  let end: number;

  if (!startStr) {
    // Suffix range: bytes=-500 (last 500 bytes)
    const suffixLength = Number(endStr);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return { ok: false };
    start = Math.max(fileSize - suffixLength, 0);
    end = fileSize - 1;
  } else {
    start = Number(startStr);
    end = endStr ? Number(endStr) : fileSize - 1;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      start >= fileSize ||
      end < start
    ) {
      return { ok: false };
    }
    end = Math.min(end, fileSize - 1);
  }

  return { ok: true, start, end };
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const authz = await authorizeMediaAccess(request, id);
  if (!authz.ok) return authz.response;

  const meta = await headStoredObject(authz.row.stored_filename);
  if (!meta) return jsonNoStore({ error: "Media file missing from storage." }, 404);

  return new NextResponse(null, {
    status: 200,
    headers: {
      "Content-Type": authz.row.mime_type,
      "Content-Length": String(meta.size),
      "Accept-Ranges": "bytes",
      "Content-Disposition": `inline; filename="${sanitizeFilename(authz.row.original_filename)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": authz.isPubliclyVisible
        ? "public, max-age=3600, no-transform"
        : "no-store, private, no-transform",
    },
  });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const authz = await authorizeMediaAccess(request, id);
  if (!authz.ok) return authz.response;

  const { row, isPubliclyVisible } = authz;
  const meta = await headStoredObject(row.stored_filename);
  if (!meta) {
    return jsonNoStore({ error: "Media file missing from storage." }, 404);
  }

  const fileSize = meta.size;
  const baseHeaders: Record<string, string> = {
    "Content-Type": row.mime_type,
    "Accept-Ranges": "bytes",
    "Content-Disposition": `inline; filename="${sanitizeFilename(row.original_filename)}"`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": isPubliclyVisible
      ? "public, max-age=3600, no-transform"
      : "no-store, private, no-transform",
  };

  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    const parsed = parseByteRange(rangeHeader, fileSize);
    if (!parsed.ok) {
      return new NextResponse(null, {
        status: 416,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes */${fileSize}`,
        },
      });
    }

    const { start, end } = parsed;
    const chunkSize = end - start + 1;
    const stream = await getStoredObjectStream(row.stored_filename, { start, end });
    if (!stream) {
      return jsonNoStore({ error: "Media file missing from storage." }, 404);
    }
    return new NextResponse(stream, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Content-Length": String(chunkSize),
      },
    });
  }

  const stream = await getStoredObjectStream(row.stored_filename);
  if (!stream) {
    return jsonNoStore({ error: "Media file missing from storage." }, 404);
  }
  return new NextResponse(stream, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(fileSize),
    },
  });
}

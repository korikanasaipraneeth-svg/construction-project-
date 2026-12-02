import { NextRequest, NextResponse } from "next/server";

export async function parseJsonBody<T = unknown>(
  request: NextRequest,
  maxBytes = 32 * 1024
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Request payload too large." }, { status: 413 }),
    };
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unable to read request body." }, { status: 400 }),
    };
  }

  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Request payload exceeds size limit." }, { status: 413 }),
    };
  }

  if (!raw.trim()) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Empty request body." }, { status: 400 }),
    };
  }

  try {
    const data = JSON.parse(raw) as T;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Malformed JSON payload." }, { status: 400 }),
    };
  }
}

export function jsonNoStore(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      Pragma: "no-cache",
    },
  });
}

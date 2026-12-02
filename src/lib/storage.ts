import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getUploadConfig } from "./env";

if (typeof window !== "undefined") {
  throw new Error("src/lib/storage.ts is server-only.");
}

declare global {
  // eslint-disable-next-line no-var
  var __anuradhaS3Client: { fingerprint: string; client: S3Client } | undefined;
}

export function getObjectStorageConfig() {
  const bucket = process.env.OBJECT_STORAGE_BUCKET?.trim() || "";
  const accessKeyId = process.env.OBJECT_STORAGE_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.OBJECT_STORAGE_SECRET_ACCESS_KEY?.trim() || "";
  const endpoint = process.env.OBJECT_STORAGE_ENDPOINT?.trim() || "";
  const region = process.env.OBJECT_STORAGE_REGION?.trim() || "auto";
  const prefix = (process.env.OBJECT_STORAGE_PREFIX?.trim() || "uploads").replace(/^\/+|\/+$/g, "");
  const forcePathStyle = process.env.OBJECT_STORAGE_FORCE_PATH_STYLE === "true";

  const configured = Boolean(bucket && accessKeyId && secretAccessKey);
  return {
    configured,
    bucket,
    accessKeyId,
    secretAccessKey,
    endpoint,
    region,
    prefix,
    forcePathStyle,
  };
}

export function isObjectStorageConfigured(): boolean {
  return getObjectStorageConfig().configured;
}

function getS3Client(): { client: S3Client; bucket: string; prefix: string } {
  const cfg = getObjectStorageConfig();
  if (!cfg.configured) {
    throw new Error("Object storage is not configured.");
  }

  const fingerprint = `${cfg.bucket}|${cfg.endpoint}|${cfg.region}|${cfg.accessKeyId}|${cfg.forcePathStyle}`;
  if (!globalThis.__anuradhaS3Client || globalThis.__anuradhaS3Client.fingerprint !== fingerprint) {
    const client = new S3Client({
      region: cfg.region,
      ...(cfg.endpoint ? { endpoint: cfg.endpoint } : {}),
      forcePathStyle: cfg.forcePathStyle,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
    globalThis.__anuradhaS3Client = { fingerprint, client };
  }

  return {
    client: globalThis.__anuradhaS3Client.client,
    bucket: cfg.bucket,
    prefix: cfg.prefix,
  };
}

function getObjectKey(storedFilename: string, prefix: string): string {
  const safeName = path.basename(storedFilename);
  return prefix ? `${prefix}/${safeName}` : safeName;
}

export function resolveLocalStoragePath(storedFilename: string): string | null {
  const { storageDir } = getUploadConfig();
  const resolvedRoot = path.resolve(process.cwd(), storageDir);
  const filePath = path.resolve(resolvedRoot, path.basename(storedFilename));
  if (!filePath.startsWith(resolvedRoot + path.sep)) {
    return null;
  }
  return filePath;
}

function nodeStreamToWebStream(nodeStream: Readable): ReadableStream<Uint8Array> {
  let closed = false;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on("data", (chunk: Buffer | string) => {
        if (closed) return;
        try {
          const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
          controller.enqueue(new Uint8Array(buf));
        } catch {
          closed = true;
          nodeStream.destroy();
        }
      });
      nodeStream.on("end", () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
      nodeStream.on("error", (err) => {
        if (closed) return;
        closed = true;
        try {
          controller.error(err);
        } catch {
          // already closed
        }
      });
    },
    cancel() {
      closed = true;
      nodeStream.destroy();
    },
  });
}

function bodyToWebStream(body: unknown): ReadableStream<Uint8Array> {
  if (body && typeof (body as { transformToWebStream?: () => ReadableStream<Uint8Array> }).transformToWebStream === "function") {
    return (body as { transformToWebStream: () => ReadableStream<Uint8Array> }).transformToWebStream();
  }
  if (body instanceof Readable) {
    return nodeStreamToWebStream(body);
  }
  if (body instanceof Uint8Array || Buffer.isBuffer(body)) {
    const bytes = new Uint8Array(body);
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
  }
  throw new Error("Unsupported S3 response body stream.");
}

export async function putStoredObject(params: {
  storedFilename: string;
  body: Buffer | Readable;
  contentType: string;
  contentLength?: number;
}): Promise<void> {
  if (isObjectStorageConfigured()) {
    const { client, bucket, prefix } = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: getObjectKey(params.storedFilename, prefix),
        Body: params.body,
        ContentType: params.contentType,
        ...(typeof params.contentLength === "number" ? { ContentLength: params.contentLength } : {}),
      })
    );
    return;
  }

  const filePath = resolveLocalStoragePath(params.storedFilename);
  if (!filePath) {
    throw new Error("Invalid storage path.");
  }
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  if (Buffer.isBuffer(params.body)) {
    await fs.writeFile(filePath, params.body, { flag: "wx" });
  } else {
    const chunks: Buffer[] = [];
    for await (const chunk of params.body) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    await fs.writeFile(filePath, Buffer.concat(chunks), { flag: "wx" });
  }
}

export async function readStoredObjectBuffer(storedFilename: string): Promise<Buffer | null> {
  if (isObjectStorageConfigured()) {
    const { client, bucket, prefix } = getS3Client();
    try {
      const res = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: getObjectKey(storedFilename, prefix),
        })
      );
      if (!res.Body) return null;
      const bytes = await res.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch {
      return null;
    }
  }

  const filePath = resolveLocalStoragePath(storedFilename);
  if (!filePath) return null;
  try {
    return await fs.readFile(filePath);
  } catch {
    return null;
  }
}

export async function headStoredObject(storedFilename: string): Promise<{ size: number } | null> {
  if (isObjectStorageConfigured()) {
    const { client, bucket, prefix } = getS3Client();
    try {
      const res = await client.send(
        new HeadObjectCommand({
          Bucket: bucket,
          Key: getObjectKey(storedFilename, prefix),
        })
      );
      if (typeof res.ContentLength !== "number") return null;
      return { size: res.ContentLength };
    } catch {
      return null;
    }
  }

  const filePath = resolveLocalStoragePath(storedFilename);
  if (!filePath) return null;
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) return null;
    return { size: stat.size };
  } catch {
    return null;
  }
}

export async function getStoredObjectStream(
  storedFilename: string,
  range?: { start: number; end: number }
): Promise<ReadableStream<Uint8Array> | null> {
  if (isObjectStorageConfigured()) {
    const { client, bucket, prefix } = getS3Client();
    try {
      const res = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: getObjectKey(storedFilename, prefix),
          ...(range ? { Range: `bytes=${range.start}-${range.end}` } : {}),
        })
      );
      if (!res.Body) return null;
      return bodyToWebStream(res.Body);
    } catch {
      return null;
    }
  }

  const filePath = resolveLocalStoragePath(storedFilename);
  if (!filePath) return null;
  const stream = range
    ? createReadStream(filePath, { start: range.start, end: range.end })
    : createReadStream(filePath);
  return nodeStreamToWebStream(stream);
}

export async function deleteStoredObject(storedFilename: string): Promise<void> {
  if (isObjectStorageConfigured()) {
    const { client, bucket, prefix } = getS3Client();
    await client
      .send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: getObjectKey(storedFilename, prefix),
        })
      )
      .catch(() => {});
    return;
  }

  const filePath = resolveLocalStoragePath(storedFilename);
  if (filePath) {
    await fs.unlink(filePath).catch(() => {});
  }
}

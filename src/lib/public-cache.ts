import { NextResponse } from "next/server";

interface CachedPropertiesEntry {
  serialized: string;
  expiresAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var __anuradhaPublicPropertiesCache: Map<string, CachedPropertiesEntry> | undefined;
}

const PROPERTIES_CACHE_TTL_MS = 15_000;
const MAX_PROPERTIES_CACHE_ENTRIES = 200;

function getCacheMap(): Map<string, CachedPropertiesEntry> {
  if (!globalThis.__anuradhaPublicPropertiesCache) {
    globalThis.__anuradhaPublicPropertiesCache = new Map();
  }
  return globalThis.__anuradhaPublicPropertiesCache;
}

export function getCachedPropertiesResponse(cacheKey: string): NextResponse | null {
  const map = getCacheMap();
  const entry = map.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    map.delete(cacheKey);
    return null;
  }
  return new NextResponse(entry.serialized, {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      Pragma: "no-cache",
    },
  });
}

export function setCachedPropertiesResponse(cacheKey: string, payload: unknown): NextResponse {
  const map = getCacheMap();
  if (map.size >= MAX_PROPERTIES_CACHE_ENTRIES) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
  const serialized = JSON.stringify(payload);
  map.set(cacheKey, {
    serialized,
    expiresAt: Date.now() + PROPERTIES_CACHE_TTL_MS,
  });
  return new NextResponse(serialized, {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      Pragma: "no-cache",
    },
  });
}

export function invalidatePublicPropertiesCache(): void {
  if (globalThis.__anuradhaPublicPropertiesCache) {
    globalThis.__anuradhaPublicPropertiesCache.clear();
  }
}

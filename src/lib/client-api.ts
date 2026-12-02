"use client";

export function getCsrfTokenFromCookie(): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";").map((c) => c.trim());
  for (const part of parts) {
    if (part.startsWith("anuradha_csrf=")) {
      return decodeURIComponent(part.slice("anuradha_csrf=".length));
    }
  }
  return null;
}

interface ClientCacheEntry {
  result: { ok: boolean; status: number; data: unknown };
  expiresAt: number;
}

const CLIENT_GET_CACHE_TTL_MS = 10_000;
const clientGetCache = new Map<string, ClientCacheEntry>();
const clientInflight = new Map<string, Promise<{ ok: boolean; status: number; data: unknown }>>();

export function invalidateClientApiCache(prefix?: string): void {
  if (!prefix) {
    clientGetCache.clear();
    return;
  }
  for (const key of clientGetCache.keys()) {
    if (key.startsWith(prefix)) {
      clientGetCache.delete(key);
    }
  }
}

async function performFetch<T>(
  url: string,
  method: string,
  options: RequestInit,
  allowRefreshRetry: boolean
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers = new Headers(options.headers || {});

  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrf = getCsrfTokenFromCookie();
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  } catch {
    return {
      ok: false,
      status: 0,
      data: {
        error: "Unable to reach the server. Please verify the server is running and try again.",
      } as T,
    };
  }

  if (response.status === 401 && allowRefreshRetry && !url.startsWith("/api/auth/")) {
    const refreshHeaders = new Headers();
    const csrf = getCsrfTokenFromCookie();
    if (csrf) refreshHeaders.set("X-CSRF-Token", csrf);

    try {
      const refreshRes = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: refreshHeaders,
        credentials: "include",
      });
      if (refreshRes.ok) {
        return performFetch<T>(url, method, options, false);
      }
    } catch {
      // Ignore refresh network errors and fall through to returning the original 401
    }
  }

  let data: T;
  try {
    data = (await response.json()) as T;
  } catch {
    data = {} as T;
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

export async function apiFetch<T = Record<string, unknown>>(
  url: string,
  options: RequestInit = {},
  allowRefreshRetry = true
): Promise<{ ok: boolean; status: number; data: T }> {
  const method = (options.method || "GET").toUpperCase();
  const isCacheableGet =
    method === "GET" &&
    !options.signal &&
    options.cache !== "no-store" &&
    !url.startsWith("/api/auth/");

  if (!isCacheableGet) {
    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      clientGetCache.clear();
      projectsCachedData = null;
    }
    return performFetch<T>(url, method, options, allowRefreshRetry);
  }

  const cached = clientGetCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result as { ok: boolean; status: number; data: T };
  }

  const existingInflight = clientInflight.get(url);
  if (existingInflight) {
    return existingInflight as Promise<{ ok: boolean; status: number; data: T }>;
  }

  const promise = performFetch<T>(url, method, options, allowRefreshRetry)
    .then((result) => {
      if (result.ok) {
        clientGetCache.set(url, {
          result,
          expiresAt: Date.now() + CLIENT_GET_CACHE_TTL_MS,
        });
      }
      return result;
    })
    .finally(() => {
      clientInflight.delete(url);
    });

  clientInflight.set(url, promise as Promise<{ ok: boolean; status: number; data: unknown }>);
  return promise;
}

let projectsInflight: Promise<{ projects?: unknown[] }> | null = null;
let projectsCachedData: { projects?: unknown[]; expiresAt: number } | null = null;

export async function fetchPublicProjectsCached(): Promise<{ projects?: unknown[] }> {
  const now = Date.now();
  if (projectsCachedData && projectsCachedData.expiresAt > now) {
    return projectsCachedData;
  }
  if (!projectsInflight) {
    projectsInflight = fetch("/api/projects", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: { projects?: unknown[] }) => {
        if (Array.isArray(data.projects)) {
          projectsCachedData = { projects: data.projects, expiresAt: Date.now() + 30_000 };
        }
        return data;
      })
      .finally(() => {
        projectsInflight = null;
      });
  }
  return projectsInflight;
}

import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { jsonNoStore } from "@/lib/http";
import { sanitizeText } from "@/lib/security";

export const dynamic = "force-dynamic";

interface ProjectsCacheEntry {
  serialized: string;
  freshUntil: number;
  refreshing?: boolean;
}

declare global {
  // eslint-disable-next-line no-var
  var __anuradhaPublicProjectsCache: Map<string, ProjectsCacheEntry> | undefined;
  // eslint-disable-next-line no-var
  var __anuradhaPublicProjectsPrewarmed: boolean | undefined;
}

const PUBLIC_PROJECTS_CACHE_TTL_MS = 30_000;

function jsonFromSerialized(serialized: string): NextResponse {
  return new NextResponse(serialized, {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      Pragma: "no-cache",
    },
  });
}

async function refreshPublicProjectsCache(includeMasterplan: boolean): Promise<ProjectsCacheEntry> {
  if (!globalThis.__anuradhaPublicProjectsCache) {
    globalThis.__anuradhaPublicProjectsCache = new Map();
  }
  const cacheKey = includeMasterplan ? "all:withMasterplan" : "all";

  const [projectsRes, buildingsRes] = await Promise.all([
    query(
      `SELECT id, slug, category, title, tagline, location, units, area, floors, status, badge, image_url AS image, blueprint, highlights
       FROM projects
       ORDER BY display_order ASC`
    ),
    includeMasterplan
      ? query(
          `SELECT id, name, role_label AS role, floors, units, area, status, green_rating AS "greenRating", coords, camera_pos AS "cameraPos"
           FROM masterplan_buildings
           ORDER BY display_order ASC`
        )
      : Promise.resolve(null),
  ]);

  const freshUntil = Date.now() + PUBLIC_PROJECTS_CACHE_TTL_MS;
  const entry: ProjectsCacheEntry = {
    serialized: JSON.stringify({
      projects: projectsRes.rows,
      ...(buildingsRes ? { masterplanBuildings: buildingsRes.rows } : {}),
    }),
    freshUntil,
    refreshing: false,
  };
  globalThis.__anuradhaPublicProjectsCache.set(cacheKey, entry);

  if (includeMasterplan) {
    globalThis.__anuradhaPublicProjectsCache.set("all", {
      serialized: JSON.stringify({ projects: projectsRes.rows }),
      freshUntil,
      refreshing: false,
    });
  }
  return entry;
}

if (
  process.env.NEXT_PHASE !== "phase-production-build" &&
  process.env.npm_lifecycle_event !== "build" &&
  process.env.NODE_ENV !== "test" &&
  !process.env.VITEST &&
  !globalThis.__anuradhaPublicProjectsPrewarmed
) {
  globalThis.__anuradhaPublicProjectsPrewarmed = true;
  void refreshPublicProjectsCache(true).catch(() => {});
}

export async function GET(request: NextRequest) {
  try {
    const category = sanitizeText(request.nextUrl.searchParams.get("category") || "", 64);
    const search = sanitizeText(request.nextUrl.searchParams.get("q") || "", 120);
    const includeMasterplan = request.nextUrl.searchParams.get("includeMasterplan") === "true";

    const isCacheable = !category && !search;
    const cacheKey = includeMasterplan ? "all:withMasterplan" : "all";
    if (isCacheable) {
      if (!globalThis.__anuradhaPublicProjectsCache) {
        globalThis.__anuradhaPublicProjectsCache = new Map();
      }
      const cached = globalThis.__anuradhaPublicProjectsCache.get(cacheKey);
      if (cached) {
        if (Date.now() > cached.freshUntil && !cached.refreshing) {
          cached.refreshing = true;
          void refreshPublicProjectsCache(includeMasterplan).catch(() => {
            cached.refreshing = false;
          });
        }
        return jsonFromSerialized(cached.serialized);
      }
      const populated = await refreshPublicProjectsCache(includeMasterplan);
      return jsonFromSerialized(populated.serialized);
    }

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (category && category !== "All") {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(title ILIKE $${params.length} OR location ILIKE $${params.length} OR tagline ILIKE $${params.length} OR category ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [projectsRes, buildingsRes] = await Promise.all([
      query(
        `SELECT id, slug, category, title, tagline, location, units, area, floors, status, badge, image_url AS image, blueprint, highlights
         FROM projects
         ${whereClause}
         ORDER BY display_order ASC`,
        params
      ),
      includeMasterplan
        ? query(
            `SELECT id, name, role_label AS role, floors, units, area, status, green_rating AS "greenRating", coords, camera_pos AS "cameraPos"
             FROM masterplan_buildings
             ORDER BY display_order ASC`
          )
        : Promise.resolve(null),
    ]);

    const buildings = buildingsRes ? buildingsRes.rows : undefined;

    return jsonNoStore({
      projects: projectsRes.rows,
      ...(buildings ? { masterplanBuildings: buildings } : {}),
    });
  } catch (err) {
    console.error("[api/projects] Error:", (err as Error).message);
    return jsonNoStore({ error: "Failed to load architectural portfolio." }, 500);
  }
}

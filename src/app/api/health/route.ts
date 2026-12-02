import { checkDbHealth } from "@/lib/db";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await checkDbHealth();
  if (!db.ok) {
    return jsonNoStore(
      {
        status: "degraded",
        database: "unreachable",
        timestamp: new Date().toISOString(),
      },
      503
    );
  }

  return jsonNoStore({
    status: "ok",
    database: "connected",
    latencyMs: db.latencyMs,
    timestamp: new Date().toISOString(),
  });
}

import { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";
import { getDatabaseConfig } from "./env";

declare global {
  // eslint-disable-next-line no-var
  var __anuradhaPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __anuradhaPgShutdownHooked: boolean | undefined;
}

function registerGracefulShutdown(pool: Pool) {
  if (globalThis.__anuradhaPgShutdownHooked || typeof process === "undefined" || !process.once) {
    return;
  }
  globalThis.__anuradhaPgShutdownHooked = true;
  const closePool = () => {
    pool.end().catch(() => {});
  };
  process.once("SIGTERM", closePool);
  process.once("SIGINT", closePool);
}

function createPool(): Pool {
  const cfg = getDatabaseConfig();
  if (!cfg.connectionString && !cfg.password) {
    throw new Error("Database credentials are not configured. Set DATABASE_URL or PGPASSWORD.");
  }

  const isBuildPhase =
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.npm_lifecycle_event === "build";
  const isServerRuntime =
    !isBuildPhase && process.env.NODE_ENV !== "test" && !process.env.VITEST;
  const isPersistentServer = isServerRuntime && !cfg.isServerless;

  const pool = new Pool({
    ...(cfg.connectionString
      ? { connectionString: cfg.connectionString }
      : {
          host: cfg.host,
          port: cfg.port,
          database: cfg.database,
          user: cfg.user,
          password: cfg.password,
        }),
    min: isPersistentServer ? Math.min(2, cfg.max) : 0,
    max: cfg.max,
    idleTimeoutMillis: isPersistentServer ? Math.max(cfg.idleTimeoutMillis, 300000) : cfg.idleTimeoutMillis,
    connectionTimeoutMillis: cfg.connectionTimeoutMillis,
    allowExitOnIdle: isBuildPhase || !isPersistentServer,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    ssl: cfg.ssl,
    options: `-c statement_timeout=${cfg.statementTimeoutMs}`,
  });

  pool.on("error", (err) => {
    console.error("[pg-pool] Unexpected idle client error:", err.message);
  });

  registerGracefulShutdown(pool);

  if (isPersistentServer) {
    void pool.query("SELECT 1").catch(() => {});
    const keepAliveTimer = setInterval(() => {
      void pool.query("SELECT 1").catch(() => {});
    }, 25000);
    keepAliveTimer.unref();
  }

  return pool;
}

export function getPool(): Pool {
  if (!globalThis.__anuradhaPgPool) {
    globalThis.__anuradhaPgPool = createPool();
  }
  return globalThis.__anuradhaPgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const pool = getPool();
  return pool.query<T>(text, params);
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback failure when connection already dropped
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function checkDbHealth(): Promise<{ ok: boolean; latencyMs: number }> {
  const start = Date.now();
  try {
    await query("SELECT 1 AS ok");
    return { ok: true, latencyMs: Date.now() - start };
  } catch {
    return { ok: false, latencyMs: Date.now() - start };
  }
}

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Client } = pg;

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const MIGRATIONS_DIR = path.join(process.cwd(), "migrations");

async function runMigrations() {
  const host = process.env.PGHOST || "localhost";
  const port = Number(process.env.PGPORT || "5432");
  const database = process.env.PGDATABASE || "anuradha_construction";
  // DDL migrations run as schema owner/admin user if available, otherwise PGUSER
  const user = process.env.PG_MIGRATION_USER || process.env.PG_ADMIN_USER || "postgres";
  const password = process.env.PG_MIGRATION_PASSWORD ?? undefined;

  const client = new Client({
    host,
    port,
    database,
    user,
    password,
    connectionTimeoutMillis: 5000,
    ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: true } : false,
  });

  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        checksum CHAR(64) NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    const appliedRes = await client.query("SELECT filename, checksum FROM schema_migrations");
    const appliedMap = new Map(appliedRes.rows.map((r) => [r.filename, r.checksum]));

    let appliedCount = 0;

    for (const file of files) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
      const checksum = crypto.createHash("sha256").update(sql).digest("hex");

      if (appliedMap.has(file)) {
        const existingChecksum = appliedMap.get(file);
        if (existingChecksum !== checksum) {
          throw new Error(
            `Migration checksum mismatch for ${file}: expected ${existingChecksum}, got ${checksum}`
          );
        }
        console.log(`[SKIP] ${file} (already applied)`);
        continue;
      }

      console.log(`[APPLY] ${file}...`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)",
          [file, checksum]
        );
        await client.query("COMMIT");
        appliedCount++;
        console.log(`[OK] ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    console.log(`Migrations complete. ${appliedCount} new migration(s) applied.`);
  } finally {
    await client.end();
  }
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});

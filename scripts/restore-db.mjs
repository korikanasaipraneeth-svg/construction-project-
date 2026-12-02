import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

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

const dumpPath = process.argv[2];
const targetDb = process.argv[3] || process.env.PGDATABASE || "anuradha_construction";

if (!dumpPath || !fs.existsSync(dumpPath)) {
  console.error("Usage: node scripts/restore-db.mjs <path-to-dump-file> [target-db-name]");
  process.exit(1);
}

const shaFile = `${dumpPath}.sha256`;
if (fs.existsSync(shaFile)) {
  const expected = fs.readFileSync(shaFile, "utf8").trim().split(/\s+/)[0];
  const actual = crypto.createHash("sha256").update(fs.readFileSync(dumpPath)).digest("hex");
  if (expected !== actual) {
    console.error("Backup integrity check FAILED! SHA-256 mismatch.");
    process.exit(1);
  }
  console.log("Backup SHA-256 checksum verified.");
}

const pgRestore = fs.existsSync("C:\\Program Files\\PostgreSQL\\18\\bin\\pg_restore.exe")
  ? "C:\\Program Files\\PostgreSQL\\18\\bin\\pg_restore.exe"
  : "pg_restore";

execFileSync(
  pgRestore,
  [
    "-U",
    process.env.PG_ADMIN_USER || "postgres",
    "-h",
    process.env.PGHOST || "localhost",
    "-p",
    process.env.PGPORT || "5432",
    "--clean",
    "--if-exists",
    "-d",
    targetDb,
    dumpPath,
  ],
  { stdio: "inherit" }
);

console.log(`Database '${targetDb}' restored from ${dumpPath}`);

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

function findPgDump() {
  const candidates = [
    process.env.PG_DUMP_PATH,
    "C:\\Program Files\\PostgreSQL\\18\\bin\\pg_dump.exe",
    "C:\\Program Files\\PostgreSQL\\17\\bin\\pg_dump.exe",
    "pg_dump",
  ].filter(Boolean);
  for (const c of candidates) {
    if (c === "pg_dump" || fs.existsSync(c)) return c;
  }
  throw new Error("pg_dump binary not found.");
}

const backupsDir = path.join(process.cwd(), "backups");
fs.mkdirSync(backupsDir, { recursive: true });

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const dbName = process.env.PGDATABASE || "anuradha_construction";
const outFile = path.join(backupsDir, `${dbName}_${timestamp}.dump`);
const pgDump = findPgDump();

execFileSync(
  pgDump,
  [
    "-U",
    process.env.PG_ADMIN_USER || "postgres",
    "-h",
    process.env.PGHOST || "localhost",
    "-p",
    process.env.PGPORT || "5432",
    "-Fc",
    "-Z",
    "6",
    "-f",
    outFile,
    dbName,
  ],
  { stdio: "inherit" }
);

const hash = crypto.createHash("sha256").update(fs.readFileSync(outFile)).digest("hex");
fs.writeFileSync(`${outFile}.sha256`, `${hash}  ${path.basename(outFile)}\n`);
console.log(`Backup created: ${outFile}`);
console.log(`SHA-256: ${hash}`);

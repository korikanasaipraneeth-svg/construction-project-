import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const ENV_PATH = path.join(ROOT, ".env.local");

function findPsql() {
  const candidates = [
    process.env.PSQL_PATH,
    "C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe",
    "C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe",
    "C:\\Program Files\\PostgreSQL\\16\\bin\\psql.exe",
    "psql",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (candidate === "psql" || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error("psql binary not found. Set PSQL_PATH or install PostgreSQL.");
}

function parseEnvFile(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    map[key] = val;
  }
  return map;
}

const existingEnv = parseEnvFile(ENV_PATH);
const pgHost = existingEnv.PGHOST || "localhost";
const pgPort = existingEnv.PGPORT || "5432";
const pgDatabase = existingEnv.PGDATABASE || "anuradha_construction";
const pgUser = existingEnv.PGUSER || "anuradha_app";
const pgPass =
  existingEnv.PGPASSWORD && existingEnv.PGPASSWORD !== "CHANGE_ME_STRONG_PASSWORD"
    ? existingEnv.PGPASSWORD
    : crypto.randomBytes(24).toString("hex");
const authSecret = existingEnv.AUTH_SECRET || crypto.randomBytes(32).toString("hex");
const otpSecret = existingEnv.OTP_HMAC_SECRET || crypto.randomBytes(32).toString("hex");
const csrfSecret = existingEnv.CSRF_SECRET || crypto.randomBytes(32).toString("hex");

const psql = findPsql();
const adminUser = process.env.PG_ADMIN_USER || "postgres";

const roleExists = execFileSync(
  psql,
  ["-U", adminUser, "-h", pgHost, "-p", pgPort, "-tAc", `SELECT 1 FROM pg_roles WHERE rolname='${pgUser}'`],
  { encoding: "utf8" }
).trim();

if (roleExists !== "1") {
  execFileSync(psql, [
    "-U",
    adminUser,
    "-h",
    pgHost,
    "-p",
    pgPort,
    "-c",
    `CREATE ROLE "${pgUser}" WITH LOGIN PASSWORD '${pgPass}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;`,
  ]);
} else {
  execFileSync(psql, [
    "-U",
    adminUser,
    "-h",
    pgHost,
    "-p",
    pgPort,
    "-c",
    `ALTER ROLE "${pgUser}" WITH PASSWORD '${pgPass}';`,
  ]);
}

const dbExists = execFileSync(
  psql,
  ["-U", adminUser, "-h", pgHost, "-p", pgPort, "-tAc", `SELECT 1 FROM pg_database WHERE datname='${pgDatabase}'`],
  { encoding: "utf8" }
).trim();

if (dbExists !== "1") {
  execFileSync(psql, [
    "-U",
    adminUser,
    "-h",
    pgHost,
    "-p",
    pgPort,
    "-c",
    `CREATE DATABASE "${pgDatabase}" OWNER "${adminUser}" ENCODING 'UTF8';`,
  ]);
}

execFileSync(psql, [
  "-U",
  adminUser,
  "-h",
  pgHost,
  "-p",
  pgPort,
  "-d",
  pgDatabase,
  "-c",
  `REVOKE ALL ON DATABASE "${pgDatabase}" FROM PUBLIC;
   GRANT CONNECT ON DATABASE "${pgDatabase}" TO "${pgUser}";
   GRANT USAGE ON SCHEMA public TO "${pgUser}";`,
]);

const envLines = [
  `DATABASE_URL=postgresql://${pgUser}:${pgPass}@${pgHost}:${pgPort}/${pgDatabase}`,
  `PGHOST=${pgHost}`,
  `PGPORT=${pgPort}`,
  `PGDATABASE=${pgDatabase}`,
  `PGUSER=${pgUser}`,
  `PGPASSWORD=${pgPass}`,
  `PGSSLMODE=${existingEnv.PGSSLMODE || "disable"}`,
  `PG_POOL_MAX=${existingEnv.PG_POOL_MAX || "20"}`,
  `PG_IDLE_TIMEOUT_MS=${existingEnv.PG_IDLE_TIMEOUT_MS || "30000"}`,
  `PG_CONNECTION_TIMEOUT_MS=${existingEnv.PG_CONNECTION_TIMEOUT_MS || "5000"}`,
  `PG_STATEMENT_TIMEOUT_MS=${existingEnv.PG_STATEMENT_TIMEOUT_MS || "10000"}`,
  `AUTH_SECRET=${authSecret}`,
  `OTP_HMAC_SECRET=${otpSecret}`,
  `CSRF_SECRET=${csrfSecret}`,
  `NEXT_PUBLIC_APP_URL=${existingEnv.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}`,
  `ALLOWED_ORIGINS=${existingEnv.ALLOWED_ORIGINS || "http://localhost:3000,http://localhost:3001"}`,
  `COOKIE_SECURE=${existingEnv.COOKIE_SECURE || "false"}`,
  `RESEND_API_KEY=${existingEnv.RESEND_API_KEY || ""}`,
  `EMAIL_FROM=${existingEnv.EMAIL_FROM || "security@anuradhaconstruction.com"}`,
  `SMTP_HOST=${existingEnv.SMTP_HOST || ""}`,
  `SMTP_PORT=${existingEnv.SMTP_PORT || "587"}`,
  `SMTP_USER=${existingEnv.SMTP_USER || ""}`,
  `SMTP_PASS=${existingEnv.SMTP_PASS || ""}`,
  `UPLOAD_STORAGE_DIR=${existingEnv.UPLOAD_STORAGE_DIR || "./storage/uploads"}`,
  `MAX_UPLOAD_SIZE_BYTES=${existingEnv.MAX_UPLOAD_SIZE_BYTES || "5242880"}`,
];

fs.writeFileSync(ENV_PATH, envLines.join("\n") + "\n", { mode: 0o600 });
console.log(`Database '${pgDatabase}' and role '${pgUser}' are ready. Configuration saved to .env.local.`);

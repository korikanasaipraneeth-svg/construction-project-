function requireEnv(name: string, minLength = 1): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    throw new Error(`Environment variable ${name} must be at least ${minLength} characters.`);
  }
  return trimmed;
}

export function getDatabaseConfig() {
  const connectionString = process.env.DATABASE_URL?.trim();
  const sslMode = (process.env.PGSSLMODE?.trim() || "disable").toLowerCase();
  const isServerless = process.env.VERCEL === "1" || process.env.SERVERLESS === "true";
  const defaultMax = isServerless ? "5" : "20";

  let ssl: false | { rejectUnauthorized: boolean; ca?: string } = false;
  if (sslMode === "no-verify") {
    ssl = { rejectUnauthorized: false };
  } else if (sslMode === "require" || sslMode === "verify-full" || sslMode === "verify-ca") {
    const ca = process.env.PG_CA_CERT?.replace(/\\n/g, "\n").trim();
    const rejectUnauthorized = process.env.PGSSL_REJECT_UNAUTHORIZED !== "false";
    ssl = ca ? { rejectUnauthorized, ca } : { rejectUnauthorized };
  }

  return {
    connectionString,
    host: process.env.PGHOST?.trim() || "localhost",
    port: Number(process.env.PGPORT || "5432"),
    database: process.env.PGDATABASE?.trim() || "anuradha_construction",
    user: process.env.PGUSER?.trim() || "anuradha_app",
    password: process.env.PGPASSWORD,
    max: Math.min(Math.max(Number(process.env.PG_POOL_MAX || defaultMax), 1), 50),
    idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || (isServerless ? "10000" : "30000")),
    connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || "5000"),
    statementTimeoutMs: Number(process.env.PG_STATEMENT_TIMEOUT_MS || "10000"),
    ssl,
    isServerless,
  };
}

export function getAuthSecrets() {
  const minLen = process.env.NODE_ENV === "production" ? 32 : 16;
  return {
    authSecret: requireEnv("AUTH_SECRET", minLen),
    otpHmacSecret: requireEnv("OTP_HMAC_SECRET", minLen),
    csrfSecret: requireEnv("CSRF_SECRET", minLen),
  };
}

export function isSecureCookies(): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  return process.env.NODE_ENV === "production";
}

export function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return raw
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export function getUploadConfig() {
  return {
    storageDir: process.env.UPLOAD_STORAGE_DIR?.trim() || "./storage/uploads",
    maxSizeBytes: Number(process.env.MAX_UPLOAD_SIZE_BYTES || String(5 * 1024 * 1024)),
    maxVideoSizeBytes: Number(process.env.MAX_VIDEO_UPLOAD_SIZE_BYTES || String(50 * 1024 * 1024)),
  };
}

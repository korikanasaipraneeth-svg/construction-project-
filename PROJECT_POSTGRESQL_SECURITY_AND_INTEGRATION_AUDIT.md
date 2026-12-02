# PROJECT POSTGRESQL, SECURITY, AND INTEGRATION AUDIT REPORT

**Project:** Anuradha Construction (`anuradha-construction` v1.0.0)  
**Audit & Integration Date:** 2026-11-25  
**Target Environment:** Windows (Node.js v24.15.0, PostgreSQL 18.4)

---

## 1. Executive Summary

Prior to this engagement, the Anuradha Construction web application was a client-only Next.js 15.1.7 marketing frontend with **no backend APIs, no database connectivity, no authentication or session management, and mocked UI flows** (hardcoded OTP `849201`, prefilled demo credentials, `setTimeout`-simulated login/registration/social OAuth, and `setTimeout`-simulated consultation submission). Additionally, `npm audit` flagged critical and high-severity vulnerabilities in `next@15.1.7`, `postcss`, and `sharp`.

During this integration and hardening pass, the application was transformed into a **PostgreSQL 18.4–backed, authenticated, RBAC-governed, and audit-logged full-stack application** without rebuilding or breaking the existing architectural design:
- Provisioned dedicated PostgreSQL database `anuradha_construction` and least-privilege role `anuradha_app`.
- Created versioned, checksum-verified SQL migrations (`migrations/001_initial_schema.sql`, `migrations/002_least_privilege_grants.sql`), connection pooling (`src/lib/db.ts`), atomic transaction wrappers, seeding (`scripts/seed.mjs`), and checksummed backup/restore tooling (`scripts/backup-db.mjs`, `scripts/restore-db.mjs`).
- Built 19 backend API routes covering authentication, Argon2id password hashing, 6-digit HMAC-SHA256 OTP flows (email verification, MFA, password recovery), refresh-token rotation with reuse detection, CSRF protection, rate limiting, consultations CRUD, magic-byte–validated document vault uploads/downloads, notifications, and admin RBAC/audit governance.
- Connected all frontend workflows (`ConsultationLoginModal`, `ContactSection`, `ProjectCarousel`, `FloatingNavbar`, `BabyRobotChatBot`, `/login`, `/portal`) to real PostgreSQL-backed APIs and removed all hardcoded/mocked authentication code.
- Upgraded `next` from `15.1.7` to `15.5.29`, resolving the critical Next.js and sharp CVEs.
- Verified with `tsc --noEmit` (0 errors), `npm run build` (clean production build), 14/14 Vitest database/security/E2E API tests passing, backup/restore roundtrip (`RESTORE_VERIFY projects=16 roles=4`), and server-restart persistence.

---

## 2. Verification Summary Table

| Component | Status | Evidence |
|---|---|---|
| PostgreSQL connection | **PASS** | `GET /api/health` returned `200` (`database: "connected"`); `tests/database-and-security.test.ts` executed 10 concurrent parameterized pool queries (`10/10` passed). |
| Database persistence | **PASS** | Consultation `AC-2026-E6906A` created via `POST /api/consultations` (`201`), verified present in PostgreSQL via `psql` after server process termination; 16 projects & 4 masterplan buildings seeded and persisted. |
| Login | **PASS** | `tests/api-e2e.test.ts` verified valid Argon2id login + MFA challenge (`200`), invalid password (`401`), and 5-attempt brute-force lockout (`423` on 6th attempt). |
| Registration | **PASS** | `tests/api-e2e.test.ts` verified Customer KYC (`201`) & Vendor B2B GSTIN (`201`) registration persisted to `users`, `customer_profiles`, `vendor_profiles`, weak password rejection (`422`), and duplicate conflict (`409`). |
| OTP verification | **PASS** | `tests/database-and-security.test.ts` & `tests/api-e2e.test.ts` verified HMAC-SHA256 6-digit OTP issuance, single-use enforcement (replay blocked), expiration (`-5s` rejected), and 5-attempt lockout (`attempts_exceeded`). |
| Password recovery | **PASS** | `tests/api-e2e.test.ts` verified `/api/auth/forgot-password` (non-enumerating `200`), `/api/auth/verify-otp` (`200`), `/api/auth/reset-password` (`200`, Argon2id rehash + prior session revocation), and login with rotated password. |
| API integration | **PASS** | All 19 API routes compiled (`npm run build`) and exercised via HTTP in `tests/api-e2e.test.ts` (`200`, `201`, `400`, `401`, `403`, `409`, `422`, `423`, `429`). |
| RBAC | **PASS** | `tests/api-e2e.test.ts` verified unauthenticated `401`, Customer accessing `/api/admin/users` & `/api/admin/audit-logs` blocked with `403`, Admin RBAC unlock/role management (`200`), and IDOR blocking (`403`) across users. |
| Database security | **PASS** | `anuradha_app` role verified `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`; `tests/database-and-security.test.ts` confirmed `permission denied` on `UPDATE`/`DELETE` `security_audit_logs` and `DELETE` `masterplan_buildings`. |
| Application security | **PASS** | Verified Argon2id hashing, `HttpOnly`/`SameSite=Lax` cookies, CSRF header enforcement (`403` without `X-CSRF-Token`), refresh-token reuse family revocation (`401`), magic-byte upload rejection (`422` for `<script>` in `.pdf`), duplicate consultation guard (`409`), rate limiting (`429`), CORS origin blocking (`403`), SQLi safety (`' OR 1=1 --`), and CSP/HSTS/XFO headers. |
| Tenant isolation | **N/A** | Single-organization portal (Anuradha Construction). User-level horizontal/vertical resource ownership isolation (IDOR & RBAC) is enforced and **PASS**ed in `tests/api-e2e.test.ts`. |
| Automated testing | **PASS** | `npm test` (Vitest v5.1.1): 2 test files, **14/14 tests passed** in 22.15s against live PostgreSQL 18.4 and `next start` (including direct HTTP `200` checks on `/`, `/login`, `/signin`, `/consultation`, `/portal`). (Note: Live browser DOM testing via Playwright was not executed as Playwright browsers are not installed; email SMTP/Resend live dispatch is unconfigured locally.) |

---

## 3. Original Project Architecture (Baseline Audit)

### Baseline Findings
- **Frontend:** Next.js `15.1.7` (App Router), React `19.0.0`, TypeScript `5.7.3`, Tailwind CSS `3.4.17`, GSAP `3.12.7`, Lenis `1.3.27`,Three.js `0.174.0`, Lucide React `0.475.0`.
- **Routes Found:** `/` (`src/app/page.tsx`) and `/login` (`src/app/login/page.tsx`). Empty placeholder directories existed at `src/app/care/[slug]`, `company/[slug]`, `compliance/[slug]`, `consultation`, `developments/[slug]`, `engineering/[slug]`, `signin`, `[category]/[slug]`, and `src/data`.
- **Backend / APIs:** None (`src/app/api/` did not exist).
- **Database:** None configured in code (`pg` / ORMs absent). Local PostgreSQL 18.4 service (`postgresql-x64-18`) was running on `localhost:5432` with unrelated databases (`postgres`, `arsp_crm`, `qe360_dev`, `threat_intelligence_db`).
- **Disconnected / Mocked Features Identified:**
  1. `ConsultationLoginModal.tsx` contained hardcoded prefilled credentials, fake `setTimeout` login/registration/social OAuth, and hardcoded `validOtp = "849201"` with an auto-fill demo chip.
  2. `ContactSection.tsx` simulated consultation submission via `setTimeout(600)` without persistence.
  3. `ProjectCarousel.tsx` & `InteractiveMasterplan.tsx` relied exclusively on static arrays.
  4. `BabyRobotChatBot.tsx` referenced the hardcoded `849201` OTP and could not deep-link modal modes.
  5. No middleware, CSP, CSRF, rate limiting, file upload backend, RBAC, or audit logging existed.

---

## 4. Target Architecture

```text
Browser UI (Next.js App Router: /, /login, /portal)
   │  (HttpOnly Session/Refresh Cookies + X-CSRF-Token)
   ▼
Next.js Middleware (src/middleware.ts)
   │  (CSP, X-Frame-Options: DENY, nosniff, Referrer-Policy, HSTS, CORS Origin Check)
   ▼
Next.js Route Handlers (src/app/api/*)
   ├─ Validation (Zod schemas + payload size limits)
   ├─ Rate Limiter (PostgreSQL rate_limit_buckets)
   ├─ Auth & RBAC (src/lib/auth.ts — Argon2id, sessions, refresh rotation, permissions)
   └─ Security Audit Logger (src/lib/audit.ts — secret-redacting append-only events)
   ▼
PostgreSQL 18.4 Pool (src/lib/db.ts — pg.Pool, statement_timeout, withTransaction)
   │  (Least-Privilege Role: anuradha_app)
   ▼
Database (anuradha_construction) + Local Private File Vault (./storage/uploads)
```

---

## 5. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend & SSR | Next.js `15.5.29`, React `19.0.0`, TypeScript `5.7.3` | App Router UI, SSR, API route handlers, security middleware |
| Styling & 3D | Tailwind CSS `3.4.17`, GSAP `3.12.7`, Lenis `1.3.27`, Three.js `0.174.0` | Preserved existing visual experience & 3D masterplan |
| Database | PostgreSQL `18.4` + `pg` (`Pool` / `Client`) | Primary relational persistence, transactions, rate limiting, audit logs |
| Password Hashing | `argon2` (`argon2id`, 64 MiB, t=3, p=1) | OWASP-recommended password hashing |
| Validation | `zod` | Strict runtime schema validation on all API inputs |
| Email Transport | `nodemailer` + Resend REST API (`src/lib/mailer.ts`) | Transactional OTP / security emails when credentials are configured |
| Automated Testing | `vitest` | Database, security primitive, and HTTP E2E API test automation |

---

## 6. PostgreSQL Installation and Configuration

- **Engine:** PostgreSQL 18.4 (`postgresql-x64-18`) installed at `C:\Program Files\PostgreSQL\18\bin` and running on `127.0.0.1:5432` / `::1:5432`.
- **Database Provisioned:** `anuradha_construction` (UTF-8, owned by `postgres`).
- **Least-Privilege Runtime Role:** `anuradha_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`) with `SCRAM-SHA-256` password stored only in `.env.local` (excluded from VCS via `.gitignore`).
- **Connection Pooling (`src/lib/db.ts`):**
  - `max`: 20 (`PG_POOL_MAX`)
  - `idleTimeoutMillis`: 30,000 ms
  - `connectionTimeoutMillis`: 5,000 ms
  - `statement_timeout`: 10,000 ms
  - Optional TLS (`PGSSLMODE=require` -> `{ rejectUnauthorized: true }`)
  - Explicit failure if credentials are missing (zero in-memory fallback).

---

## 7. Database Schema and Relationships

Implemented in `migrations/001_initial_schema.sql` and `migrations/002_least_privilege_grants.sql` (tracked in `schema_migrations` with SHA-256 checksum verification):

1. `roles` (`id`, `name`, `description`, `is_system`) — seeded: `customer`, `vendor`, `advisor`, `admin`.
2. `permissions` (`id`, `code`, `description`) — 13 granular permissions.
3. `role_permissions` (`role_id` FK -> `roles`, `permission_id` FK -> `permissions`).
4. `users` (`id` UUID PK, case-insensitive unique `email`, `password_hash`, `account_type`, `role_id` FK -> `roles`, `full_name`, `phone`, `email_verified`, `is_active`, `mfa_enabled`, `mfa_method`, `failed_login_attempts`, `locked_until`, `last_login_at`, `last_login_ip`, `password_changed_at`).
5. `customer_profiles` (`user_id` PK/FK -> `users` ON DELETE CASCADE, `govt_id_masked`, unique partial `govt_id_hash`, `residence_type`, `property_interest`, `kyc_status`, `consent_rera_terms`).
6. `vendor_profiles` (`user_id` PK/FK -> `users` ON DELETE CASCADE, `company_name`, `authorized_signatory`, unique `UPPER(gstin)`, `cin_msme`, `vendor_category`, `annual_turnover`, `compliance_status`, `consent_safety_code`).
7. `sessions` (`id` UUID PK, `user_id` FK -> `users`, `session_token_hash`, `refresh_token_hash`, `token_family_id`, `csrf_token`, `mfa_verified`, `expires_at`, `refresh_expires_at`, `last_activity_at`, `revoked_at`, `revoke_reason`).
8. `otp_tokens` (`id` UUID PK, `user_id` FK -> `users`, `email`, `purpose`, `code_hash`, `attempts`, `max_attempts`, `used_at`, `expires_at`, `ip_address`).
9. `projects` (16 architectural developments) & `masterplan_buildings` (4 3D masterplan towers).
10. `consultations` (`id` UUID PK, unique `reference_code`, `user_id` FK -> `users` ON DELETE SET NULL, `project_id` FK -> `projects` ON DELETE SET NULL, `status`, `assigned_advisor_id` FK -> `users`).
11. `documents` (`id` UUID PK, `user_id` FK -> `users`, `original_filename`, `stored_filename`, `mime_type`, `size_bytes`, `sha256_checksum`, `category`, `status`, `reviewed_by` FK -> `users`).
12. `notifications` (`id` UUID PK, `user_id` FK -> `users`, `title`, `message`, `type`, `is_read`).
13. `rate_limit_buckets` (`bucket_key` PK, `count`, `reset_at`).
14. `security_audit_logs` (`id` BIGSERIAL PK, `event_type`, `severity`, `actor_user_id`, `actor_email`, `target_resource`, `target_id`, `ip_address`, `user_agent`, `status`, `metadata` JSONB, `created_at`). **Append-only** for `anuradha_app` (`REVOKE UPDATE, DELETE, TRUNCATE`).

---

## 8. Database Connection & Backup/Restore Verification

- **Health Check:** `GET /api/health` verified `{"status":"ok","database":"connected"}`.
- **Pool Concurrency:** 10 parallel `SELECT $1::int` queries returned `[1..10]`.
- **Transaction Atomicity:** Simulated abort inside `withTransaction` rolled back inserted row cleanly (`rowCount === 0`).
- **Backup & Restore:** Executed `node scripts/backup-db.mjs` (created compressed `.dump` + `.sha256` checksum), verified SHA-256 integrity, and restored via `node scripts/restore-db.mjs` into isolated database `anuradha_restore_verify`, confirming `projects=16` and `roles=4` before dropping the temporary verification DB.

---

## 9. Frontend/Backend Integration Status

| UI Module / Route | Backend Connection | Status |
|---|---|---|
| `/` (`ContactSection.tsx`) | `GET /api/projects`, `POST /api/consultations` | Connected & persisted with `reference_code` and duplicate submission guard (`409`) |
| `/` (`ProjectCarousel.tsx` & `InteractiveMasterplan.tsx`) | `GET /api/projects?category=...&q=...&includeMasterplan=true` | Connected with live DB search, category filter, and masterplan hydration |
| `/login`, `/signin` & `ConsultationLoginModal.tsx` | `/api/auth/login`, `/api/auth/verify-mfa`, `/api/auth/register`, `/api/auth/verify-email`, `/api/auth/forgot-password`, `/api/auth/verify-otp`, `/api/auth/reset-password` | Connected; all mock auth & demo OTP `849201` removed; OAuth shows unavailable/unconfigured status |
| `/consultation` | `GET /api/projects`, `POST /api/consultations`, `GET /api/auth/me` | Full standalone consultation booking page (`200 OK` on direct access/refresh) |
| `FloatingNavbar.tsx` | `GET /api/auth/me` | Dynamically shows `Client Portal` when authenticated |
| `BabyRobotChatBot.tsx` | Deep-links modal modes / `/login?mode=...` | Updated FAQ text; mock OTP references removed |
| `/portal` (`src/app/portal/page.tsx`) | `/api/auth/me`, `/api/consultations`, `/api/documents`, `/api/profile`, `/api/auth/change-password`, `/api/notifications`, `/api/admin/*` | Full authenticated portal for Customer, Vendor, Advisor & Admin (`200 OK`) |

---

## 10. Authentication & Authorization Implementation

- **Password Policy & Hashing:** Minimum 10 characters (upper, lower, number, symbol, max 128); hashed with Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`).
- **Session & Refresh Tokens:** Opaque 256-bit random tokens; only SHA-256 hashes stored in `sessions`. Cookies (`anuradha_session`, `anuradha_refresh`) are `HttpOnly`, `SameSite=Lax`, and `Secure` when `COOKIE_SECURE=true` / production HTTPS.
- **Inactivity & Absolute Expiry:** 8-hour absolute session TTL + 30-minute rolling inactivity timeout enforced server-side against PostgreSQL `sessions.last_activity_at`.
- **Refresh Rotation & Reuse Detection:** `POST /api/auth/refresh` rotates refresh tokens in a transaction and revokes the entire `token_family_id` if a previously rotated token is replayed.
- **Account Lockout & Throttling:** PostgreSQL-backed IP & email rate limiters + 5-failure account lockout (`locked_until = NOW() + 15 minutes`).
- **OTP & MFA:** Cryptographically random 6-digit codes (`crypto.randomInt`), stored as HMAC-SHA256 hashes (`OTP_HMAC_SECRET`), single-use (`used_at` locked via `FOR UPDATE`), 60s expiry for recovery / 180s for login MFA / 600s for email verification, max 5 attempts.
- **RBAC:** Server-side `requireAuth(request, { requiredPermission })` verifies session, CSRF token, and role permissions on every protected route.

---

## 11. Security Hardening & Audit Monitoring

- **API Security:** Zod validation, 4–32 KB JSON payload size limits (5 MB for verified uploads), parameterized `$1..$n` SQL queries only, strict CORS Origin allowlist, non-enumerating password-reset & timing-equalized login responses, generic client error messages (no stack/DB error leakage).
- **Web Security:** `src/middleware.ts` enforces `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`, and `Strict-Transport-Security` (production). Double-submit + session-bound `X-CSRF-Token` validation on mutations.
- **File Upload Security:** Magic-byte signature inspection (`PDF`, `PNG`, `JPEG`, `WEBP` only), UUID storage filenames outside `public/` (`./storage/uploads/`), `path.resolve` traversal guard, `Content-Disposition: attachment`, and `X-Content-Type-Options: nosniff`.
- **Audit Logging:** `security_audit_logs` records logins, failed logins, lockouts, MFA challenges, password changes/resets, OTP verification outcomes, registrations, document uploads/reviews, role changes, CSRF failures, IDOR attempts, and rate-limit blocks. Metadata recursively redacts any `password`, `token`, `otp`, `secret`, `csrf`, `cookie`, `govt_id`, or `api_key` fields.
- **Scope Note:** This application provides persistent security audit logging and database-enforced append-only log integrity; it does **not** include external SIEM forwarding or automated IDS/IPS blocking.

---

## 12. Testing & Security Scan Results

### Automated Test Execution (`npm test` — Vitest v5.1.1)
- `tests/database-and-security.test.ts`: **7/7 passed**
  - Concurrent parameterized pool queries (10/10)
  - Transaction rollback atomicity
  - Foreign key constraint enforcement (`users.role_id`)
  - Least-privilege grant enforcement (`UPDATE`/`DELETE` on `security_audit_logs` & `DELETE` on `masterplan_buildings` denied)
  - Argon2id hash/verify & password strength policy
  - OTP single-use, expiration, and 5-attempt lockout
  - Magic-byte detection, filename `..` sanitization, Govt ID masking, and audit secret redaction
- `tests/api-e2e.test.ts` (against live `next start` production server + PostgreSQL 18.4): **7/7 passed**
  - `/api/health`, `/api/projects`, security headers, SQLi payload safety (`' OR 1=1 --`)
  - Disallowed CORS origin rejection (`403`)
  - Customer/Vendor registration (`201`), validation (`422`), duplicate conflict (`409`), email verification OTP (`200`)
  - Login MFA (`200`), invalid password (`401`), 5-attempt lockout (`423`), CSRF enforcement (`403`), refresh rotation (`200`) & reuse revocation (`401`)
  - Forgot-password OTP recovery (`200`) & session revocation on reset
  - Public & authenticated consultations CRUD (`201`/`200`), unauthenticated `401`, magic-byte spoofed PDF rejection (`422`), valid PDF upload/download/delete, IDOR protection (`403`), vertical escalation prevention (`403`), and Admin RBAC unlock + audit log retrieval (`200`)
  - Direct route navigation & refresh (`/`, `/login`, `/signin`, `/consultation`, `/portal` returning `200`), duplicate consultation guard (`409`), XSS payload handling (`<script>alert('xss')</script>` stored safely as JSON), and rate limiting (`429`) on repeated `/api/auth/forgot-password` calls.

### Build & Dependency Security (`npm audit`, `tsc --noEmit`, `npm run build`)
- **Fixed Vulnerabilities:** Upgraded `next` from `15.1.7` to `15.5.29`, eliminating the **critical** Next.js advisories (`GHSA-f82v-jwr5-mffw`, `GHSA-9qr9-h5gf-34mp`, etc.) and **high** `sharp` advisories.
- **Remaining Dependency Vulnerabilities (`npm audit`):** 2 advisories (1 moderate, 1 high) in `next`'s internal `postcss <=8.5.22` dependency, which npm reports requires upgrading to `next@16.4.6` (major breaking change).
- **Build Verification:** `npx tsc --noEmit` exited `0`; `npm run build` exited `0` (all 8 static/app routes and 19 dynamic API routes compiled).

---

## 13. Remaining Risks & User Actions Required

1. **Email Provider Configuration:** Configure `RESEND_API_KEY` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) and `EMAIL_FROM` in `.env.local` so OTP codes for email verification, MFA, and password recovery are delivered to user inboxes.
2. **PostgreSQL Network & TLS Hardening (Host Level):** Local PostgreSQL 18.4 (`C:\Program Files\PostgreSQL\18\data\pg_hba.conf`) currently uses `trust` authentication on `127.0.0.1/32` and `::1/128` with `ssl = off`. Before production deployment, switch `pg_hba.conf` to `scram-sha-256`, enable PostgreSQL TLS (`ssl = on`), and set `PGSSLMODE=require` in production env.
3. **HTTPS & Cookie Security in Production:** Set `COOKIE_SECURE=true`, `NODE_ENV=production`, and production `NEXT_PUBLIC_APP_URL` / `ALLOWED_ORIGINS` behind an HTTPS reverse proxy (Nginx/Caddy/Cloudflare).
4. **Initial Admin Account Creation:** No hardcoded admin user was seeded. Register your admin user through `/login`, then promote them in PostgreSQL (`UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'admin'), account_type = 'staff', email_verified = TRUE WHERE LOWER(email) = '<your-admin-email>';`).
5. **Next.js 16 Upgrade Window:** Evaluate upgrading from `next@15.5.29` to `next@16.x` in a planned maintenance window to clear the remaining internal `postcss` advisory.

---

## 14. Files Created & Modified

### Files Created
- `.gitignore`, `.env.example`, `.env.local` (gitignored), `vitest.config.ts`
- `migrations/001_initial_schema.sql`, `migrations/002_least_privilege_grants.sql`
- `scripts/setup-db.mjs`, `scripts/migrate.mjs`, `scripts/seed.mjs`, `scripts/backup-db.mjs`, `scripts/restore-db.mjs`
- `src/middleware.ts`
- `src/lib/env.ts`, `src/lib/db.ts`, `src/lib/security.ts`, `src/lib/rate-limit.ts`, `src/lib/audit.ts`, `src/lib/mailer.ts`, `src/lib/validation.ts`, `src/lib/auth.ts`, `src/lib/otp.ts`, `src/lib/http.ts`, `src/lib/client-api.ts`
- `src/app/api/health/route.ts`, `src/app/api/projects/route.ts`, `src/app/api/consultations/route.ts`, `src/app/api/consultations/[id]/route.ts`
- `src/app/api/auth/register/route.ts`, `src/app/api/auth/verify-email/route.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/verify-mfa/route.ts`, `src/app/api/auth/refresh/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/api/auth/me/route.ts`, `src/app/api/auth/forgot-password/route.ts`, `src/app/api/auth/verify-otp/route.ts`, `src/app/api/auth/reset-password/route.ts`, `src/app/api/auth/change-password/route.ts`
- `src/app/api/profile/route.ts`, `src/app/api/documents/route.ts`, `src/app/api/documents/[id]/route.ts`, `src/app/api/notifications/route.ts`, `src/app/api/admin/users/route.ts`, `src/app/api/admin/users/[id]/route.ts`, `src/app/api/admin/audit-logs/route.ts`
- `src/app/portal/page.tsx`, `src/app/signin/page.tsx`, `src/app/consultation/page.tsx`
- `tests/database-and-security.test.ts`, `tests/api-e2e.test.ts`
- `PROJECT_POSTGRESQL_SECURITY_AND_INTEGRATION_AUDIT.md`

### Files Modified
- `package.json`, `package-lock.json`
- `src/components/ConsultationLoginModal.tsx`
- `src/components/ContactSection.tsx`
- `src/components/ProjectCarousel.tsx`
- `src/components/FloatingNavbar.tsx`
- `src/components/BabyRobotChatBot.tsx`
- `src/app/login/page.tsx`

---

## 15. Required Environment Variables (Names Only)

- `DATABASE_URL` (or `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSSLMODE`)
- `PG_POOL_MAX`, `PG_IDLE_TIMEOUT_MS`, `PG_CONNECTION_TIMEOUT_MS`, `PG_STATEMENT_TIMEOUT_MS`
- `AUTH_SECRET`, `OTP_HMAC_SECRET`, `CSRF_SECRET`
- `NEXT_PUBLIC_APP_URL`, `ALLOWED_ORIGINS`, `COOKIE_SECURE`
- `RESEND_API_KEY` or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
- `UPLOAD_STORAGE_DIR`, `MAX_UPLOAD_SIZE_BYTES`

---

## 16. Commands to Run, Migrate, Backup & Test

```bash
# 1. Provision DB & .env.local (if setting up on a fresh machine)
npm run db:setup

# 2. Apply SQL migrations & seed project catalog
npm run db:migrate
npm run db:seed

# 3. Build & start production server
npm run build
npm run start

# 4. Run automated database, security, and API E2E tests
npm test

# 5. Create & restore PostgreSQL backups
npm run db:backup
node scripts/restore-db.mjs backups/<dump-file>.dump [target_db]
```

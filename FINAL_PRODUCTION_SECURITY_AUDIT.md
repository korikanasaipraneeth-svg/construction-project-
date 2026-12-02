# FINAL PRODUCTION SECURITY AUDIT & REMEDIATION REPORT

**Application:** Anuradha Construction (`anuradha-construction` v1.0.0)  
**Audit Date:** 2026-11-25  
**Environment Audited:** Windows, Node.js v24.15.0, Next.js `15.5.29`, PostgreSQL `18.4`

---

## Executive Readiness Determination

**Status: CONDITIONAL GO (STAGING-READY / BLOCKED FOR PUBLIC PRODUCTION UNTIL HOST INFRASTRUCTURE ITEMS ARE APPLIED)**

All application-level security controls, PostgreSQL least-privilege isolation, authentication/MFA/OTP/session lifecycles, RBAC, CSRF, rate limiting, and E2E integration tests (`14/14` passing) are implemented and verified. However, **public production deployment is blocked** until the 3 host/infrastructure blockers in Section 10 (email provider credentials, PostgreSQL `pg_hba.conf` `scram-sha-256` + TLS, and HTTPS reverse proxy with `COOKIE_SECURE=true` + `ENFORCE_HTTPS=true`) are configured in the target production environment.

---

## 1. Security Vulnerabilities Discovered (Across Initial & Final Audits)

| ID | Finding | Severity | Status |
|---|---|---|---|
| SEC-01 | Missing backend, DB persistence, and server-side auth (`setTimeout` mocked login/registration/OTP `849201`/social OAuth) | **CRITICAL** | Fixed |
| SEC-02 | `next@15.1.7` critical advisories (Middleware auth bypass GHSA-f82v-jwr5-mffw, Flight RCE GHSA-9qr9-h5gf-34mp, SSRF, DoS) | **CRITICAL** | Fixed (`15.5.29`) |
| SEC-03 | `sharp <=0.35.5-rc.1` high-severity image parsing CVEs via `next@15.1.7` | **HIGH** | Fixed (`15.5.29`) |
| SEC-04 | `POST /api/auth/refresh` validated `Origin` only without enforcing double-submit `X-CSRF-Token` when `anuradha_csrf` cookie was present | **MEDIUM** | Fixed |
| SEC-05 | `sanitizeFilename("../../etc/passwd")` left `..` sequences (`.._.._etc_passwd`) in stored `original_filename` / `Content-Disposition` | **MEDIUM** | Fixed |
| SEC-06 | `next.config.mjs` exposed `X-Powered-By: Next.js` header and used deprecated `images.domains` | **LOW** | Fixed |
| SEC-07 | Missing production reverse-proxy HTTPS redirect (`ENFORCE_HTTPS`) and minimum secret-length check on `AUTH_SECRET`/`OTP_HMAC_SECRET`/`CSRF_SECRET` | **MEDIUM** | Fixed |
| SEC-08 | Missing duplicate consultation spam check within short time window on `POST /api/consultations` | **LOW** | Fixed |
| SEC-09 | `node_modules/next/node_modules/postcss@8.4.31` advisories (`GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849`) | **HIGH** (CVSS) / **LOW** (Runtime Risk) | Unresolved (requires `next@16.4.6` major upgrade) |
| SEC-10 | Local PostgreSQL 18.4 `pg_hba.conf` uses `trust` on localhost and `ssl = off` | **HIGH** (Prod Host) | Deployment Blocker |
| SEC-11 | `RESEND_API_KEY` / `SMTP_*` email credentials not configured; live OTP/MFA emails cannot dispatch | **HIGH** (Prod Ops) | Deployment Blocker |
| SEC-12 | Initial `admin` account not yet provisioned in PostgreSQL | **INFORMATIONAL** | Deployment Action |

---

## 2. Vulnerabilities Fixed in This Remediation Stage

1. **Refresh Endpoint CSRF Enforcement (`HIGH`/`MEDIUM` Hardening):** Updated [src/app/api/auth/refresh/route.ts](file:///c:/Users/korik/OneDrive/Desktop/na%20bangram%20project%20%F0%9F%92%8B%F0%9F%92%8B%F0%9F%92%8B/src/app/api/auth/refresh/route.ts) to enforce `verifyCsrfForMutation(request)` whenever `anuradha_csrf` cookie is present, and updated [src/lib/client-api.ts](file:///c:/Users/korik/OneDrive/Desktop/na%20bangram%20project%20%F0%9F%92%8B%F0%9F%92%8B%F0%9F%92%8B/src/lib/client-api.ts) to send `X-CSRF-Token` on automatic refresh retries. Verified `403` without CSRF in `tests/api-e2e.test.ts`.
2. **Framework Header Hardening & Remote Image Patterns:** Added `poweredByHeader: false` and migrated `images.domains` to `images.remotePatterns` in [next.config.mjs](file:///c:/Users/korik/OneDrive/Desktop/na%20bangram%20project%20%F0%9F%92%8B%F0%9F%92%8B%F0%9F%92%8B/next.config.mjs). Verified `x-powered-by` is `null` across all routes.
3. **Production HTTPS Redirect & Secret Length Validation:** Added `ENFORCE_HTTPS=true` `308` redirect in [src/middleware.ts](file:///c:/Users/korik/OneDrive/Desktop/na%20bangram%20project%20%F0%9F%92%8B%F0%9F%92%8B%F0%9F%92%8B/src/middleware.ts) and 32-character minimum secret enforcement in [src/lib/env.ts](file:///c:/Users/korik/OneDrive/Desktop/na%20bangram%20project%20%F0%9F%92%8B%F0%9F%92%8B%F0%9F%92%8B/src/lib/env.ts).
4. **Graceful PostgreSQL Pool Shutdown:** Added `SIGTERM`/`SIGINT` pool drainage hook in [src/lib/db.ts](file:///c:/Users/korik/OneDrive/Desktop/na%20bangram%20project%20%F0%9F%92%8B%F0%9F%92%8B%F0%9F%92%8B/src/lib/db.ts).
5. **Duplicate Consultation Guard & Functional Sub-Routes:** Added 2-minute duplicate submission conflict detection (`409`) in [src/app/api/consultations/route.ts](file:///c:/Users/korik/OneDrive/Desktop/na%20bangram%20project%20%F0%9F%92%8B%F0%9F%92%8B%F0%9F%92%8B/src/app/api/consultations/route.ts) and full standalone `200 OK` pages for `/signin` and `/consultation`.

---

## 3. Vulnerabilities Still Unresolved

- **SEC-09 (`node_modules/next/node_modules/postcss@8.4.31`):**
  - **Parent Package:** `next@15.5.29` pins `"postcss": "8.4.31"` inside its nested dependency tree.
  - **Override Evaluation:** Tested `"overrides": { "next": { "postcss": "^8.5.33" } }` in `package.json`, deleted `node_modules/next/node_modules/postcss`, and regenerated `package-lock.json`. `npm` still extracted `8.4.31` inside `next` and flagged `ELSPROBLEMS invalid: postcss@8.4.31 from node_modules/next`. The override was reverted so the dependency tree remains consistent (`0` `ELSPROBLEMS`).
  - **Actual Risk Profile:** Top-level `tailwindcss@3.4.19`, `autoprefixer@10.7.0`, and `vitest/vite` all use patched `postcss@8.5.33`. `next`'s internal `postcss@8.4.31` only executes at build time on trusted local CSS (`src/app/globals.css`), never on untrusted user CSS at runtime. Full upstream resolution requires a planned Next.js `16.4.6+` upgrade.

---

## 4. Dependency Audit Results

- `npm ls postcss`:
  - `postcss@8.5.33` (top-level, `autoprefixer@10.7.0`, `tailwindcss@3.4.19`, `vitest@5.1.1` / `vite@8.3.8`)
  - `postcss@8.4.31` (nested under `next@15.5.29`)
- `npm audit`: **2 vulnerabilities (1 moderate, 1 high)** — both solely attributable to `next@15.5.29 -> postcss@8.4.31`; **0 critical** vulnerabilities remaining.

---

## 5. PostgreSQL Security Verification

- **Connectivity & Pooling:** Verified `pg.Pool` (`max: 20`, `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 5000`, `statement_timeout: 10000`, graceful `SIGTERM`/`SIGINT` drain) with 10 concurrent queries (`10/10` passed) and `GET /api/health` (`200`).
- **Transaction & Integrity:** Verified `withTransaction` rollback on error (`0` partial rows), foreign key enforcement (`users.role_id`), and unique constraints on `LOWER(email)` and `UPPER(gstin)`.
- **Least Privilege:** `anuradha_app` verified `NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`. Confirmed `permission denied` on `UPDATE`/`DELETE` `security_audit_logs` and `DELETE` `masterplan_buildings`.
- **SQL Injection & Backups:** Parameterized `$1..$n` queries across 100% of DB calls (`' OR 1=1 --` returns empty/safe `200`). Backup (`pg_dump -Fc`) and restore (`pg_restore`) roundtrip verified with SHA-256 checksum (`projects=16, roles=4`).
- **Tenant / User Isolation:** Single-organization portal (`N/A` for multi-tenant orgs); user-level ownership isolation (IDOR) and RBAC verified across all resource routes.

---

## 6. Authentication & Authorization Verification

- **Registration & Login:** Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`), 10+ char strong password policy, `422` validation, `409` duplicates, `401` invalid credentials.
- **OTP & MFA:** Cryptographic `crypto.randomInt` 6-digit codes stored as HMAC-SHA256 hashes; single-use (`FOR UPDATE` + `used_at`), 60s/180s/600s TTLs, 5-attempt lockout verified in DB & HTTP tests.
- **Sessions & Refresh Rotation:** `HttpOnly`, `SameSite=Lax` cookies (`Secure` via `COOKIE_SECURE=true`/prod); 30-min inactivity expiration verified in PostgreSQL (`401` after 31 min idle); refresh-token rotation + reuse detection revoking entire `token_family_id` (`401`); logout session revocation (`200` -> `/api/auth/me` `401`); 5-failure account lockout (`423`).
- **RBAC:** Server-side `requireAuth` checks role permissions (`customer`, `vendor`, `advisor`, `admin`) on every protected endpoint.

---

## 7. API Endpoint & Regression Test Results

All tests executed **after final edits**:
- `npx tsc --noEmit`: **PASS** (`0` errors)
- `npm run build` (`next@15.5.29`): **PASS** (compiled in 2.5m; all 8 static/dynamic app entries + 19 API routes built)
- `npm test` (Vitest v5.1.1): **14/14 PASSED** (25.47s against live `next start` + PostgreSQL 18.4):
  - `tests/database-and-security.test.ts`: **7/7 PASSED**
  - `tests/api-e2e.test.ts`: **7/7 PASSED** (including `POST /api/auth/refresh` CSRF `403`, 30-min inactivity session expiration `401`, `X-Powered-By` omitted, HSTS header present, direct routes `/`, `/login`, `/signin`, `/consultation`, `/portal` `200`, duplicate consultation `409`, rate limiting `429`, IDOR `403`, RBAC `403`/`200`, file magic bytes `422`/`201`, and XSS/SQLi safety).

---

## 8. Production Infrastructure Readiness

| Control | Status | Details |
|---|---|---|
| Environment Variable Validation | **READY** | `src/lib/env.ts` validates required secrets & min 32-char length in production |
| Secret Management | **READY** | `.env.local` gitignored; `.env.example` template contains no real secrets |
| Security Headers & CSP | **READY** | `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, `poweredByHeader: false` |
| HTTPS Redirect | **READY (Config-Gated)** | `src/middleware.ts` issues `308` redirect when `NODE_ENV=production` + `ENFORCE_HTTPS=true` |
| Health Check & Graceful Shutdown | **READY** | `GET /api/health` (`200`/`503`) + `SIGTERM`/`SIGINT` pool drain in `src/lib/db.ts` |
| Reverse Proxy | **ACTION REQUIRED** | Terminate TLS 1.2/1.3 at Nginx/Caddy/ALB, pass `X-Forwarded-For` & `X-Forwarded-Proto`, cap body size (`6m`) |

---

## 9. Deployment Blockers (Must Resolve Before Public Production Go-Live)

1. **[HIGH — Blocker] Configure Live Email Delivery:** Set `RESEND_API_KEY` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) and `EMAIL_FROM` in production environment variables so MFA, email verification, and password recovery OTPs deliver to users.
2. **[HIGH — Blocker] Harden PostgreSQL Host Auth & TLS:** Replace `trust` in PostgreSQL `pg_hba.conf` with `scram-sha-256`, enable PostgreSQL server TLS (`ssl = on`), and set `PGSSLMODE=require`.
3. **[HIGH — Blocker] Production HTTPS & Proxy Env:** Deploy behind a TLS-terminating reverse proxy with `NODE_ENV=production`, `COOKIE_SECURE=true`, `ENFORCE_HTTPS=true`, and production `NEXT_PUBLIC_APP_URL` / `ALLOWED_ORIGINS`.
4. **[INFORMATIONAL] Provision Initial Admin User & Plan Next.js 16 Upgrade:** Register your initial administrator account and promote its role in PostgreSQL; schedule a future Next.js `16.4.6+` upgrade to clear the build-time `postcss` advisory.

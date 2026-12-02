# Anuradha Construction — Full-Stack Real Estate & Construction Platform

A production-ready, security-hardened real estate, construction, and mediator marketplace platform built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **PostgreSQL**, **Nodemailer**, and **S3-compatible Object Storage**.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Tech Stack](#tech-stack)
3. [Key Features & Role-Based Workflows](#key-features--role-based-workflows)
4. [Security Architecture](#security-architecture)
5. [Directory Structure](#directory-structure)
6. [Database Schema & Migrations](#database-schema--migrations)
7. [Environment Variables](#environment-variables)
8. [Local Development Setup](#local-development-setup)
9. [Testing & Verification](#testing--verification)
10. [Production Deployment (Vercel + Render PostgreSQL + Object Storage)](#production-deployment-vercel--render-postgresql--object-storage)
11. [Database Backup & Migration Guide](#database-backup--migration-guide)

---

## Architecture Overview

Anuradha Construction is a **unified full-stack Next.js App Router application** (`src/app/`):
- **Frontend & SSR:** Server Components, Client Components, Three.js interactive 3D masterplan, GSAP/Lenis motion, and role-specific dashboards (`/dashboard/admin`, `/dashboard/vendor`, `/dashboard/user`).
- **Integrated Backend API:** 50+ Next.js Route Handlers under `src/app/api/**` handling authentication, RBAC, property management, media streaming, bookings, appointments, consultations, notifications, and mediator collaborations.
- **No Separate Node.js Backend:** All web APIs live inside Next.js (`src/app/api/**`). `proxy-3001.js` is solely a local development HTTP forwarder (`127.0.0.1:3001 -> 127.0.0.1:3000`).
- **Mobile Client:** `flutter_version/` contains the companion Flutter mobile application consuming the Next.js API.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js `15.5.29` (App Router), React `19.0.0`, TypeScript `5.7.3` |
| **Styling & UI** | Tailwind CSS `3.4.17`, `lucide-react`, `clsx`, `tailwind-merge` |
| **3D & Motion** | `three` (`^0.174.0`), `gsap` (`^3.12.7`), `lenis` (`^1.3.27`) |
| **Database** | PostgreSQL (`pg` `^8.23.1`) with parameterized queries & transactions |
| **Authentication & Crypto** | Argon2id (`argon2` `^0.45.2`), Node `crypto` (SHA-256, HMAC-SHA256, `timingSafeEqual`) |
| **Validation** | `zod` (`^4.6.7`) |
| **Email** | Nodemailer (`^10.6.1`) SMTP with pooling, TLS `>= 1.2`, & optional Resend API fallback |
| **File / Media Storage** | `@aws-sdk/client-s3` (Cloudflare R2 / AWS S3) with local disk fallback (`./storage/uploads`) |
| **Testing** | Vitest (`^5.1.1`) |

---

## Key Features & Role-Based Workflows

### Admin (`/dashboard/admin`)
- Manage and approve/reject/suspend **Vendors** (`PENDING`, `APPROVED`, `REJECTED`, `DOCUMENTS_REQUIRED`, `SUSPENDED`).
- Review and publish/reject **Properties**, manage **Users**, **Bookings**, **Appointments**, **Enquiries**, **Support Queries**, and **Platform Settings**.
- View **Security Audit Logs** and **Analytics**, and send administrative emails (`/api/admin/email`).

### Vendor / Mediator (`/dashboard/vendor`, `/vendor/pending`)
- Vendor registration with strict **approval gate** (`requireApprovedVendor`): unapproved vendors are restricted to `/vendor/pending` and blocked from protected vendor APIs.
- Create/edit **Properties** via multi-step wizard, upload **Images**, **Documents**, and **Single Property Walkthrough Videos** (MP4/WebM with HTTP `206` Byte-Range streaming).
- Manage **Leads**, **Appointments**, **Bookings**, **Vendor Analytics**, and **Mediator Network** (location discovery, connection requests, and property collaborations with document sharing).

### Customer / User (`/dashboard/user`)
- Registration, email OTP verification, login with optional MFA, and password recovery.
- Explore published properties, save to **Wishlist**, book **Appointments**, submit **Enquiries** and **Bookings**, and request **Consultations** (`/consultation`).

---

## Security Architecture

- **Password Hashing:** Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`) with strong password enforcement (`src/lib/security.ts`).
- **Sessions & Refresh Rotation:** Opaque 32-byte tokens stored as SHA-256 hashes in PostgreSQL `sessions`; 8-hour session TTL, 30-minute inactivity timeout, 7-day refresh TTL with **token family reuse detection & automatic revocation** (`src/lib/auth.ts`).
- **CSRF Protection:** Origin validation (`ALLOWED_ORIGINS`) + double-submit + session-bound `X-CSRF-Token` verified via `crypto.timingSafeEqual` on all mutating API requests.
- **OTP & MFA:** 6-digit CSPRNG OTPs hashed with `OTP_HMAC_SECRET` (HMAC-SHA256), single-use transactional verification, attempt limits, and expiry (`src/lib/otp.ts`).
- **Rate Limiting:** PostgreSQL-backed sliding/fixed window buckets (`rate_limit_buckets` via `src/lib/rate-limit.ts`).
- **File Upload Hardening:** Magic-byte signature verification (`detectFileSignature` for PDF/PNG/JPEG/WEBP; `detectVideoSignature` for MP4/WebM), filename sanitization, path traversal guards, and IDOR checks on `/api/documents/[id]` and `/api/property-media/[id]`.
- **Security Headers & Middleware:** CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS in production, and strict CORS (`src/middleware.ts`).
- **Audit Logging:** Append-only `security_audit_logs` table (`src/lib/audit.ts`).

---

## Directory Structure

```text
├── migrations/                  # Ordered SQL migrations (001–006)
├── scripts/                     # DB setup, migrate, seed, backup, and restore scripts
├── public/                      # Static assets, hero/vision frames, media
├── src/
│   ├── app/
│   │   ├── api/                 # 50+ Next.js App Router API endpoints
│   │   ├── dashboard/           # Role-based dashboards (admin, vendor, user)
│   │   ├── consultation/        # Consultation booking page
│   │   ├── login/ & signin/     # Authentication pages
│   │   └── vendor/pending/      # Unapproved vendor status gate
│   ├── components/              # UI, 3D masterplan, motion, and dashboard components
│   ├── data/                    # Static catalog & reference data
│   ├── lib/                     # DB pool, auth, security, mailer, storage, OTP, validation
│   └── middleware.ts            # Security headers, HTTPS enforcement, CORS
├── tests/                       # 7 Vitest unit, security, and E2E test suites (38 tests)
├── flutter_version/             # Companion Flutter mobile application
├── .env.example                 # Environment variable template (names only)
├── next.config.mjs              # Next.js configuration
└── package.json                 # Dependencies and npm scripts
```

---

## Database Schema & Migrations

The PostgreSQL database (`anuradha_construction`) uses `public` schema, `pgcrypto` + `plpgsql` extensions, 16 `updated_at` triggers, and 6 sequential migrations in `migrations/`:

1. `001_initial_schema.sql` — Users, roles, permissions, sessions, OTPs, consultations, documents, notifications, rate limits, audit logs, projects, masterplan buildings.
2. `002_least_privilege_grants.sql` — Least-privilege grants for the `anuradha_app` database role.
3. `003_marketplace_platform.sql` — Properties, media, documents, approval history, bookings, appointments, enquiries, leads, wishlists, support queries, platform settings.
4. `004_vendor_properties_perf_indexes.sql` — Performance indexes for vendor property queries.
5. `005_mediator_network.sql` — Locations, mediator working locations, connections, property collaborations, collaboration activities.
6. `006_single_property_video.sql` — Single walkthrough video support per property.

---

## Environment Variables

Copy `.env.example` to `.env.local` for local development (never commit `.env.local`).

| Category | Variable Names |
|---|---|
| **Database** | `DATABASE_URL`, `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSSLMODE`, `PGSSL_REJECT_UNAUTHORIZED`, `PG_CA_CERT`, `PG_POOL_MAX`, `PG_IDLE_TIMEOUT_MS`, `PG_CONNECTION_TIMEOUT_MS`, `PG_STATEMENT_TIMEOUT_MS` |
| **Secrets (32+ bytes)** | `AUTH_SECRET`, `OTP_HMAC_SECRET`, `CSRF_SECRET` |
| **App & Security** | `NEXT_PUBLIC_APP_URL`, `ALLOWED_ORIGINS`, `COOKIE_SECURE`, `ENFORCE_HTTPS` |
| **Email (SMTP / Resend)** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `RESEND_API_KEY` |
| **Local Storage** | `UPLOAD_STORAGE_DIR`, `MAX_UPLOAD_SIZE_BYTES`, `MAX_VIDEO_UPLOAD_SIZE_BYTES` |
| **Production Object Storage** | `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY_ID`, `OBJECT_STORAGE_SECRET_ACCESS_KEY`, `OBJECT_STORAGE_ENDPOINT`, `OBJECT_STORAGE_REGION`, `OBJECT_STORAGE_PREFIX`, `OBJECT_STORAGE_FORCE_PATH_STYLE` |

---

## Local Development Setup

### Prerequisites
- **Node.js** `>= 20.x` (verified on `v24.15.0`)
- **PostgreSQL** `>= 16` (local verified on `18.4`)

### Steps
```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Edit .env.local with your local PostgreSQL credentials, 64-char hex secrets, and SMTP settings

# 3. Initialize database, run migrations, and seed initial data
npm run db:setup
npm run db:migrate
npm run db:seed

# 4. Start development server
npm run dev
```

### Available Scripts
- `npm run dev` — Start Next.js dev server with Turbopack
- `npm run build` — Create optimized production build
- `npm run start` — Start production Next.js server
- `npm run lint` — Run Next.js ESLint checks
- `npm test` — Run all Vitest test suites
- `npm run db:setup` / `db:migrate` / `db:seed` / `db:backup` / `db:restore` — Database management scripts

---

## Testing & Verification

Run TypeScript, build, and the full Vitest suite sequentially:

```bash
npx tsc --noEmit
npm run build
npm test
```

Verified test suites (`7` files, `38` tests):
- `tests/database-and-security.test.ts` — PostgreSQL pool, least privilege, Argon2id, password policy
- `tests/security-hardening-e2e.test.ts` — Enumeration prevention, URL sanitization
- `tests/nodemailer-integration.test.ts` — SMTP config, all 10 email templates, live SMTP send, `/api/admin/email` RBAC/CSRF
- `tests/api-e2e.test.ts` — Auth, OTP, MFA, lockout, CSRF, refresh rotation/reuse, consultations, rate limiting
- `tests/marketplace-rbac-e2e.test.ts` — Vendor approval gates, property approval, IDOR isolation, suspension
- `tests/property-video-e2e.test.ts` — Video upload validation, HTTP `206` / `416` byte-range streaming, cleanup
- `tests/mediator-network-e2e.test.ts` — Mediator connections, collaborations, and shared document access

> **Note:** Run `npm test` standalone (not concurrently with `npm run build`), as E2E suites spawn `next start` against `.next/`.

---

## Production Deployment (Vercel + Render PostgreSQL + Object Storage)

### 1. Render Managed PostgreSQL
- Provision a Managed PostgreSQL database on Render in the region closest to your Vercel deployment.
- Use the **External Database URL** with `PGSSLMODE=require` from Vercel.

### 2. Persistent Object Storage (Cloudflare R2 / AWS S3)
- Vercel serverless functions have a read-only filesystem outside `/tmp`.
- Configure `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY_ID`, `OBJECT_STORAGE_SECRET_ACCESS_KEY`, `OBJECT_STORAGE_ENDPOINT`, and `OBJECT_STORAGE_REGION` in Vercel so uploads persist across redeployments.

### 3. Vercel Deployment
- **Framework Preset:** Next.js (`output: "export"` must **not** be enabled).
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Environment Variables:** Set all required production variables in Vercel, including freshly generated 64-char hex `AUTH_SECRET`, `OTP_HMAC_SECRET`, `CSRF_SECRET`, `COOKIE_SECURE=true`, `ENFORCE_HTTPS=true`, `PGSSLMODE=require`, and `PG_POOL_MAX=5`.
- **Health Check:** Verify `GET /api/health` returns `200 OK` with `"database": "connected"`.

---

## Database Backup & Migration Guide

```bash
# 1. Create a portable local backup (without local role ownership/grants)
pg_dump -U postgres -h localhost -p 5432 --no-owner --no-privileges -Fp -f backups/anuradha_render.sql anuradha_construction

# 2. Restore into Render Managed PostgreSQL over SSL
psql "<RENDER_EXTERNAL_DATABASE_URL>?sslmode=require" -f backups/anuradha_render.sql
```

Always verify table counts, triggers, and `pgcrypto` extension after restoration, and keep local backups untouched for rollback readiness.

# SECURITY TEST RESULTS
**Date:** 2026-12-01  
**Environment:** Live PostgreSQL (`anuradha_construction`) + Live `next start` (`NEXT_DIST_DIR=.next-verify`) + Live SMTP  

| Suite / Check | Tests | Passed | Failed | Duration | Status |
|---|---:|---:|---:|---:|---|
| `tests/security-hardening-e2e.test.ts` | 2 | 2 | 0 | 3.93s | **PASS** |
| `tests/property-video-e2e.test.ts` | 6 | 6 | 0 | 6.14s | **PASS** |
| `tests/marketplace-rbac-e2e.test.ts` | 4 | 4 | 0 | 6.72s | **PASS** |
| `tests/mediator-network-e2e.test.ts` | 6 | 6 | 0 | 4.92s | **PASS** |
| `tests/api-e2e.test.ts` | 7 | 7 | 0 | 20.07s | **PASS** |
| `tests/nodemailer-integration.test.ts` | 6 | 6 | 0 | 20.26s | **PASS** |
| `tests/database-and-security.test.ts` | 7 | 7 | 0 | 1.35s | **PASS** |
| **Total Vitest** | **38** | **38** | **0** | **65.96s** | **PASS** |
| `npx tsc --noEmit` | — | — | — | — | **PASS** |
| `npm run build` (isolated) | — | — | — | — | **PASS** |
| `npm audit --omit=dev` | — | — | — | — | **3 advisories** (see `SECURITY_REMAINING_RISKS.md`) |
| `npm run lint` | — | — | — | — | **BLOCKED** (interactive prompt) |

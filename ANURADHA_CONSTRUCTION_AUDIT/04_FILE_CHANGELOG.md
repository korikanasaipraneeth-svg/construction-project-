# 04 — FILE CHANGELOG
**Project:** Anuradha Construction (`anuradha-construction` v1.0.0)  
**Date:** 2026-12-01  

## 1. Newly Created Files
| File Path | Reason | Technical Summary | Verification |
|---|---|---|---|
| `migrations/006_single_property_video.sql` | Enforce max 1 video per property at DB level | `CREATE UNIQUE INDEX idx_property_media_single_video ON property_media (property_id) WHERE media_type = 'VIDEO'` | **PASS** |
| `src/components/dashboard/PropertyVideoPlayer.tsx` | Inline property video playback | `<video controls playsInline preload="metadata">` with external URL fallback | **PASS** (build/tsc) |
| `src/components/dashboard/PropertyDetailsView.tsx` | Shared Customer & Vendor property details | Unified details view preserving role-specific actions | **PASS** (build/tsc) |
| `src/app/dashboard/vendor/properties/[id]/page.tsx` | Vendor property details route | Renders `<PropertyDetailsView viewerRole="vendor" />` under `VendorDashboardLayout` | **PASS** (build/tsc) |
| `tests/property-video-e2e.test.ts` | End-to-end verification of single-video feature | 6 E2E tests covering upload, signatures, DB constraint, Range streaming, RBAC, cleanup | **PASS** (6/6) |

## 2. Modified Files
| File Path | Reason | Technical Changes | Associated Issue | Verification |
|---|---|---|---|---|
| `src/lib/env.ts` | Video size configuration | Added `maxVideoSizeBytes` (`MAX_VIDEO_UPLOAD_SIZE_BYTES`, 50 MB default) | ISS-02 | **PASS** |
| `src/lib/security.ts` | Video signature verification | Added `detectVideoSignature()` for MP4 (`ftyp`) and WebM (`1A 45 DF A3` + `webm`) | ISS-02 | **PASS** |
| `src/lib/validation.ts` | Schema-level 1-video limit | Added `.refine()` on `propertyUpsertSchema.media` | ISS-02 | **PASS** |
| `src/app/api/documents/route.ts` | Streamed video upload | Added approved-vendor-only `mediaKind=VIDEO` streaming upload to `UPLOAD_STORAGE_DIR` | ISS-02 | **PASS** |
| `src/app/api/property-media/[id]/route.ts` | Streaming, Range, disconnect guard, RBAC | Added `HEAD`, `206`/`416` streaming, `closed` guard, `no-transform`, and `approval_status='APPROVED'` + `is_active=TRUE` check | ISS-01, ISS-02, ISS-03 | **PASS** |
| `src/app/api/properties/[id]/route.ts` | Cross-vendor contact privacy & owner flag | Added `is_owner` and redacted `vendor_phone` for non-owner Vendors | ISS-02 | **PASS** |
| `src/app/api/properties/route.ts` | Latency & cache efficiency | Customer-only `wishlists` `EXISTS` and shared `"public:"` cache key | ISS-05 | **PASS** |
| `src/app/api/vendor/properties/route.ts` & `[id]/route.ts` | 1-video defense & orphan cleanup | Enforced max 1 `VIDEO`, prevented `VIDEO` `is_primary`, cleaned up unreferenced replaced docs | ISS-02 | **PASS** |
| `src/components/dashboard/PropertyWizard.tsx` & `edit/page.tsx` | Vendor video upload UI | Added Step 6 video upload with XHR progress, cancel, retry, preview, replace, remove | ISS-02 | **PASS** |
| `src/components/dashboard/UserExploreClient.tsx` | Image loading latency | Added `loading={idx < 3 ? "eager" : "lazy"}` | ISS-04 | **PASS** |
| `src/app/dashboard/user/properties/[id]/page.tsx` | Customer video playback | Switched to `<PropertyDetailsView viewerRole="customer" />` | ISS-02 | **PASS** |
| `src/components/dashboard/VendorPropertiesClient.tsx` & `mediators/[id]/page.tsx` | Vendor details navigation | Added `View` / `View Details` links to `/dashboard/vendor/properties/[id]` | ISS-02 | **PASS** |
| `src/app/dashboard/admin/properties/page.tsx` | Admin media preview | Added image strip and `PropertyVideoPlayer` to Admin Review modal | ISS-02 | **PASS** |

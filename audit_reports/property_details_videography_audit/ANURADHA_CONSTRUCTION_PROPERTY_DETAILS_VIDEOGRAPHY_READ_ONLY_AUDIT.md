# ANURADHA CONSTRUCTION — PROPERTY DETAILS & VIDEOGRAPHY FEATURE
## PHASE 1: STRICT READ-ONLY AUDIT & ARCHITECTURE REPORT

**Audit Date:** 2026-12-01  
**Project:** Anuradha Construction (`anuradha-construction` v1.0.0)  
**Scope:** Property Listing, Property Details, Property Images, Property Video/Videography, Role-Wise Access, Database & Media Storage  
**Mode:** STRICT READ-ONLY INSPECTION & DOCUMENTATION (Zero modifications performed)

---

## 1. Executive Summary

This read-only audit inspects the current implementation of Property Listing, Property Card Navigation, Property Details, Property Image Upload/Storage/Display, Property Video/Videography, Role-Wise Access Permissions, and PostgreSQL Media Relationships in the **Anuradha Construction** Next.js + PostgreSQL application.

### Key Findings at a Glance
- **Core Stack Verified:** Next.js `^15.5.29` (App Router), React `19.0.0`, TypeScript `^5.7.3`, Tailwind CSS `^3.4.17`, PostgreSQL (`pg ^8.23.1`), Zod `^4.6.7`, Argon2 `^0.45.2`.
- **Property Listing & Customer Details:** Fully implemented for **Customers** (`/dashboard/user/explore` → `/dashboard/user/properties/[id]`), backed by `GET /api/properties` and `GET /api/properties/[id]`.
- **Property Images:** Fully implemented via `PropertyWizard` (`POST /api/documents` with `category=property_media`) → local filesystem (`./storage/uploads`) → `documents` + `property_media` tables → served via `GET /api/property-media/[id]`.
- **Property Video / Videography Status:** **PARTIAL / DISCONNECTED (External URL-only, No File Upload, No Inline Player)**.
  - The PostgreSQL `property_media` table **already supports** `media_type = 'VIDEO'` (`CHECK (media_type IN ('IMAGE', 'VIDEO', 'FLOOR_PLAN', 'BROCHURE'))`).
  - `PropertyWizard.tsx` **already allows attaching external `VIDEO` URLs** (`https://...`), which are saved via `POST`/`PATCH /api/vendor/properties`.
  - **Local video file upload is completely MISSING**: `PropertyWizard.tsx` restricts `<input type="file">` to `.png,.jpg,.jpeg,.webp,.pdf`, `POST /api/documents` rejects video MIME types (`detectFileSignature` only supports PDF, PNG, JPEG, WEBP) and enforces a 5 MB limit (`MAX_UPLOAD_SIZE_BYTES=5242880`), and `GET /api/property-media/[id]` loads the entire file into RAM (`fs.readFile`) with **no HTTP `Range` (206 Partial Content) streaming**.
  - **Video playback UI is PARTIAL**: `src/app/dashboard/user/properties/[id]/page.tsx` renders `videos` only as external `<a href={v.url} target="_blank">` links—no inline `<video>` player or modal exists.
- **Role-Wise UI Gaps:**
  - **Vendors** cannot open `/dashboard/user/properties/[id]` (blocked by `src/app/dashboard/user/layout.tsx` which redirects non-`customer` roles) and have **no property details page** in `/dashboard/vendor/` to preview their own or other mediators' properties.
  - **Admin** can review properties in `/dashboard/admin/properties`, and `GET /api/admin/properties/[id]` returns `media`, but the Admin Review modal **ignores `detail.media`** and only displays legal `documents` and `approvalHistory`.

---

## 2. Audit Scope

This audit covers:
1. Project architecture, frameworks, configuration, and security middleware.
2. Property listing routes, components, APIs, search, filters, sorting, and pagination.
3. Property card click-through navigation and Property Details page behavior.
4. Property image upload, validation, storage, retrieval, and gallery display.
5. Investigation of existing property video/videography support across DB, API, and UI.
6. Role-wise access permissions (`customer`, `vendor`, `admin`, anonymous).
7. Database schema, foreign keys, indexes, and orphaned-media behavior.
8. Security, performance, and reliability risks.
9. Non-invasive architectural recommendations for Phase 2 (Property Videography).

---

## 3. Read-Only Confirmation

**Confirmed:** No files, source code, UI components, styles, routes, database schemas, migrations, records, environment variables, dependencies, or Git state were created, edited, deleted, or executed during this audit. All findings are derived strictly from read-only inspection of the workspace files. Only this audit report file was created.

---

## 4. Verified Project Architecture

| Layer | Verified Technology / Implementation | Evidence File |
|---|---|---|
| Framework | Next.js `^15.5.29` (App Router, `force-dynamic` on API/dashboard routes) | `package.json` |
| UI Library | React `19.0.0`, `lucide-react ^0.475.0`, Tailwind CSS `^3.4.17` | `package.json`, `tailwind.config.ts` |
| Language | TypeScript `^5.7.3` (`strict: true`) | `tsconfig.json` |
| Database | PostgreSQL via `pg ^8.23.1` (`withTransaction`, parameterized queries) | `src/lib/db.ts`, `migrations/` |
| Validation | Zod `^4.6.7` | `src/lib/validation.ts` |
| Authentication | Custom session + refresh token rotation (`anuradha_session`, `anuradha_refresh`, `anuradha_csrf` cookies) + Argon2id + Email OTP MFA | `src/lib/auth.ts`, `src/lib/security.ts` |
| Security Headers | CSP (`media-src 'self' blob:`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, CORS origin check | `src/middleware.ts` |
| File Storage | Local filesystem outside `public/` (`UPLOAD_STORAGE_DIR=./storage/uploads`, `MAX_UPLOAD_SIZE_BYTES=5242880`) | `.env.example`, `src/lib/env.ts`, `src/app/api/documents/route.ts` |
| Email | `nodemailer ^10.6.1` / optional Resend API | `package.json`, `.env.example`, `src/lib/mailer.ts` |
| Testing | Vitest `^5.1.1` | `package.json`, `vitest.config.ts` |

---

## 5. Existing Project Folder Structure Relevant to Properties

```text
migrations/
  001_initial_schema.sql                  # users, roles, permissions, documents, notifications, audit logs
  003_marketplace_platform.sql            # properties, property_media, property_documents, property_approval_history, property_views, wishlists
  004_vendor_properties_perf_indexes.sql  # indexes for vendor properties & property_media image lookup
  005_mediator_network.sql                # vendor_profiles mediator fields, mediator_connections, property_collaborations

src/
  middleware.ts                           # CSP (media-src 'self' blob:), CORS, security headers
  lib/
    auth.ts                               # getAuthContext, getServerAuthContext, requireAuth, requireApprovedVendor
    env.ts                                # getUploadConfig() -> storageDir, maxSizeBytes
    security.ts                           # detectFileSignature(), sanitizeFilename(), sanitizeText()
    validation.ts                         # propertyMediaInputSchema, propertyUpsertSchema
    vendor-properties.ts                  # listVendorProperties(), isSafeMediaUrl()
    mediator-network.ts                   # getMediatorProfileDetail() -> publicListings
    dashboard-data.ts                     # getInitialExploreProperties()
    public-cache.ts                       # in-memory cache for GET /api/properties

  app/
    api/
      documents/route.ts                  # POST /api/documents (uploads), GET /api/documents
      documents/[id]/route.ts             # GET /api/documents/[id], PATCH /api/documents/[id]
      properties/route.ts                 # GET /api/properties (marketplace listing)
      properties/[id]/route.ts            # GET /api/properties/[id] (property details + media)
      property-media/[id]/route.ts        # GET /api/property-media/[id] (serves property_media binary)
      vendor/properties/route.ts          # GET, POST /api/vendor/properties
      vendor/properties/[id]/route.ts     # GET, PATCH, DELETE /api/vendor/properties/[id]
      admin/properties/route.ts           # GET /api/admin/properties
      admin/properties/[id]/route.ts      # GET, PATCH /api/admin/properties/[id]

    dashboard/
      user/
        layout.tsx                        # Restricts /dashboard/user/* strictly to role === "customer"
        explore/page.tsx                  # Customer Explore Properties SSR page
        properties/[id]/page.tsx          # Customer Property Details page
      vendor/
        layout.tsx                        # Restricts /dashboard/vendor/* to role === "vendor" & APPROVED
        properties/page.tsx               # Vendor "My Properties" page
        properties/new/page.tsx           # Add Property (PropertyWizard mode="create")
        properties/[id]/edit/page.tsx     # Edit Property (PropertyWizard mode="edit")
        mediators/[id]/page.tsx           # View another Mediator's profile & publicListings
      admin/
        properties/page.tsx               # Admin Property Management & Approval

  components/dashboard/
    UserExploreClient.tsx                 # Property cards, search, filters, compare, pagination
    VendorPropertiesClient.tsx            # Vendor property table/grid, edit/delete/history
    PropertyWizard.tsx                    # 9-step property registration/edit wizard (Step 6: Media)
```

---

## 6. Property Listing Audit

1. **Routes & Pages:**
   - Customer Marketplace: `/dashboard/user/explore` (`src/app/dashboard/user/explore/page.tsx` → `UserExploreClient.tsx`)
   - Vendor Own Listings: `/dashboard/vendor/properties` (`src/app/dashboard/vendor/properties/page.tsx` → `VendorPropertiesClient.tsx`)
   - Vendor Mediator Network Listings: `/dashboard/vendor/mediators/[id]` (`src/app/dashboard/vendor/mediators/[id]/page.tsx`)
   - Admin Management: `/dashboard/admin/properties` (`src/app/dashboard/admin/properties/page.tsx`)
2. **Backend APIs:**
   - `GET /api/properties` (`src/app/api/properties/route.ts`): Public/Customer marketplace query.
   - `GET /api/vendor/properties` (`src/app/api/vendor/properties/route.ts`): Vendor's own properties (`listVendorProperties`).
   - `GET /api/vendor/mediators/[id]` (`src/lib/mediator-network.ts`): Returns up to 12 `PUBLISHED`/`RESERVED` listings of another vendor.
   - `GET /api/admin/properties` (`src/app/api/admin/properties/route.ts`): Admin view across all statuses (limit 200).
3. **Database Tables:** `properties`, `users`, `vendor_profiles`, `property_media`, `wishlists` (for `in_wishlist`).
4. **Property Card Structure (`UserExploreClient.tsx`):**
   - Primary image (`primary_image` from `property_media` where `media_type = 'IMAGE'`), fallback `<Building2 />` icon.
   - Category badge, Featured badge, Wishlist heart button, Title, Status badge (`StatusBadge`), Location (`locality, city, state`), Total Area + Unit, Bedrooms, Verified Vendor badge, Verified Property badge, Total Price + Price per Sq.Ft, `Compare` button, and `View Details` `<Link>`.
5. **Search, Filtering, Sorting & Pagination (`GET /api/properties` & `UserExploreClient.tsx`):**
   - Search (`q`): `ILIKE` across `title`, `locality`, `city`, `state`, `property_type`, `property_code`.
   - Filters: `location`, `category`, `listingPurpose`, `minPrice`, `maxPrice`, `minArea`, `maxArea`, `bedrooms`, `featured`.
   - Sorting: `newest` (featured first, `published_at DESC`), `price_asc`, `price_desc`, `relevance` (`views_count DESC`).
   - Pagination: Page-based (`page`, `limit` default 12, max 48), Previous/Next buttons.
6. **Visibility Rules (`GET /api/properties`):**
   - Strictly `p.deleted_at IS NULL AND p.status IN ('PUBLISHED', 'RESERVED') AND vp.approval_status = 'APPROVED' AND u.is_active = TRUE`.
   - `DRAFT`, `PENDING_APPROVAL`, `APPROVED` (unpublished), `REJECTED`, `SOLD`, `RENTED`, and `SUSPENDED` properties are **excluded** from `GET /api/properties`.

---

## 7. Property Card Navigation Audit

- **Customer Explore (`UserExploreClient.tsx` line 540–545):**
  - Clicking `View Details` navigates via `<Link href={`/dashboard/user/properties/${p.id}`}>`.
  - Passes the exact UUID `p.id`.
  - Direct URL access and page refresh work for `customer` role because `PropertyDetailsPage` fetches `GET /api/properties/${propertyId}` on mount via `useEffect`.
- **Vendor My Properties (`VendorPropertiesClient.tsx`):**
  - Property cards/rows only have `History`, `Edit`/`Resubmit` (`/dashboard/vendor/properties/${p.id}/edit`), and `Delete` (for `DRAFT`/`REJECTED`). There is **no** `View Details` link.
- **Vendor Mediator Profile (`src/app/dashboard/vendor/mediators/[id]/page.tsx`):**
  - `publicListings` cards only have `Request Collaboration` (if connected). There is **no** `View Details` link, and `primary_image` is not rendered on the card even though `getMediatorProfileDetail` queries it.
- **Admin Properties (`src/app/dashboard/admin/properties/page.tsx`):**
  - Clicking `Review` opens an in-page modal populated from `GET /api/admin/properties/${id}`.

---

## 8. Property Details Page Audit

**File:** `src/app/dashboard/user/properties/[id]/page.tsx`  
**API:** `GET /api/properties/[id]` (`src/app/api/properties/[id]/route.ts`)

### Verified Behavior
- **ID Validation:** API checks `UUID_RE` (returns `400` on invalid UUID, `404` if not found or soft-deleted).
- **Authorization:** API allows `PUBLISHED`, `RESERVED`, `SOLD`, `RENTED` (when vendor is `APPROVED` and `is_active = TRUE`), or any status if caller is the owning `vendor_id` or `admin`. **However**, the frontend route `/dashboard/user/properties/[id]` is wrapped by `src/app/dashboard/user/layout.tsx`, which redirects any non-`customer` role away!
- **States:** Has `loading` (`SkeletonGrid`), empty/error (`EmptyState` "Property Not Available" with Back to Explore), and populated states.
- **Responsiveness:** Uses responsive Tailwind grid (`grid-cols-1 lg:grid-cols-3`, `h-72 sm:h-96`, `grid-cols-2 sm:grid-cols-3`).
- **Displayed Fields:**
  - `property_code`, `title`, `category`, `listing_purpose`, `status`, `full_address`, `vendor_verified`, `property_verified`
  - `description`
  - Specifications: `total_area` + `area_unit`, `property_type`, `plot_dimensions`, `facing`, `bedrooms`, `bathrooms`, `construction_status` (Note: `floors` and `specifications` JSONB are returned by API but not rendered in the specs grid)
  - `amenities`, `highlights`, `nearby_facilities`
  - Media: Image hero + thumbnail strip (`IMAGE`), external link pills for `VIDEO`, `FLOOR_PLAN`, `BROCHURE`
  - Pricing: `total_price`, `price_per_sqft`, `negotiable`, `maintenance_charges`
  - Vendor Info: `vendor_company`, `vendor_name`, `vendor_type`, `vendor_rera`, `vendor_phone` (redacted if unauthenticated; `vendor_email` redacted unless `admin` or `owner`)
  - Location: `locality`, `city`, `state`, `pincode`, `latitude`, `longitude`
  - Actions: `Add to Wishlist`, `Submit Enquiry / Contact Vendor` (`POST /api/user/enquiries`), `Schedule Site Visit` (`POST /api/user/appointments` with `booked_slots` check), `Request Booking` (`POST /api/user/bookings` when `status === "PUBLISHED"`).

---

## 9. Property Image Upload Audit

**Trace:** `PropertyWizard.tsx` (Step 6: Media) → `POST /api/documents` → `storage/uploads` + `documents` table → `POST`/`PATCH /api/vendor/properties` → `property_media` table → `GET /api/properties` / `GET /api/properties/[id]` → `GET /api/property-media/[id]` → `UserExploreClient.tsx` / `PropertyDetailsPage`.

- **Upload UI (`PropertyWizard.tsx` lines 776–793):**
  - File input: `accept=".png,.jpg,.jpeg,.webp,.pdf"`.
  - Calls `handleUploadMediaFile(f, mt)` where `mt` is `"BROCHURE"` for PDF or `"IMAGE"` otherwise.
  - Also supports external URL input (`IMAGE`, `VIDEO`, `FLOOR_PLAN`, `BROCHURE`).
- **Upload API (`POST /api/documents`):**
  - Requires `documents:upload` permission (all roles have it).
  - Rate limit: 20 uploads per 15 minutes (`900s`) per user.
  - Size limit: `MAX_UPLOAD_SIZE_BYTES` (default `5242880` = 5 MB). Returns `413` if exceeded.
  - Magic-byte verification (`detectFileSignature` in `src/lib/security.ts`): Only `application/pdf`, `image/png`, `image/jpeg`, `image/webp`.
  - Computes `sha256_checksum`, writes to `UPLOAD_STORAGE_DIR` (`./storage/uploads/<uuid>.<ext>`), inserts into `documents` with `status = 'pending_review'`.
- **Property Association (`POST`/`PATCH /api/vendor/properties`):**
  - Validates `media` array (max 30 items via `propertyUpsertSchema`).
  - Verifies `documentId` ownership (`WHERE id = ANY($1::uuid[]) AND user_id = $2`).
  - Sets `is_primary = Boolean(m.isPrimary || i === 0)` and `display_order = i`.
  - **Optional:** Image upload is optional (no minimum image count enforced in `propertyUpsertSchema` or `PropertyWizard.tsx`).
- **Gaps in Image Management:**
  - `PropertyWizard.tsx` has no UI to reorder images or change which image is `isPrimary` after upload (only first uploaded image gets `isPrimary: true`).
  - Deleting a media item in `PropertyWizard.tsx` removes it from `property_media` on `PATCH`, but **does not delete** the underlying row in `documents` or file in `storage/uploads/` (orphaned files).

---

## 10. Property Image Storage Audit

- **Storage Location:** Local filesystem outside `public/` at `UPLOAD_STORAGE_DIR` (default `./storage/uploads`). Currently contains 2 `.png` files.
- **Serving Endpoint (`GET /api/property-media/[id]`):**
  - Resolves `property_media` → `properties` → `documents`.
  - Path traversal check: `path.resolve(resolvedRoot, path.basename(row.stored_filename))` verified against `resolvedRoot + path.sep`.
  - Reads entire file into memory via `fs.readFile(filePath)` and returns `NextResponse(fileBuf)` with `X-Content-Type-Options: nosniff`.
  - **Access Control Discrepancy:** Checks `PUBLIC_STATUSES = Set(["PUBLISHED", "RESERVED", "SOLD", "RENTED"])`, but **does NOT check** `vp.approval_status = 'APPROVED'` or `u.is_active = TRUE` (unlike `GET /api/properties/[id]`).

---

## 11. Existing Video Functionality Audit

A full codebase search (`video|videograph|\.mp4|\.webm|\.mov|property_media`) revealed:

| Component / Layer | Current State | Classification |
|---|---|---|
| **Database (`property_media`)** | `media_type VARCHAR(24) CHECK (media_type IN ('IMAGE', 'VIDEO', 'FLOOR_PLAN', 'BROCHURE'))`, `url TEXT`, `document_id UUID`, `caption VARCHAR(200)`, `is_primary BOOLEAN`, `display_order INTEGER` | **PASS (Schema Ready)** |
| **Validation (`validation.ts`)** | `propertyMediaInputSchema` allows `mediaType: z.enum(["IMAGE", "VIDEO", "FLOOR_PLAN", "BROCHURE"])` | **PASS (Schema Ready)** |
| **CSP (`src/middleware.ts`)** | `media-src 'self' blob:` (blocks external HTTPS video streams if loaded in `<video>`!) | **PARTIAL** |
| **Upload UI (`PropertyWizard.tsx`)** | Can attach **external Video URL** (`https://...`) via dropdown. **Cannot upload local video files** (`accept=".png,.jpg,.jpeg,.webp,.pdf"`). | **PARTIAL** |
| **Upload API (`POST /api/documents`)** | Rejects all video files (`detectFileSignature` only allows PDF/PNG/JPEG/WEBP) and caps at 5 MB (`MAX_UPLOAD_SIZE_BYTES=5242880`). | **MISSING (for video)** |
| **Media Serving (`GET /api/property-media/[id]`)** | Uses `fs.readFile()` (full buffer in RAM) and returns `200 OK` without `Accept-Ranges` / `206 Partial Content` streaming. | **MISSING (Range streaming)** |
| **Video Playback UI (`user/properties/[id]/page.tsx`)** | Renders `videos` only as `<a href={v.url} target="_blank">` external links. No `<video>` player, no modal, no poster/thumbnail. | **PARTIAL** |
| **Vendor / Admin Video Viewing** | Vendors have no property details page; Admin Review modal ignores `detail.media`. | **MISSING** |

---

## 12. Role-Wise Permissions Audit

| Capability | Customer (`customer`) | Vendor (`vendor`, APPROVED) | Admin (`admin`) | Unauthenticated |
|---|---|---|---|---|
| Browse public/verified properties (`GET /api/properties`) | **PASS** (`/dashboard/user/explore`) | **API PASS / UI MISSING** (no vendor explore page) | **PASS** (`/dashboard/admin/properties`) | **API PASS** (no public UI) |
| View Property Details UI | **PASS** (`/dashboard/user/properties/[id]`) | **FAIL / MISSING** (redirected from `/dashboard/user/*`; no vendor details route) | **PARTIAL** (Review modal lacks `media`) | **MISSING** (no public details page) |
| View Property Photos | **PASS** (in Explore & Details) | **PARTIAL** (only own primary image in `My Properties`; none in Mediator listings) | **MISSING in UI** (API returns `media`, UI ignores it) | **API PASS** (via `/api/property-media/[id]` if public) |
| View Property Videos | **PARTIAL** (external `<a target="_blank">` link only) | **MISSING** | **MISSING in UI** (API returns `media`, UI ignores it) | **API PARTIAL** (no Range streaming) |
| Upload Property Images | N/A | **PASS** (`PropertyWizard` → `POST /api/documents`) | N/A | Denied (`401`) |
| Upload Property Video Files | N/A | **MISSING** (URL-only in `PropertyWizard`) | N/A | Denied (`401`) |
| View Vendor Contact Info | `vendor_phone` visible (auth); `vendor_email` hidden | Controlled by `contact_privacy` (`HIDDEN`, `CONNECTIONS_ONLY`, `COLLABORATION_ONLY`) | Full (`vendor_email` & `vendor_phone`) | Redacted |
| Enquiries / Site Visits / Bookings | **PASS** (Customer-only endpoints) | N/A (receives leads/appointments/bookings) | Views all | Denied (`401`) |
| Approve / Publish / Reject / Suspend Properties | Denied (`403`) | Denied (`403`, cannot self-publish) | **PASS** (`PATCH /api/admin/properties/[id]`) | Denied (`401`) |

---

## 13. Database & Media Relationship Audit

- **`properties` (`migrations/003_marketplace_platform.sql`):**
  - `id` UUID PK, `vendor_id` UUID FK → `users(id) ON DELETE CASCADE`, `status` (`DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `PUBLISHED`, `REJECTED`, `RESERVED`, `SOLD`, `RENTED`, `SUSPENDED`), `deleted_at TIMESTAMPTZ`.
- **`property_media` (`migrations/003_marketplace_platform.sql`):**
  - `id` UUID PK, `property_id` UUID FK → `properties(id) ON DELETE CASCADE`, `media_type` (`IMAGE`, `VIDEO`, `FLOOR_PLAN`, `BROCHURE`), `url TEXT`, `document_id` UUID FK → `documents(id) ON DELETE SET NULL`, `caption VARCHAR(200)`, `is_primary BOOLEAN`, `display_order INTEGER`.
  - Indexes: `idx_property_media_property (property_id, display_order)` and `idx_property_media_image_lookup (property_id, is_primary DESC, display_order ASC) WHERE media_type = 'IMAGE'`.
- **`documents` (`migrations/001_initial_schema.sql`):**
  - `id` UUID PK, `user_id` UUID FK → `users(id) ON DELETE CASCADE`, `stored_filename` UNIQUE, `mime_type`, `size_bytes INTEGER`, `sha256_checksum CHAR(64)`, `category` (includes `'property_media'`).
- **Orphaned Media Risk:** Soft-deleting a property (`deleted_at = NOW()`) or replacing `property_media` rows on `PATCH /api/vendor/properties/[id]` leaves `documents` rows and disk files in `./storage/uploads` intact with no cleanup job.

---

## 14. Existing Property Workflow

```text
Vendor Registration → Admin Approval (vendor_profiles.approval_status = 'APPROVED')
  → Vendor Access (/dashboard/vendor)
  → Property Registration (PropertyWizard 9 steps: Basic, Location, Specs, Pricing, Amenities, Description, Media [Images/PDF/External URL], Documents, Preview)
  → Property Submission (POST /api/vendor/properties -> DRAFT or PENDING_APPROVAL)
  → Admin Review (/dashboard/admin/properties -> Approve & Publish -> PUBLISHED)
  → Property Listing (/dashboard/user/explore via GET /api/properties)
  → Property Card Click -> Property Details (/dashboard/user/properties/[id] via GET /api/properties/[id])
  → Image Gallery (GET /api/property-media/[id]) + External Video Link (if URL provided)
  → Enquiry / Site Visit / Booking Request
```

---

## 15. Proposed Video Feature Workflow (Future Phase 2)

```text
Vendor in PropertyWizard (Step 6: Media)
  → Selects local video file (MP4 / WebM / MOV) OR external video URL
  → Uploads video via dedicated chunked/streamed upload endpoint (or extended media endpoint)
  → Server validates magic bytes (MP4 ftyp / WebM EBML), size limit (e.g. 50-100 MB), and stores in UPLOAD_STORAGE_DIR
  → Creates documents row + attaches documentId in property_media (media_type = 'VIDEO') on Property Submit/Update
  → Property approved & published by Admin (Admin can preview video in Review Modal!)
  → Authorized viewers (Customer, Owner Vendor, Connected/Authorized Vendor, Admin) open Property Details
  → Inline HTML5 <video controls preload="metadata"> player streams via HTTP 206 Range requests from GET /api/property-media/[id]
```

---

## 16. Current Implementation Status Matrix

| Finding ID | Feature | Status | Evidence | File Path | Component / API / Model | Current Behavior | Gap | Impact | Recommendation | Priority |
|---|---|---|---|---|---|---|---|---|---|---|
| **AUD-01** | Property Listing (Customer) | **PASS** | Server + client filtering, sorting, pagination | `src/components/dashboard/UserExploreClient.tsx`, `src/app/api/properties/route.ts` | `UserExploreClient`, `GET /api/properties` | Lists `PUBLISHED`/`RESERVED` properties of `APPROVED` active vendors | None | Low | Keep intact | Low |
| **AUD-02** | Property Details (Customer) | **PASS** | Dedicated `[id]` page with full specs, gallery, actions | `src/app/dashboard/user/properties/[id]/page.tsx`, `src/app/api/properties/[id]/route.ts` | `PropertyDetailsPage`, `GET /api/properties/[id]` | Loads property, images, vendor info, enquiry/visit/booking | `floors` & `specifications` JSONB not rendered; video is link-only | Medium | Add inline video section & render `floors` | Medium |
| **AUD-03** | Property Image Upload & Gallery | **PASS** | Magic-byte check, local storage, thumbnail switcher | `src/components/dashboard/PropertyWizard.tsx`, `src/app/api/documents/route.ts`, `src/app/api/property-media/[id]/route.ts` | `PropertyWizard`, `POST /api/documents`, `GET /api/property-media/[id]` | Uploads PNG/JPEG/WEBP (≤5 MB) and displays gallery | No UI to reorder images or change primary image; orphan files on delete | Low | Add reorder/primary toggle & cleanup in future | Low |
| **AUD-04** | Video Upload (Local File) | **MISSING** | `<input accept=".png,.jpg,.jpeg,.webp,.pdf">`, `detectFileSignature` lacks video | `src/components/dashboard/PropertyWizard.tsx`, `src/app/api/documents/route.ts`, `src/lib/security.ts` | `PropertyWizard`, `POST /api/documents`, `detectFileSignature` | Only external `VIDEO` URLs can be attached; local video files rejected | No video file input, no video magic-byte check, 5 MB cap too small | **High** | Add video upload flow (50–100 MB), MP4/WebM magic-byte check, progress bar | **Critical** |
| **AUD-05** | Video Streaming (HTTP Range) | **MISSING** | `fs.readFile(filePath)` loads entire file into RAM | `src/app/api/property-media/[id]/route.ts` | `GET /api/property-media/[id]` | Returns full `200 OK` buffer; no `Range` / `206 Partial Content` | Seeking fails in browsers; large videos can OOM Node.js process | **High** | Implement `fs.createReadStream` with `Range` (`206`) & `Accept-Ranges: bytes` | **Critical** |
| **AUD-06** | Video Player UI | **PARTIAL** | Renders `<a href={v.url} target="_blank">` | `src/app/dashboard/user/properties/[id]/page.tsx` | `PropertyDetailsPage` (lines 487–498) | Opens video URL in new tab instead of inline player | No `<video>` player, no `preload="metadata"`, no error fallback | Medium | Add responsive `<video controls preload="metadata">` player | **High** |
| **AUD-07** | Vendor Property Details Access | **MISSING** | `user/layout.tsx` blocks non-customers; no vendor details page | `src/app/dashboard/user/layout.tsx`, `src/app/dashboard/vendor/properties/`, `src/app/dashboard/vendor/mediators/[id]/page.tsx` | `UserDashboardLayout`, `VendorPropertiesClient`, `MediatorProfilePage` | Vendors cannot view property details/media for own or other vendors' listings | No vendor-accessible property details route | **High** | Add shared/vendor property details view (`/dashboard/vendor/properties/[id]`) | **High** |
| **AUD-08** | Admin Media Preview | **PARTIAL** | `GET /api/admin/properties/[id]` returns `media`, UI ignores it | `src/app/dashboard/admin/properties/page.tsx`, `src/app/api/admin/properties/[id]/route.ts` | `AdminPropertiesPage` (lines 357–403) | Admin Review modal shows legal docs & history, not images/videos | Admin cannot inspect property photos/videos before approving | **High** | Render `detail.media` (images + video player) in Admin Review modal | **High** |
| **AUD-09** | Media Endpoint Vendor Status Check | **FAIL** | Checks `property_status` only, not `vendor_profiles.approval_status` | `src/app/api/property-media/[id]/route.ts` | `GET /api/property-media/[id]` | Serves media for `PUBLISHED` properties even if vendor is suspended/unapproved | Inconsistent with `GET /api/properties/[id]` | Medium | Join `users` & `vendor_profiles` to enforce `approval_status = 'APPROVED'` | **High** |
| **AUD-10** | CSP `media-src` Policy | **PARTIAL** | `media-src 'self' blob:` | `src/middleware.ts` (line 33) | `CSP_HEADER` | Blocks external HTTPS video URLs if rendered in `<video>` | External video URLs will fail CSP if played inline | Medium | Keep `'self'` for hosted videos; only allow trusted origins if needed | Medium |

---

## 17. Missing Features List

1. Local video file upload UI in `PropertyWizard.tsx` (with upload progress bar, file size/type validation, and preview).
2. Backend video upload support (MP4/WebM/MOV magic-byte validation and higher size limit, e.g. 50–100 MB, without raising image/PDF limits).
3. HTTP `206 Partial Content` (`Range` header) streaming in `GET /api/property-media/[id]`.
4. Inline HTML5 `<video>` player in Property Details (`PropertyDetailsPage`).
5. Vendor-accessible Property Details page (for own properties and authorized mediator listings).
6. Admin media preview (images + video) inside `/dashboard/admin/properties` Review modal.
7. Media orphan cleanup when `property_media` rows are removed or properties are soft-deleted.

---

## 18. Bugs and Risks

1. **Full-File Buffering (`fs.readFile`):** `GET /api/property-media/[id]` reads the entire file into memory. Serving a 50–100 MB video to multiple concurrent users would cause severe memory spikes / OOM crashes.
2. **Access Control Mismatch:** `GET /api/property-media/[id]` does not verify `vp.approval_status = 'APPROVED'` or `u.is_active = TRUE` when serving `PUBLIC_STATUSES` media.
3. **Orphaned Disk Files:** Editing a property (`PATCH /api/vendor/properties/[id]`) deletes and re-inserts `property_media` rows, leaving removed `documents` rows and disk files orphaned.
4. **CSP Block on External Videos:** `middleware.ts` sets `media-src 'self' blob:`, which blocks external HTTPS video URLs if placed in `<video src="https://...">`.

---

## 19. Security Findings

- **Strengths:** Magic-byte file signature verification (`detectFileSignature`), path traversal defense (`path.resolve` prefix check), `X-Content-Type-Options: nosniff`, `SHA-256` checksums, IDOR ownership checks on `documentId`, rate limiting on uploads (`20 / 15 min`), and strict vendor approval checks (`requireApprovedVendor`).
- **Risks for Video:** Raising `MAX_UPLOAD_SIZE_BYTES` globally would allow 100 MB PDFs/images. Video uploads must have a **separate size limit** and **strict MP4 (`ftyp`) / WebM (`1A 45 DF A3`) magic-byte validation** to prevent disguised executables/HTML.

---

## 20. Performance Findings

- `UserExploreClient.tsx` properly uses `fetchPriority="high"` for top 3 cards, debounced search (`250ms`), and `AbortController`.
- `GET /api/properties` uses an in-memory public cache (`public-cache.ts`) and lateral join with `idx_property_media_image_lookup`.
- **Video Risk:** Loading `<video preload="auto">` on property details would waste mobile bandwidth. Always use `preload="metadata"` so video bytes are only streamed when the user clicks Play.

---

## 21. Recommended Future Architecture (Phase 2)

1. **Zero Schema Migration Needed:** `property_media` already has `media_type = 'VIDEO'`, `document_id`, `url`, `caption`, `is_primary`, and `display_order`.
2. **Dedicated Video Upload Endpoint (or `category=property_video`):** Keep `MAX_UPLOAD_SIZE_BYTES` (5 MB) for documents/images, and introduce a dedicated `MAX_VIDEO_UPLOAD_SIZE_BYTES` (e.g., `52428800` = 50 MB or `104857600` = 100 MB) for `property_video`, using streaming/disk write rather than holding multiple copies in RAM.
3. **HTTP Range Streaming:** Upgrade `GET /api/property-media/[id]` to parse `request.headers.get("range")` and stream chunks via `fs.createReadStream(filePath, { start, end })` with `206 Partial Content`, `Content-Range`, `Accept-Ranges: bytes`, and `Content-Length`.
4. **Reusable Property Details Component:** Extract the property details view into a shared component used by Customer (`/dashboard/user/properties/[id]`), Vendor (`/dashboard/vendor/properties/[id]`), and Admin Review modal so all authorized roles can view photos and videos without breaking role layouts.

---

## 22. Proposed UI Integration Points

1. `src/components/dashboard/PropertyWizard.tsx` (Step 6: Media): Add a dedicated "Upload Property Walkthrough Video (MP4/WebM)" dropzone with `XMLHttpRequest` upload progress bar alongside existing Photo/Brochure upload and External URL input.
2. `src/app/dashboard/user/properties/[id]/page.tsx`: Upgrade the `videos` section from `<a>` links to an inline HTML5 `<video controls playsInline preload="metadata">` player with caption and fallback link.
3. `src/app/dashboard/vendor/properties/[id]/page.tsx` (New route) + links from `VendorPropertiesClient.tsx` and `src/app/dashboard/vendor/mediators/[id]/page.tsx`: Allow Vendors to view full property details + video.
4. `src/app/dashboard/admin/properties/page.tsx`: Render `detail.media` (images + video player) inside the Admin Review modal.

---

## 23. Proposed API Integration Points

1. `POST /api/documents` (or new `POST /api/vendor/property-videos`): Accept `video/mp4` and `video/webm` (magic-byte verified), enforce video-specific max size, store in `UPLOAD_STORAGE_DIR`, and return `document` metadata.
2. `GET /api/property-media/[id]`: Add `Range` (`206 Partial Content`) streaming support and add `vp.approval_status = 'APPROVED' AND u.is_active = TRUE` check for public status access.
3. `GET /api/properties/[id]`: Already returns `media` including `media_type = 'VIDEO'`—no breaking changes needed.

---

## 24. Proposed Database Integration Points

- **No schema changes required.** `property_media` (`migrations/003_marketplace_platform.sql`) already supports `media_type = 'VIDEO'` and `document_id REFERENCES documents(id)`.
- Optional future index: `CREATE INDEX IF NOT EXISTS idx_property_media_video_lookup ON property_media (property_id, display_order ASC) WHERE media_type = 'VIDEO';`

---

## 25. Backward Compatibility & Project Protection

- Properties without videos (`videos.length === 0`) will continue working identically.
- Existing external video URLs (`property_media.url` with `document_id IS NULL`) will continue working alongside uploaded videos (`document_id IS NOT NULL`).
- Existing Vendor registration, Admin approval, and property publishing workflows remain 100% untouched.

---

## 26. Prioritized Future Implementation Plan

1. **Phase 2A (Backend & Streaming):** Implement MP4/WebM magic-byte detection, video upload endpoint with size limit, and `Range` (`206`) streaming + vendor-approval check in `GET /api/property-media/[id]`.
2. **Phase 2B (Vendor Upload UI):** Add video upload + progress bar in `PropertyWizard.tsx` (Step 6).
3. **Phase 2C (Playback & Cross-Role Viewing):** Add inline `<video>` player in Property Details, add Vendor Property Details route, and add media preview to Admin Review modal.

---

## 27. Testing Requirements for the Future Implementation

- Upload valid `.mp4` / `.webm` → verify `201`, magic-byte check, DB rows in `documents` & `property_media`.
- Upload disguised `.exe`/`.html` renamed to `.mp4` → verify `422` rejection.
- Upload oversized video → verify `413` rejection.
- Request `GET /api/property-media/[id]` with `Range: bytes=0-1023` → verify `206 Partial Content` and `Content-Range`.
- Verify `DRAFT` / `PENDING_APPROVAL` property video is `403` for other users/vendors and `200`/`206` for owner Vendor & Admin.
- Verify mobile playback (`playsInline`, `preload="metadata"`).

---

## 28. Exact File Paths & Evidence

- `package.json`, `tsconfig.json`, `next.config.mjs`, `.env.example`
- `migrations/001_initial_schema.sql`, `migrations/003_marketplace_platform.sql`, `migrations/004_vendor_properties_perf_indexes.sql`, `migrations/005_mediator_network.sql`
- `src/middleware.ts`, `src/lib/auth.ts`, `src/lib/env.ts`, `src/lib/security.ts`, `src/lib/validation.ts`, `src/lib/vendor-properties.ts`, `src/lib/mediator-network.ts`
- `src/app/api/properties/route.ts`, `src/app/api/properties/[id]/route.ts`, `src/app/api/property-media/[id]/route.ts`, `src/app/api/documents/route.ts`
- `src/app/api/vendor/properties/route.ts`, `src/app/api/vendor/properties/[id]/route.ts`, `src/app/api/admin/properties/route.ts`, `src/app/api/admin/properties/[id]/route.ts`
- `src/app/dashboard/user/layout.tsx`, `src/app/dashboard/user/explore/page.tsx`, `src/app/dashboard/user/properties/[id]/page.tsx`
- `src/app/dashboard/vendor/layout.tsx`, `src/app/dashboard/vendor/properties/[id]/edit/page.tsx`, `src/app/dashboard/vendor/mediators/[id]/page.tsx`, `src/app/dashboard/admin/properties/page.tsx`
- `src/components/dashboard/UserExploreClient.tsx`, `src/components/dashboard/VendorPropertiesClient.tsx`, `src/components/dashboard/PropertyWizard.tsx`

---

## 29. Final Audit Conclusion

The **Anuradha Construction** platform already has a solid, security-hardened foundation for property listings, property details, and property images, and **its PostgreSQL schema (`property_media`) and Zod validation (`propertyMediaInputSchema`) are already prepared for `VIDEO` media**. However, **local video file upload, HTTP Range (`206`) video streaming, inline `<video>` playback, Vendor property details viewing, and Admin media preview are currently missing or incomplete**. Implementing these in Phase 2 will require no destructive schema changes and will integrate cleanly into the existing `PropertyWizard`, `/api/documents` / `/api/property-media/[id]`, and dashboard views.

**END OF PHASE 1 READ-ONLY AUDIT REPORT — AWAITING USER REVIEW & APPROVAL BEFORE ANY PHASE 2 IMPLEMENTATION.**

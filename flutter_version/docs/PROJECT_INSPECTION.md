# Project Inspection (Read-Only Baseline)

**Inspection Date:** 2026-11-28  
**Original Project Root:** `c:\Users\korik\OneDrive\Desktop\na bangram project 💋💋💋`  
**Baseline Snapshot:** `1502` original files SHA-256 hashed in memory/scratch prior to creating `flutter_version/`.  
**Repository VCS:** No `.git` directory present in workspace root.

## Existing Stack Verified
- **Web Framework:** `next: ^15.5.29` (App Router), `react: 19.0.0`, `typescript: ^5.7.3`, `tailwindcss: ^3.4.17`
- **Database:** PostgreSQL (`pg: ^8.23.1`) via `src/lib/db.ts` and SQL migrations in `migrations/`
- **Authentication & Security:**
  - Argon2id password hashing (`src/lib/security.ts`)
  - Opaque SHA-256 hashed HTTP-only session (`anuradha_session`, 8h TTL / 30m inactivity) and refresh (`anuradha_refresh`, 7d TTL, token-family rotation & reuse revocation) cookies
  - Double-submit CSRF token (`anuradha_csrf` cookie + `X-CSRF-Token` header on state-changing requests)
  - Role-Based Access Control (`customer`, `vendor`, `advisor`, `admin`) via `requireAuth` & `requireApprovedVendor` (`src/lib/auth.ts`)
  - Request origin verification (`validateOrigin` permits native mobile requests omitting browser `Origin`, while strictly enforcing CSRF & session cookies)
  - 6-digit HMAC-SHA256 OTP (`otp_tokens`) for email verification, login MFA, and password recovery
  - Zod schema validation (`src/lib/validation.ts`)
- **Mail & Notifications:** `nodemailer: ^10.6.1` (`src/lib/mailer.ts`) + PostgreSQL `notifications` table
- **Roles & Modules Discovered:**
  - **Public / Guest:** Architectural portfolio (`/api/projects`), published verified properties (`/api/properties`, `/api/properties/[id]`), consultation requests (`/api/consultations`), health check (`/api/health`)
  - **Authentication:** Login, Customer KYC registration, Vendor B2B registration, Email verification OTP, Login MFA OTP, Forgot Password OTP + Reset Password, Refresh session, Change Password, Profile (`/api/auth/*`, `/api/profile`)
  - **Buyer (`customer`):** Dashboard, Explore + Search + Filters + Sorting, Property Details + Video/Brochure/Slot checks, Wishlist, Enquiries + Threaded Messaging, Site Visit Appointments + Reschedule/Cancel, Property Bookings + Cancellation, Support Queries, Notifications
  - **Vendor / Mediator (`vendor`):** Approval Gating (`/api/vendor/status` + resubmission until `APPROVED`), Vendor Dashboard, Property Creation/Editing/Deletion (`PENDING_APPROVAL` — cannot self-publish), Leads & Enquiry Replies, Appointments workflow, Bookings workflow, Analytics, Mediator Working Locations, Mediator Network Discovery, Connection Requests & Connections, Property Collaborations Workspace & Document Sharing, Document Upload (`/api/documents`)
  - **Admin (`admin`):** Admin Dashboard & Analytics, User Management & RBAC/Lockout/Suspend, Vendor Approval/Rejection/Document-Request/Suspension, Property Approval/Publish/Reject/Feature/Unpublish/Suspend, Enquiries & Appointments & Bookings Oversight, Support Queries Resolution, Platform Settings & RBAC Matrix, Security Audit Logs (`/api/admin/audit-logs`)

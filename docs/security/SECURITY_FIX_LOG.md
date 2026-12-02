# SECURITY FIX LOG
**Date:** 2026-12-01  

| Fix ID | Vulnerability | Affected File(s) | Root Cause | Fix Applied | Verification |
|---|---|---|---|---|---|
| **SEC-01** | Account enumeration on password reset | `src/app/api/auth/forgot-password/route.ts` | `emailDelivery` returned `"smtp"` for active users and `"unconfigured"` for unknown emails | Initialized `const emailChannel = getActiveEmailChannel()` before checking `userRes` | `security-hardening-e2e.test.ts` (**PASS**) |
| **SEC-02** | Unsafe URL schemes (`javascript:`, `data:`) in profile URLs | `src/lib/validation.ts` (`profileUpdateSchema`) | `avatarUrl` and `logoUrl` accepted arbitrary strings up to 500 chars | Added `.refine()` allowing only `""`, relative `/...`, or `http(s)://` | `security-hardening-e2e.test.ts` (**PASS**) |
| **SEC-03** | Public media endpoint lacked vendor approval/active check | `src/app/api/property-media/[id]/route.ts` | Only `properties.status` was checked for `PUBLIC_STATUSES` | Joined `users` & `vendor_profiles` to require `approval_status = 'APPROVED' AND is_active = TRUE` | `property-video-e2e.test.ts` (**PASS**) |
| **SEC-04** | Non-owner Vendor could view `vendor_phone` via `/api/properties/[id]` | `src/app/api/properties/[id]/route.ts` | `vendor_phone` was returned to any authenticated user | Redacted `vendor_phone` when `auth.user.role === "vendor"` and `!isOwner` | Code inspection & `property-video-e2e.test.ts` (**PASS**) |

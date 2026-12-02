# API Integration Map (Flutter -> Existing Next.js Backend)

All endpoints below belong to the unmodified existing Next.js 15 backend (`src/app/api/**`).  
Authentication uses session cookies (`anuradha_session`, `anuradha_refresh`, `anuradha_csrf`) managed by `DioCookieManager` + persisted securely via `flutter_secure_storage`, with automatic `X-CSRF-Token` injection on mutations (`POST`, `PATCH`, `DELETE`) and transparent `POST /api/auth/refresh` retry on `401`.

## 1. Public & Health Endpoints
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Backend & PostgreSQL health check |
| `GET` | `/api/projects` | Architectural portfolio projects (`category`, `q`, `includeMasterplan`) |
| `GET` | `/api/properties` | Published verified properties (`q`, `location`, `category`, `listingPurpose`, `minPrice`, `maxPrice`, `minArea`, `maxArea`, `bedrooms`, `featured`, `sort`, `page`, `limit`) |
| `GET` | `/api/properties/:id` | Single property details, media array, and `booked_slots` |
| `POST` | `/api/consultations` | Create architectural consultation inquiry |

## 2. Authentication, Session & Profile Endpoints
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register `customer` or `vendor` + dispatch email OTP |
| `POST` | `/api/auth/verify-email` | Verify 6-digit registration OTP |
| `POST` | `/api/auth/login` | Sign in (returns session or `mfaRequired` + `challengeToken`) |
| `POST` | `/api/auth/verify-mfa` | Verify 6-digit MFA OTP & issue session cookies |
| `POST` | `/api/auth/forgot-password` | Request 60s password-reset OTP |
| `POST` | `/api/auth/verify-otp` | Verify reset OTP -> returns `resetToken` |
| `POST` | `/api/auth/reset-password` | Reset password with `resetToken` & revoke sessions |
| `GET` | `/api/auth/me` | Current user, profile, role, `vendorApprovalStatus`, `csrfToken`, unread counts |
| `POST` | `/api/auth/refresh` | Rotate refresh & session tokens |
| `POST` | `/api/auth/logout` | Revoke session & clear cookies |
| `POST` | `/api/auth/change-password` | Authenticated password rotation |
| `GET` / `PATCH` | `/api/profile` | Read & update user/customer/vendor profile fields & MFA toggle |
| `GET` / `PATCH` | `/api/notifications` | Fetch notifications & mark read (`id` or `markAll`) |
| `GET` / `POST` | `/api/documents` | List & multipart upload verified documents (magic-byte checked) |
| `GET` | `/api/queries` | User/Vendor support tickets (`POST` to create ticket) |

## 3. Buyer (`customer`) Endpoints
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/user/dashboard` | Buyer KPIs, recommended, recently viewed, featured, upcoming visits, notifications |
| `GET` / `POST` | `/api/user/wishlist` | List saved wishlist properties / Save property (`propertyId`) |
| `DELETE` | `/api/user/wishlist/:propertyId` | Remove from wishlist |
| `GET` / `POST` | `/api/user/enquiries` | List & create property enquiries |
| `GET` / `POST` / `PATCH` | `/api/user/enquiries/:id` | Read thread, send reply, withdraw/close |
| `GET` / `POST` | `/api/user/appointments` | List & schedule site visit appointments (conflict-checked) |
| `PATCH` | `/api/user/appointments/:id` | `RESCHEDULE`, `CANCEL`, or `COMPLAINT` |
| `GET` / `POST` | `/api/user/bookings` | List & submit booking requests |
| `PATCH` | `/api/user/bookings/:id` | Cancel booking request |

## 4. Vendor & Mediator (`vendor`) Endpoints
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` / `POST` | `/api/vendor/status` | Unapproved/pending vendor status, docs, history & resubmission |
| `GET` | `/api/vendor/dashboard` | Approved vendor KPIs, status overview, performance, leads, visits, bookings |
| `GET` / `POST` | `/api/vendor/properties` | Vendor property listings (`submitForApproval` creates `DRAFT` or `PENDING_APPROVAL`) |
| `GET` / `PATCH` / `DELETE` | `/api/vendor/properties/:id` | Inspect, edit, or soft-delete own property |
| `GET` | `/api/vendor/leads` | Buyer leads inbox (`status`, `q`) |
| `GET` / `PATCH` / `POST` | `/api/vendor/leads/:id` | Lead detail + enquiry messages, update status/priority/notes, reply to buyer |
| `GET` | `/api/vendor/appointments` | Vendor site visits (`status`) |
| `PATCH` | `/api/vendor/appointments/:id` | `CONFIRM`, `REJECT`, `RESCHEDULE`, `COMPLETE`, `NO_SHOW` |
| `GET` | `/api/vendor/bookings` | Incoming property bookings |
| `PATCH` | `/api/vendor/bookings/:id` | Update booking/payment status (`REQUESTED`..`COMPLETED`) |
| `GET` | `/api/vendor/analytics` | Views, enquiries, wishlists, 6-month trend |
| `GET` / `PATCH` | `/api/vendor/mediator-profile` | Mediator code, bio, experience, privacy settings (`contactPrivacy`, `profileVisibility`) |
| `GET` / `PATCH` | `/api/vendor/locations` | Structured Indian location catalog & vendor working locations |
| `GET` | `/api/vendor/mediators` | Location & specialization mediator discovery |
| `GET` | `/api/vendor/mediators/:id` | Authorized mediator profile view & public listings (privacy enforced server-side) |
| `GET` / `POST` | `/api/vendor/connections` | Accepted connections list / Send connection request (`recipientId`) |
| `GET` | `/api/vendor/connections/requests` | Connection request inbox/outbox (`box`: `incoming`, `sent`, `accepted`, `rejected`, `cancelled`) |
| `PATCH` | `/api/vendor/connections/:id` | `ACCEPT`, `REJECT`, `CANCEL`, `REMOVE` |
| `GET` / `POST` | `/api/vendor/collaborations` | Property collaborations list / Request collaboration on connected mediator listing |
| `GET` / `PATCH` | `/api/vendor/collaborations/:id` | Collaboration workspace + `ACCEPT`/`REJECT`/`CANCEL`/`COMPLETE`/`CLOSE` |
| `POST` | `/api/vendor/collaborations/:id/activities` | Post workspace update or share owned vault document |

## 5. Platform Admin (`admin`) Endpoints
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/admin/dashboard` | Admin KPIs, pending vendor/property queues, recent registrations, logs, growth |
| `GET` | `/api/admin/users` | All platform users (`q`, `status`, `role`) |
| `PATCH` | `/api/admin/users/:id` | Role update, activate/suspend, unlock lockout, KYC/compliance status |
| `GET` | `/api/admin/vendors` | Vendor governance queue (`status`, `q`) |
| `GET` / `PATCH` | `/api/admin/vendors/:id` | Detailed vendor inspection + `APPROVE`, `REJECT`, `REQUEST_DOCUMENTS`, `SUSPEND`, `REACTIVATE` |
| `GET` | `/api/admin/properties` | All platform listings (`tab`, `category`, `q`) |
| `GET` / `PATCH` | `/api/admin/properties/:id` | Detailed property audit + `APPROVE_AND_PUBLISH`, `REJECT`, `REQUEST_DOCUMENTS`, `UNPUBLISH`, `SUSPEND`, `FEATURE`, `UNFEATURE` |
| `GET` | `/api/admin/enquiries` | Buyer-vendor enquiry SLA oversight |
| `GET` | `/api/admin/appointments` | Site visit oversight (`status`, `date`, `complaints`) |
| `GET` | `/api/admin/bookings` | Booking oversight (`q`, `status`, `disputes`) |
| `PATCH` | `/api/admin/bookings/:id` | Admin dispute/status override |
| `GET` | `/api/admin/queries` | Support queries (`status`, `category`, `priority`, `q`) |
| `GET` / `PATCH` / `POST` | `/api/admin/queries/:id` | Inspect thread, update status/priority/notes/resolution, reply |
| `GET` | `/api/admin/analytics` | Category, location, and 6-month platform analytics |
| `GET` / `PATCH` | `/api/admin/settings` | Platform settings (`platform_profile`, `security_config`, `notification_preferences`) & RBAC matrix |
| `GET` | `/api/admin/audit-logs` | Append-only security audit trail |

## Missing Backend APIs / Notes
- No missing backend APIs block core native User, Vendor, Mediator, or Admin workflows; every screen maps directly to existing authorized endpoints above.
- **Note on Property Image Editing/Upload on Mobile:** Uploading images uses `POST /api/documents` (`category=property_media` or `property_ownership`), then attaches the returned `document.id` into the property payload submitted to `POST/PATCH /api/vendor/properties`.

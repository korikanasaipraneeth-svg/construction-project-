# Security & Privacy Audit — Flutter Android Client

## 1. Transport Security
- **Android Manifest & Network Config**: `android:usesCleartextTraffic="false"` paired with `res/xml/network_security_config.xml`. Cleartext HTTP is permitted strictly for loopback/emulator testing domains (`10.0.2.2`, `127.0.0.1`, `localhost`). All production traffic requires TLS (HTTPS).
- **Client URL Guard**: `AppConfig.validateBaseUrl` blocks saving or initializing non-local plain `http://` endpoints in `kReleaseMode`.

## 2. Session, Cookie & CSRF Protection
- **No Plaintext Credentials**: Passwords are never saved to local storage, logs, or state persistence.
- **Encrypted Token Storage**: Session cookies, refresh cookies, and CSRF tokens are persisted exclusively via `FlutterSecureStorage` configured with `AndroidOptions(encryptedSharedPreferences: true)`.
- **Double-Submit CSRF Protection**: `ApiClient.request` extracts `anuradha_csrf` from `CookieJar` or JSON login/refresh responses and attaches `X-CSRF-Token` automatically to every `POST`, `PATCH`, and `DELETE` call.
- **Single-Flight Session Refresh**: Concurrent `401 Unauthorized` responses serialize on a shared `Completer<bool>` calling `POST /api/auth/refresh`, clearing stored credentials and resetting auth state if refresh fails.

## 3. Server-Verified RBAC & Approval Enforcement
- Client UI routes strictly by server `GET /api/auth/me` role & `vendorApprovalStatus` fields; every protected route also relies unconditionally on server-side `requireAuth`, `requireApprovedVendor`, and database IDOR checks.
- Vendors in `PENDING_APPROVAL`, `DOCUMENTS_REQUIRED`, `REJECTED`, or `SUSPENDED` cannot open property creation, lead CRM, or mediator discovery routes.
- Vendor property submissions support `DRAFT` or `PENDING_APPROVAL` only — publishing remains exclusively an Admin permission (`APPROVE_AND_PUBLISH`).

## 4. Mediator Contact Privacy
- Mediator profile cards (`MediatorSummary`), profile detail (`MediatorDetailScreen`), and collaboration workspaces (`CollaborationWorkspaceScreen`) never request or synthesize private contact details locally.
- Email, phone, and business office address render strictly from server-authorized `contactInfo` / `participants` fields (`null` = locked badge displayed).

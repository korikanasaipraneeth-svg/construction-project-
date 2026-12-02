# Anuradha Construction — Native Flutter Android Application

An isolated, production-grade native Flutter Android client for the **Anuradha Construction** platform, created inside `flutter_version/` with **zero modifications** to the existing Next.js 15 backend (`src/`), database schema, or web frontend.

---

## Architecture Overview

- **State Management**: `Provider` (`ThemeProvider`, `AuthProvider`, `MarketplaceService`)
- **Networking**: `Dio` + `CookieJar` (`dio_cookie_manager`) implementing the exact web protocol:
  - HttpOnly session & refresh cookies (`anuradha_session`, `anuradha_refresh`)
  - `X-CSRF-Token` double-submit header on every mutating request (`POST`, `PATCH`, `DELETE`)
  - Single-flight token refresh retry on HTTP `401` via `POST /api/auth/refresh`
  - Strict release-build HTTPS enforcement for non-local hosts in `AppConfig.validateBaseUrl`
- **Local Storage**: `FlutterSecureStorage` with `AndroidOptions(encryptedSharedPreferences: true)` (falls back safely to in-memory test map when running headless). Never stores plaintext passwords or unauthorized mediator contacts.
- **Role-Based Navigation Gate (`RoleGate` in `lib/app/app.dart`)**:
  - **Guest (`user == null`)**: `GuestHomeScreen` (Architectural Showcase, Portfolio, Featured Marketplace, Private Consultation, Explore)
  - **Buyer (`customer`)**: `UserShell` (Dashboard, Property Explorer, Wishlist / Enquiries / Visits / Bookings, Profile & Security)
  - **Unapproved Vendor (`vendorApprovalStatus != 'APPROVED'`)**: Strictly locked to `VendorPendingScreen` (Status tracker, KYC/RERA document vault, resubmission workflow)
  - **Approved Vendor (`vendorApprovalStatus == 'APPROVED'`)**: `VendorShell` (Overview + Analytics, Property CRUD, Mediator Network & Collaborations, Leads/Visits/Bookings Workflow, Profile & Privacy)
  - **Admin (`admin`)**: `AdminShell` (Control Center KPIs, Vendor & Property Approval Queues, User/Enquiry/Visit/Booking/Query Oversight, Analytics, Security Audit Logs, RBAC Matrix)

---

## Folder Structure (`flutter_version/`)

```
flutter_version/
├── android/                  # Android Gradle build & network security config (minSdk 24)
├── assets/images/            # Isolated copies of Anuradha emblem & hero poster
├── docs/                     # Inspection, API map, SDK, Security, Test & Implementation docs
├── integration_test/         # End-to-end Flutter smoke tests
├── lib/
│   ├── app/                  # Root MultiProvider + RoleGate router
│   ├── core/                 # AppConfig, ApiClient, ApiException, SecureStorageService, Formatters
│   ├── features/             # Splash, Home, Auth, Properties, User, Vendor, Mediator, Admin, Profile
│   ├── shared/               # Typed models, AuthProvider, MarketplaceService, ThemeProvider, Widgets
│   └── theme/                # Luxury Navy (#040B15 / #0B1F3A) + Gold (#D4A72C) Light & Dark themes
└── test/                     # Unit, API security, and responsive widget test suites
```

---

## Running & Building Locally

### 1. Ensure Backend Is Running
From the original project root (`..`), keep the unmodified Next.js server running (default `http://localhost:3000`, reachable from the Android emulator at `http://10.0.2.2:3000` or your LAN IP / HTTPS production host).

### 2. Configure Backend Endpoint in the App
- **Compile-time production URL**:
  ```bash
  flutter build apk --release --dart-define=API_BASE_URL=https://your-domain.com
  ```
- **Runtime (Debug / QA)**: Tap the server icon on the Guest AppBar, Auth screen, or Profile -> *Backend API Endpoint* to update & health-check (`/api/auth/me`) without rebuilding.

### 3. Static Analysis & Tests
```bash
cd flutter_version
flutter pub get
dart format .
dart analyze
flutter test
```

### 4. Production Release Signing Setup
Currently, `android/app/build.gradle.kts` falls back to Flutter's default debug signing config so `flutter build apk --release` produces an unsigned/debug-signed test APK cleanly. Before Play Store distribution:
1. Generate a private release keystore outside version control (`keytool -genkey -v ...`).
2. Create `android/key.properties` (never commit secrets).
3. Wire `signingConfigs.create("release")` in `android/app/build.gradle.kts`.

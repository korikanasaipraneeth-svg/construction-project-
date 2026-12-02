# Anuradha Construction — Mobile Responsive Development & Verification

This folder contains the responsive audit, design system plan, implementation progress, test evidence, desktop regression results, and final handover report for the **Anuradha Construction** web application.

## Structure
- `RESPONSIVE_AUDIT.md` — Complete route, component, and browser-verified issue inventory.
- `RESPONSIVE_IMPLEMENTATION_PLAN.md` — Phased responsive design system and implementation plan.
- `RESPONSIVE_PROGRESS.md` — Phase-by-phase execution log.
- `RESPONSIVE_TEST_REPORT.md` — Multi-viewport browser and workflow verification results.
- `RESPONSIVE_REGRESSION_REPORT.md` — Desktop regression verification results.
- `RESPONSIVE_FINAL_REPORT.md` — Final handover report and completion status.
- `screenshots/`
  - `audit/` — Baseline screenshots before responsive fixes.
  - `after-fix/` — Verification screenshots after responsive implementation.
  - `final/` — Final sign-off screenshots across mobile, tablet, and desktop viewports.

## Target Viewports
`320px`, `360px`, `375px`, `390px`, `414px`, `430px`, `768px`, `1024px`, `1280px`, `1440px`, `1920px`.

## Governance Rules
1. Do not duplicate production source code inside `mobile/`.
2. Do not modify protected backend schemas, APIs, auth, RBAC, or business workflows.
3. All fixes must preserve desktop layouts and pass real browser + build verification.

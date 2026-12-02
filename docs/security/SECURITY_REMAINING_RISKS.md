# SECURITY REMAINING RISKS & DISCLOSURES
**Date:** 2026-12-01  

1. **NPM Dependency Advisories (`npm audit --omit=dev`):**
   - `postcss <=8.5.22` (High, via `next 15.5.29`): Fix requires `npm audit fix --force` upgrading to `next@16.4.6` (breaking major version change; not applied to preserve Next.js 15.5.29 architecture).
   - `cross-spawn 7.0.0 - 7.0.6` (Critical, transitive): Fixable via `npm audit fix` when ready for dependency lockfile update.
2. **ESLint Non-Interactive Execution (`npm run lint`):**
   - Blocked by interactive ESLint setup prompt because `.eslintrc.json` is not present.
3. **File Malware Scanning:**
   - Uploads are validated via magic bytes (`detectFileSignature`, `detectVideoSignature`), size limits, UUID filenames, and `X-Content-Type-Options: nosniff`, but no ClamAV/antivirus daemon is integrated.
4. **Profile `mfaEnabled` Toggle:**
   - `PATCH /api/profile` allows an authenticated user to toggle `mfaEnabled` without re-entering their current password (preserved to avoid breaking `ProfileSettingsPanel` UI contract).

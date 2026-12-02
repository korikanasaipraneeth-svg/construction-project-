# Known Limitations & Operational Notes

1. **Workspace Directory Emoji Encoding (`💋💋💋`) on Windows Tools**:
   - The host folder name `na bangram project 💋💋💋` contains multi-byte UTF-8 emojis.
   - `flutter analyze` (LSP mode) and Java's `gradle-wrapper.jar` URL loader (`sun.net.www.ParseUtil.decode`) fail when invoked directly inside a path with 4-byte emoji characters, and Kotlin incremental caching throws `RelocatableFileToPathConverter` across drive roots if mapped to another drive letter with incremental compilation enabled.
   - **Resolution in `flutter_version/`**: `dart analyze` runs directly without issue, `flutter_version/android/gradle.properties` sets `kotlin.incremental=false`, and `flutter build apk --release` builds cleanly when mapped via an ASCII Windows virtual drive (`subst Z: flutter_version`) without touching or renaming the original workspace folder.

2. **Android Library Subproject `compileSdk` Override**:
   - Upstream `file_picker` (`8.3.7`) targets `android-34` while `flutter_plugin_android_lifecycle` requires `compileSdk 36`.
   - `flutter_version/android/build.gradle.kts` cleanly enforces `compileSdk = 36` on library subprojects (`plugins.withId("com.android.library")`) so release AAR metadata verification passes with zero modifications to global pub cache files.

3. **Release Signing Keystore**:
   - Per default Flutter project conventions without committing private keystores, `android/app/build.gradle.kts` `release` buildType uses debug signing keys for QA APK testing (`app-release.apk`). Configure `android/key.properties` and a production upload keystore before Play Store submission.

4. **No AVD / Physical Device Attached During Build Session**:
   - Automated unit, HTTP security, and responsive widget tests (`14 / 14`) plus full ARM/ARM64/x64 AOT APK compilation (`app-release.apk`, 54.8 MB) completed cleanly. Live emulator/device walkthrough against running PostgreSQL + Next.js (`http://10.0.2.2:3000`) should be run once an Android AVD or physical USB device is attached.

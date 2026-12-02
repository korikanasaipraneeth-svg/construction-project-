# Android SDK & Flutter Environment Verification

## Verified Tooling on Host Machine
- **Flutter SDK:** `3.44.4` (channel `stable`) installed at `C:\src\flutter` (`C:\src\flutter\bin\flutter.bat`)
- **Dart SDK:** `3.12.2` (stable, `windows_x64`)
- **Android Studio:** Installed at `C:\Program Files\Android\Android Studio`
- **Bundled JDK:** OpenJDK `21.0.10+-14961533-b1163.108` (`C:\Program Files\Android\Android Studio\jbr\bin\java`)
- **Android SDK:** Installed at `C:\Users\korik\AppData\Local\Android\sdk`
  - Android Platform: `android-36.1`
  - Android Build Tools: `36.1.0`
  - Android Emulator Binary: `36.6.11.0` (`C:\Users\korik\AppData\Local\Android\sdk\emulator`)
  - Platform Tools (`adb`), Command-Line Tools (`cmdline-tools`), and `ndk` present
  - Android Licenses: All Android licenses accepted (`flutter doctor -v` passes with `[√] No issues found!`)

## Verification Commands & Observed Results
- `flutter --version` -> `Flutter 3.44.4 • channel stable`
- `dart --version` -> `Dart SDK version: 3.12.2 (stable)`
- `flutter doctor -v` -> All checks `[√]` passed (Flutter, Windows, Android toolchain, Chrome, Visual Studio 2022, Network resources)
- `flutter devices` -> Detected Windows, Chrome, Edge (`No Android physical device connected via USB`)
- `flutter emulators` -> `No emulators available` (no AVD system image has been downloaded into `Android\Sdk\system-images` on this machine)

## Manual Emulator Creation Steps (If Desired Later)
1. Open Android Studio -> **More Actions -> Virtual Device Manager** (or run `sdkmanager "system-images;android-35;google_apis;x86_64"`).
2. Create an AVD (e.g., Pixel 7 API 35) and start it.
3. Run the app against the local Next.js backend from `flutter_version/`:
   ```powershell
   flutter run
   ```
   By default in debug/development builds, the app defaults to `http://10.0.2.2:3000` (Android Emulator host loopback) and lets you configure the backend URL (e.g., `http://192.168.x.x:3000` for physical USB/Wi-Fi devices or `https://your-domain.com` for production) on the Login / Environment Settings sheet.

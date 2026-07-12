# Shikaku Master — Android release builds

| | |
|---|---|
| Package | `com.shikaku.master` |
| Version | 1.0.0 (versionCode 1) |
| Target SDK | 36 |
| Hardening | R8 minify + resource shrinking, Hermes, New Architecture |
| Signing | release keystore via `android/keystore.properties` (gitignored) |

## Build

```bash
cd apps/mobile/android
./gradlew assembleRelease
# -> app/build/outputs/apk/release/app-release.apk (universal, all ABIs)
```

For the Play Store, ship an AAB instead: `./gradlew bundleRelease`.

## Install on a phone (sideload)

```bash
adb install app/build/outputs/apk/release/app-release.apk
```

Or copy the `.apk` to the device and open it (enable "Install unknown apps"
for your file manager). APKs are gitignored — this folder only documents the
process.

## Signing setup (one-time per machine)

Signing secrets are **not** committed. Generate a keystore and point
`keystore.properties` at it:

```bash
cd apps/mobile/android/app
keytool -genkeypair -v -keystore shikaku-release.keystore -alias shikaku \
  -keyalg RSA -keysize 2048 -validity 10000

cat > ../keystore.properties <<'EOF'
SHIKAKU_UPLOAD_STORE_FILE=shikaku-release.keystore
SHIKAKU_UPLOAD_KEY_ALIAS=shikaku
SHIKAKU_UPLOAD_STORE_PASSWORD=<your store password>
SHIKAKU_UPLOAD_KEY_PASSWORD=<your key password>
EOF
```

Both files are gitignored. **Back the keystore up somewhere safe** — a Play
Store listing is permanently tied to its signing key. If `keystore.properties`
is absent, release builds fall back to the debug keystore (fine for local
testing, never for publishing).

## Notes

- The app uses MMKV and expo-audio/haptics (native modules) — it runs as a
  standalone build (this APK), not in Expo Go.
- Release APKs signed with different keys can't upgrade-install over each
  other; `adb uninstall com.shikaku.master` first if switching keys or coming
  from a debug install.

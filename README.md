# Shikaku Master — Android Mobile App

Offline-first Shikaku (rectangles) logic-puzzle game. This repository is a
self-contained extract of the Android mobile app and the shared TypeScript
packages it depends on.

## Stack

- **Expo SDK 56** / **React Native 0.85** / **React 19**
- **TypeScript** monorepo managed with **Turborepo** + npm workspaces
- **react-native-svg**, **lucide-react-native** (icons), **react-native-mmkv** (storage), **expo-haptics**, **expo-audio**
- Unit tests with **Vitest**

## Layout

```
shikaku-master/
├── apps/
│   └── mobile/            # Expo React Native app (the Android app)
│       ├── src/           # screens, components, tutorial, overlays
│       ├── android/       # native Android project (Gradle)
│       ├── app.json
│       └── metro.config.js
└── packages/
    ├── achievements/      # achievement definitions + evaluation
    ├── ads/               # ad-reward abstraction
    ├── audio/             # sound manager
    ├── game-engine/       # puzzle generation, validation, scoring
    ├── rewards/           # coins/XP/streak economy
    └── storage/           # persisted player profile (MMKV-backed)
```

Each package builds to `dist/` via `tsc`; the app consumes them through the
workspace symlinks. Turbo wires `^build` so packages compile before the app is
typechecked, tested, or bundled.

## Setup

```bash
npm install          # installs all workspaces
npm run build        # compile the shared packages (dist/)
```

## Develop

```bash
cd apps/mobile
npx expo start       # Metro dev server (press "a" for Android)
# or
npx expo run:android # build + install a debug build on a device/emulator
```

## Test & typecheck (regression)

```bash
npm test             # Vitest across all packages (60 tests)
npm run typecheck    # tsc across all packages + the app
```

## Build a release APK

```bash
cd apps/mobile/android
./gradlew assembleRelease
# -> app/build/outputs/apk/release/app-release.apk
```

Release builds are R8-minified and resource-shrunk. Signing is read from
`apps/mobile/android/keystore.properties` (gitignored, alongside the
`app/*.keystore` it points at). Without that file the build falls back to the
committed debug keystore so a fresh clone still assembles. To set up real
signing, see [apps/mobile/release/README.md](apps/mobile/release/README.md).

## Notes

- The folder is named `shikaku-master` (hyphen, no space): React Native's
  Gradle/CMake native build fails when the project path contains a space. The
  app's user-facing name remains "Shikaku Master" (see `app.json`).
- `apps/mobile/android/` is committed as part of the repo. If you ever need to
  regenerate it from scratch, run `npx expo prebuild -p android` from
  `apps/mobile`.

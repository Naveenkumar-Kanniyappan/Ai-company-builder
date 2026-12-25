# Android app

This Expo React Native app connects to the AI Company Builder FastAPI backend.

## Requirements

- Node.js 20+
- Expo Go on an Android phone, or Android Studio emulator
- Backend running and reachable over the network

## Run locally

```bash
cd mobile
npm install
```

Create `.env` from `.env.example`.

- Android emulator: keep `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000`.
- Physical Android phone: set the URL to your development computer's LAN IP (same Wi-Fi network).

Start the backend so it listens on all interfaces:

```bash
cd ../backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Start Expo:

```bash
cd ../mobile
npx expo start
```

Scan the QR code with Expo Go, or press `a` for an Android emulator.

## Build an installable APK

1. Install EAS CLI: `npm install -g eas-cli`
2. Sign in: `eas login`
3. Configure project: `eas build:configure`
4. Set the real EAS project ID in `app.json` after configuration.
5. Create an APK profile in `eas.json` and run `eas build -p android --profile preview`.

The current mobile app provides mission creation, mission listing, CEO plans and department assignments. The API must be running; this repository commit does not itself produce a signed APK.

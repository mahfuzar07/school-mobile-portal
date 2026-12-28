# Projuktik School Mobile App (`EDU-MOBILE-APP`)

Expo / React Native companion app supporting **Students**, **Parents/Guardians**, and **Teachers** with tenant-aware API resolution, push notifications, attendance, fees, results, homework, notices, and school chat.

## Stack & Requirements
- **Expo SDK**: 58 (`react-native` 0.88, `nativewind` 5)
- **Language**: TypeScript + TanStack Query + Zustand + i18next (EN/BN)

## Key Commands
```bash
npm start               # Start Expo dev server
npm run android         # Launch Android simulator/device
npm run ios             # Launch iOS simulator/device
npm run typecheck       # TypeScript check (tsc --noEmit)
npm test                # Native Node unit tests (src/**/*.test.ts)
```

## Environment
Configure `EXPO_PUBLIC_API_URL` and school discovery defaults via `.env` (never commit secrets or production tokens).

# Helmguard — Site-Scoped Attendance & Construction Safety System

Firebase-based safety, helmet attendance, live GPS geofencing, MPU6050 fall detection, real-time web/push alerts, and site-bound SIM800L fall-only SMS relay for construction project sites.

## Workspace Layout

- `apps/web` — Vite + React 19 + React Router + TypeScript + Tailwind CSS v4 + Leaflet + Zod + React Hook Form + FCM web application (Admin/Host & Worker modules, light/dark fluid iOS-inspired UI).
- `packages/contracts` — Shared Zod schemas, TypeScript contracts, HMAC signing/verification, timezone-aware site schedule & break evaluator, geofence engine, attendance summary calculator, and server-authoritative notification policy.
- `packages/ui` — Fluid design tokens (`tokens.css`) and accessible headless-first components (`ThemeControl`, `ModalDialog`, `ResponsiveTable`, `EmergencyBanner`, `MetricCard`, `StatusBadge`).
- `functions/telemetry` — **Server 1** independent Cloud Functions v2 codebase (`telemetryIngest`, `attendanceIngest`, `attendanceSummary`, `deviceHealthMonitor`).
- `functions/emergency` — **Server 2** independent Cloud Functions v2 codebase (`emergencyIngest`, `emergencyFanout`, `emergencyStatusUpdate`, `notificationHealth`).
- `services/sms-relay` — On-site SIM800L relay bound strictly to one `SITE_ID` with transactional expiring leases and fall-only enforcement.
- `firestore.rules` & `firestore.indexes.json` — Strict site-isolated Firestore Security Rules and composite indexes.
- `scripts/` — Admin SDK provisioning (`provision-admin.ts`), multi-site emulator seeding (`seed-emulators.ts`), and HMAC helmet simulator (`device-simulator.ts`).
- `tests/` — Firestore Rules tests, backend integration & load tests, and Playwright responsive E2E tests (320px–1920px).

## Quick Start

```bash
npm install
npm run build
npm run test:unit
npm run test:rules
npm run dev
```

See [docs/SITE_PROVISIONING.md](docs/SITE_PROVISIONING.md) and [docs/SIM800L_RELAY_SETUP.md](docs/SIM800L_RELAY_SETUP.md) for deployment and operations runbooks.

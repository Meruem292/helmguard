# Helmguard Site Provisioning, Admin Assignment & Recovery Runbook

## 1. Site-Scoped Authorization Model

Helmguard enforces strict site isolation using authoritative Firebase Authentication custom claims:

```ts
type AdminClaims = { role: "admin"; siteId: string };
type WorkerClaims = { role: "worker"; siteId: string; workerId: string };
```

- Client apps **cannot** assign or modify `role`, `siteId`, or `workerId`.
- Every Firestore document contains an immutable `siteId`.
- Cross-site reads, queries, and writes are denied in `firestore.rules` and verified again inside Cloud Functions v2.

## 2. Provisioning an Admin/Host Account

Ensure `GOOGLE_APPLICATION_CREDENTIALS` points to a trusted Firebase Admin SDK service account (or set `FIREBASE_AUTH_EMULATOR_HOST` and `FIRESTORE_EMULATOR_HOST` for local testing):

```bash
npm run provision -- create-admin \
  --email admin.alpha@helmguard.local \
  --password "<strong-password>" \
  --name "Engr. Sofia Reyes" \
  --site site-alpha
```

## 3. Provisioning a Worker Account

```bash
npm run provision -- create-worker \
  --email worker.juan@helmguard.local \
  --password "<strong-password>" \
  --name "Juan Dela Cruz" \
  --site site-alpha \
  --worker wrk-alpha-01
```

## 4. Provisioning a Smart Helmet & Rotating HMAC Secret

Device HMAC secrets are stored exclusively in `deviceSecrets/{deviceId}`, which denies all client reads and writes.

```bash
npm run provision -- provision-device \
  --device dev-alpha-01 \
  --site site-alpha \
  --serial HG-BGC-001 \
  --worker wrk-alpha-01
```

Flash the printed HMAC secret onto the ESP32 NVS partition. To revoke a lost or compromised helmet, mark `devices/{deviceId}.status = "disabled"` from the site Admin dashboard and rotate its secret in `deviceSecrets/{deviceId}`.

## 5. Account & Site Recovery Procedure

1. **Admin lockout or reassignment:** Re-run `scripts/provision-admin.ts create-admin` with the target `--site` ID. The affected user must sign out and back in (or call `getIdTokenResult(true)`) to refresh custom claims.
2. **Stale/lost helmet telemetry:** Check `/devices` and `/map` for `stale` or `offline` status, inspect battery/RSSI, and verify ESP-NOW gateway connectivity.
3. **SMS failure recovery:** Failed SMS deliveries NEVER delete or roll back `emergencies/{id}`. Inspect `/sms`, verify SIM800L signal (CSQ) and SIM balance, and restart the on-site relay service.

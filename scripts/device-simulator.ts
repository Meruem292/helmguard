#!/usr/bin/env tsx
/**
 * Smart Helmet Device Simulator (ESP32 + MPU6050 + GPS + Buckle)
 * Usage:
 *   npx tsx scripts/device-simulator.ts --action buckle-in --device dev-alpha-01 --site site-alpha
 *   npx tsx scripts/device-simulator.ts --action buckle-out --device dev-alpha-01 --site site-alpha
 *   npx tsx scripts/device-simulator.ts --action gps --device dev-alpha-01 --site site-alpha --lat 14.5517 --lng 121.0496
 *   npx tsx scripts/device-simulator.ts --action geofence-breach --device dev-alpha-01 --site site-alpha
 *   npx tsx scripts/device-simulator.ts --action fall --device dev-alpha-01 --site site-alpha
 */
import { signDevicePayload } from "@helmguard/contracts";

function parseFlags(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--") && argv[i + 1]) {
      out[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return out;
}

async function postSigned(url: string, deviceId: string, secret: string, bodyObj: unknown) {
  const rawBody = JSON.stringify(bodyObj);
  const headers = signDevicePayload({ deviceId, secret, rawBody });
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: rawBody,
  });
  const text = await res.text();
  console.log(`POST ${url} -> HTTP ${res.status}\n${text}`);
}

async function main() {
  const flags = parseFlags(process.argv.slice(2));
  const action = flags.action ?? "gps";
  const deviceId = flags.device ?? "dev-alpha-01";
  const siteId = flags.site ?? "site-alpha";
  const secret = flags.secret ?? `dev-secret-${deviceId}`;
  const baseUrl =
    flags.baseUrl ?? "http://127.0.0.1:5001/demo-helmguard/asia-southeast1";
  const nowIso = flags.recordedAt ?? new Date().toISOString();
  const eventId = flags.eventId ?? `sim_${action}_${Date.now()}`;

  if (action === "buckle-in" || action === "buckle-out") {
    await postSigned(`${baseUrl}/attendanceIngest`, deviceId, secret, {
      eventId,
      siteId,
      deviceId,
      buckleState: action === "buckle-in" ? "closed" : "open",
      debounceMs: 1500,
      batteryPercent: 85,
      recordedAt: nowIso,
    });
    return;
  }

  if (action === "gps" || action === "geofence-breach") {
    const lat = Number(flags.lat ?? (action === "geofence-breach" ? 14.559 : 14.5515));
    const lng = Number(flags.lng ?? (action === "geofence-breach" ? 121.056 : 121.0498));
    await postSigned(`${baseUrl}/telemetryIngest`, deviceId, secret, {
      eventId,
      siteId,
      deviceId,
      location: { lat, lng, accuracyMeters: 4.2 },
      batteryPercent: 84,
      rssiDbm: -66,
      buckleState: "closed",
      recordedAt: nowIso,
    });
    return;
  }

  if (action === "fall") {
    await postSigned(`${baseUrl}/emergencyIngest`, deviceId, secret, {
      eventId,
      siteId,
      deviceId,
      type: "fall",
      location: {
        lat: Number(flags.lat ?? 14.5516),
        lng: Number(flags.lng ?? 121.0497),
        accuracyMeters: 4.0,
      },
      sensorSnapshot: {
        accelX: 0.35,
        accelY: -4.2,
        accelZ: 0.88,
        impactG: 4.35,
        tiltDeg: 82,
        buckleState: "closed",
        batteryPercent: 84,
        localBuzzerTriggered: true,
      },
      recordedAt: nowIso,
    });
    return;
  }

  throw new Error(`Unknown simulator action: ${action}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

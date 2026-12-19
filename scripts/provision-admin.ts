#!/usr/bin/env tsx
/**
 * Trusted Admin SDK provisioning script for HelmGuard.
 * Usage examples:
 *   npx tsx scripts/provision-admin.ts create-site --site site-psu --name "Pampanga State University" --address "Cabambangan, Bacolor, Pampanga" --lat 14.9977 --lng 120.6531 --radius 220
 *   npx tsx scripts/provision-admin.ts create-admin --email helmguard01@gmail.com --password ... --name "Site Safety Admin" --site site-psu
 *   npx tsx scripts/provision-admin.ts create-gateway --email gateway.site-psu@helmguard.local --password ... --site site-psu
 *   npx tsx scripts/provision-admin.ts create-worker --email worker@example.com --password ... --name "Worker Name" --site site-psu --worker wrk-psu-01
 *   npx tsx scripts/provision-admin.ts provision-device --device dev-psu-01 --site site-psu --serial HG-PSU-001 --worker wrk-psu-01
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { SiteIdSchema } from "@helmguard/contracts";

function parseArgs(argv: string[]): { command: string; flags: Record<string, string> } {
  const [command = "help", ...rest] = argv;
  const flags: Record<string, string> = {};
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith("--") && rest[i + 1]) {
      flags[rest[i].slice(2)] = rest[i + 1];
      i++;
    }
  }
  return { command, flags };
}

function initAdminApp() {
  if (getApps().length > 0) return;

  const keyPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    path.resolve(process.cwd(), "serviceAccountKey.json");

  if (existsSync(keyPath)) {
    const raw = JSON.parse(readFileSync(keyPath, "utf8")) as ServiceAccount & {
      project_id?: string;
    };
    initializeApp({
      credential: cert(raw),
      projectId: process.env.FIREBASE_PROJECT_ID ?? raw.project_id ?? "helmguard-safety-ph",
    });
    return;
  }

  initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT ?? "helmguard-safety-ph",
  });
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (command === "help") {
    console.log(
      "Commands: create-site | create-admin | create-gateway | create-worker | provision-device"
    );
    return;
  }

  initAdminApp();

  const auth = getAuth();
  const db = getFirestore();
  const nowIso = new Date().toISOString();

  if (command === "create-site") {
    const siteId = SiteIdSchema.parse(flags.site);
    const name = flags.name;
    if (!name) throw new Error("--name is required");
    const address = flags.address ?? name;
    const timezone = flags.timezone ?? "Asia/Manila";
    const lat = Number(flags.lat ?? 14.9977);
    const lng = Number(flags.lng ?? 120.6531);
    const radiusMeters = Number(flags.radius ?? 220);

    await db.collection("sites").doc(siteId).set(
      {
        siteId,
        name,
        address,
        timezone,
        status: "active",
        geofence: {
          name: `${name} Perimeter`,
          type: "circle",
          center: { lat, lng },
          radiusMeters,
          active: true,
        },
        settings: {
          staleAfterSeconds: 120,
          offlineAfterSeconds: 300,
          buckleDebounceMs: 1500,
          smsEnabledForFallsOnly: true,
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    const scheduleId = `sched-${siteId}`;
    await db.collection("workSchedules").doc(scheduleId).set(
      {
        scheduleId,
        siteId,
        name: "Standard Site Shift",
        timezone,
        workingDays: [1, 2, 3, 4, 5, 6],
        shiftStart: "08:00",
        shiftEnd: "17:00",
        graceMinutes: 15,
        breaks: [{ id: "brk-lunch", label: "Lunch Break", start: "12:00", end: "13:00" }],
        holidays: [],
        active: true,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    console.log(`Provisioned Site siteId=${siteId} name="${name}" (${lat}, ${lng}, r=${radiusMeters}m)`);
    return;
  }

  if (command === "create-admin") {
    const siteId = SiteIdSchema.parse(flags.site);
    const email = flags.email;
    const password = flags.password;
    const displayName = flags.name ?? email;
    if (!email || !password) throw new Error("--email and --password are required");

    let user;
    try {
      user = await auth.getUserByEmail(email);
      await auth.updateUser(user.uid, { displayName, password });
    } catch {
      user = await auth.createUser({ email, password, displayName });
    }

    await auth.setCustomUserClaims(user.uid, { role: "admin", siteId });
    await db.collection("users").doc(user.uid).set(
      {
        uid: user.uid,
        email,
        displayName,
        role: "admin",
        siteId,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    console.log(`Provisioned Admin uid=${user.uid} email=${email} siteId=${siteId}`);
    return;
  }

  if (command === "create-gateway") {
    const siteId = SiteIdSchema.parse(flags.site);
    const email = flags.email ?? `gateway.${siteId}@helmguard.local`;
    const password = flags.password ?? randomBytes(18).toString("base64url");
    const displayName = flags.name ?? `ESP32 Gateway (${siteId})`;

    let user;
    try {
      user = await auth.getUserByEmail(email);
      await auth.updateUser(user.uid, { displayName, password });
    } catch {
      user = await auth.createUser({ email, password, displayName });
    }

    await auth.setCustomUserClaims(user.uid, { role: "gateway", siteId });
    console.log(`Provisioned ESP32 Gateway uid=${user.uid} email=${email} siteId=${siteId}`);
    if (!flags.password) {
      console.log(`Generated Gateway Password (flash onto Server 1 & Server 2, do not commit): ${password}`);
    }
    return;
  }

  if (command === "create-worker") {
    const siteId = SiteIdSchema.parse(flags.site);
    const email = flags.email;
    const password = flags.password;
    const workerId = flags.worker;
    const displayName = flags.name ?? email;
    if (!email || !password || !workerId) {
      throw new Error("--email, --password, and --worker are required");
    }

    let user;
    try {
      user = await auth.getUserByEmail(email);
      await auth.updateUser(user.uid, { displayName, password });
    } catch {
      user = await auth.createUser({ email, password, displayName });
    }

    await auth.setCustomUserClaims(user.uid, { role: "worker", siteId, workerId });
    await db.collection("users").doc(user.uid).set(
      {
        uid: user.uid,
        email,
        displayName,
        role: "worker",
        siteId,
        workerId,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    console.log(`Provisioned Worker uid=${user.uid} workerId=${workerId} siteId=${siteId}`);
    return;
  }

  if (command === "provision-device") {
    const siteId = SiteIdSchema.parse(flags.site);
    const deviceId = flags.device;
    const serialNumber = flags.serial;
    const workerId = flags.worker ?? null;
    if (!deviceId || !serialNumber) {
      throw new Error("--device and --serial are required");
    }

    const hmacSecret = flags.secret ?? randomBytes(32).toString("hex");
    await db.collection("devices").doc(deviceId).set(
      {
        deviceId,
        siteId,
        serialNumber,
        firmwareVersion: flags.firmware ?? "1.0.0",
        assignedWorkerId: workerId,
        status: "active",
        healthStatus: "offline",
        buckleState: "unknown",
        batteryPercent: null,
        rssiDbm: null,
        lastSeenAt: null,
        lastTelemetryAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    await db.collection("deviceSecrets").doc(deviceId).set({
      deviceId,
      siteId,
      hmacSecret,
      active: true,
      rotatedAt: nowIso,
    });
    console.log(`Provisioned Device ${deviceId} (${serialNumber}) for siteId=${siteId}`);
    console.log(`Device HMAC Secret (flash onto ESP32 NVS, do not commit): ${hmacSecret}`);
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

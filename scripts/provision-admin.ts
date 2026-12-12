#!/usr/bin/env tsx
/**
 * Trusted Admin SDK provisioning script for Helmguard.
 * Usage examples:
 *   npx tsx scripts/provision-admin.ts create-admin --email admin.alpha@helmguard.local --password ... --name "Engr. Sofia Reyes" --site site-alpha
 *   npx tsx scripts/provision-admin.ts create-worker --email worker.juan@helmguard.local --password ... --name "Juan Dela Cruz" --site site-alpha --worker wrk-alpha-01
 *   npx tsx scripts/provision-admin.ts provision-device --device dev-alpha-01 --site site-alpha --serial HG-BGC-001 --worker wrk-alpha-01
 */
import { randomBytes } from "node:crypto";
import { initializeApp, getApps } from "firebase-admin/app";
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

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (command === "help") {
    console.log("Commands: create-admin | create-worker | provision-device");
    return;
  }

  if (getApps().length === 0) {
    initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT ?? "demo-helmguard",
    });
  }

  const auth = getAuth();
  const db = getFirestore();
  const nowIso = new Date().toISOString();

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
        firmwareVersion: flags.firmware ?? "2.4.1",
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

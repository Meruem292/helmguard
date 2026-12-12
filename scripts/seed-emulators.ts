#!/usr/bin/env tsx
/**
 * Seeds Firebase Auth & Firestore Emulators with two completely isolated sites:
 *   - site-alpha ("Skyline Tower BGC", Asia/Manila)
 *   - site-beta  ("Harbor Bridge Cebu", Asia/Manila)
 */
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import {
  createInitialSandboxDatasets,
  DEMO_ACCOUNTS,
} from "../apps/web/src/lib/sandbox-seed.js";

process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";

async function main() {
  if (getApps().length === 0) {
    initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID ?? "demo-helmguard" });
  }

  const auth = getAuth();
  const db = getFirestore();
  const nowIso = new Date().toISOString();

  // 1. Provision Auth users with authoritative site-scoped custom claims
  for (const acct of DEMO_ACCOUNTS) {
    try {
      await auth.deleteUser(acct.uid);
    } catch {
      // User does not exist yet
    }
    await auth.createUser({
      uid: acct.uid,
      email: acct.email,
      password: acct.password,
      displayName: acct.displayName,
    });

    const claims =
      acct.role === "admin"
        ? { role: "admin", siteId: acct.siteId }
        : { role: "worker", siteId: acct.siteId, workerId: acct.workerId };
    await auth.setCustomUserClaims(acct.uid, claims);

    await db.collection("users").doc(acct.uid).set({
      uid: acct.uid,
      email: acct.email,
      displayName: acct.displayName,
      role: acct.role,
      siteId: acct.siteId,
      ...(acct.workerId ? { workerId: acct.workerId } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  // 2. Seed both isolated site datasets
  const datasets = createInitialSandboxDatasets();
  for (const [siteId, ds] of Object.entries(datasets)) {
    await db.collection("sites").doc(siteId).set(ds.site);

    // Server-only emergency contacts (never client-readable!)
    await db
      .collection("sites")
      .doc(siteId)
      .collection("private")
      .doc("emergencyContacts")
      .set({
        siteId,
        contacts:
          siteId === "site-alpha"
            ? [
                {
                  id: "cnt-alpha-01",
                  name: "Engr. Sofia Reyes",
                  role: "Site Safety Officer",
                  phoneE164: "+639171004102",
                  active: true,
                },
                {
                  id: "cnt-alpha-02",
                  name: "BGC Site Clinic",
                  role: "Emergency Medic",
                  phoneE164: "+639171008891",
                  active: true,
                },
              ]
            : [
                {
                  id: "cnt-beta-01",
                  name: "Engr. Mateo Cruz",
                  role: "Cebu Safety Lead",
                  phoneE164: "+639172007720",
                  active: true,
                },
              ],
        updatedAt: nowIso,
      });

    for (const relay of ds.relays) {
      await db.collection("sites").doc(siteId).collection("relayStatus").doc(relay.relayId).set(relay);
    }
    for (const worker of ds.workers) {
      await db.collection("workers").doc(worker.workerId).set(worker);
    }
    for (const dev of ds.devices) {
      await db.collection("devices").doc(dev.deviceId).set(dev);
      await db.collection("deviceSecrets").doc(dev.deviceId).set({
        deviceId: dev.deviceId,
        siteId,
        hmacSecret: `dev-secret-${dev.deviceId}`,
        active: true,
        rotatedAt: nowIso,
      });
    }

    await db.collection("workSchedules").doc(ds.schedule.scheduleId).set(ds.schedule);
    for (const exc of ds.exceptions) {
      await db.collection("scheduleExceptions").doc(exc.exceptionId).set(exc);
    }
    for (const ev of ds.attendanceEvents) {
      await db.collection("attendanceEvents").doc(ev.eventId).set(ev);
    }
    for (const iv of ds.attendanceIntervals) {
      await db.collection("attendanceIntervals").doc(iv.intervalId).set(iv);
    }
    for (const sum of ds.attendanceSummaries) {
      await db.collection("attendanceDailySummaries").doc(sum.summaryId).set(sum);
    }
    for (const loc of ds.latestLocations) {
      await db.collection("latestLocations").doc(loc.deviceId).set(loc);
    }
    for (const emg of ds.emergencies) {
      await db.collection("emergencies").doc(emg.emergencyId).set(emg);
      for (const aud of ds.emergencyAudits[emg.emergencyId] ?? []) {
        await db.collection("emergencies").doc(emg.emergencyId).collection("audit").doc(aud.auditId).set(aud);
      }
    }
    for (const n of ds.notifications) {
      await db.collection("notifications").doc(n.notificationId).set(n);
    }
    for (const job of ds.smsJobs) {
      await db.collection("smsJobs").doc(job.jobId).set(job);
    }
  }

  console.log("Seeded Firebase Emulators with isolated sites: site-alpha & site-beta.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

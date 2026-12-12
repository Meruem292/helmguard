import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

const PROJECT_ID = "demo-helmguard";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: "127.0.0.1",
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = "2026-12-03T05:00:00.000Z";

    // Two isolated sites
    for (const siteId of ["site-alpha", "site-beta"]) {
      await setDoc(doc(db, "sites", siteId), {
        siteId,
        name: siteId === "site-alpha" ? "Skyline Tower BGC" : "Harbor Bridge Cebu",
        code: siteId === "site-alpha" ? "ST-01" : "HB-02",
        address: "Construction Address",
        timezone: "Asia/Manila",
        geofence: {
          type: "circle",
          name: "Main Lot",
          center: { lat: 14.55, lng: 121.05 },
          radiusMeters: 150,
          active: true,
        },
        settings: {
          staleAfterSeconds: 120,
          offlineAfterSeconds: 300,
          buckleDebounceMs: 1500,
          smsEnabledForFallsOnly: true,
        },
        createdAt: now,
        updatedAt: now,
      });

      // Server-only private emergency contacts
      await setDoc(doc(db, "sites", siteId, "private", "emergencyContacts"), {
        siteId,
        contacts: [{ id: "c1", name: "Safety Officer", phoneE164: "+639171234567" }],
      });
    }

    // Users
    await setDoc(doc(db, "users", "admin-alpha"), {
      uid: "admin-alpha",
      email: "admin.alpha@helmguard.local",
      displayName: "Admin Alpha",
      role: "admin",
      siteId: "site-alpha",
      createdAt: now,
      updatedAt: now,
    });

    // Workers in both sites
    await setDoc(doc(db, "workers", "wrk-alpha-01"), {
      workerId: "wrk-alpha-01",
      siteId: "site-alpha",
      fullName: "Juan Dela Cruz",
      employeeCode: "ALP-101",
      roleTitle: "Steelman",
      trade: "Steel",
      assignedDeviceId: "dev-alpha-01",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, "workers", "wrk-alpha-02"), {
      workerId: "wrk-alpha-02",
      siteId: "site-alpha",
      fullName: "Carlo Mendoza",
      employeeCode: "ALP-102",
      roleTitle: "Rigger",
      trade: "Rigging",
      assignedDeviceId: "dev-alpha-02",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, "workers", "wrk-beta-01"), {
      workerId: "wrk-beta-01",
      siteId: "site-beta",
      fullName: "Marco Villanueva",
      employeeCode: "CEB-201",
      roleTitle: "Welder",
      trade: "Welding",
      assignedDeviceId: "dev-beta-01",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });

    // Devices & Secrets
    await setDoc(doc(db, "devices", "dev-alpha-01"), {
      deviceId: "dev-alpha-01",
      siteId: "site-alpha",
      serialNumber: "HG-001",
      firmwareVersion: "2.4.1",
      assignedWorkerId: "wrk-alpha-01",
      status: "active",
      healthStatus: "online",
      buckleState: "closed",
      batteryPercent: 85,
      rssiDbm: -64,
      lastSeenAt: now,
      lastTelemetryAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, "deviceSecrets", "dev-alpha-01"), {
      deviceId: "dev-alpha-01",
      siteId: "site-alpha",
      hmacSecret: "top-secret-hmac",
    });

    // Emergencies & SMS Jobs
    await setDoc(doc(db, "emergencies", "emg-alpha-1"), {
      emergencyId: "emg-alpha-1",
      eventId: "emg-alpha-1",
      siteId: "site-alpha",
      workerId: "wrk-alpha-01",
      deviceId: "dev-alpha-01",
      type: "fall",
      notificationPolicy: "web_and_sms",
      severity: "critical",
      status: "active",
      recordedAt: now,
      receivedAt: now,
    });
    await setDoc(doc(db, "emergencies", "emg-beta-1"), {
      emergencyId: "emg-beta-1",
      eventId: "emg-beta-1",
      siteId: "site-beta",
      workerId: "wrk-beta-01",
      deviceId: "dev-beta-01",
      type: "fall",
      notificationPolicy: "web_and_sms",
      severity: "critical",
      status: "active",
      recordedAt: now,
      receivedAt: now,
    });
    await setDoc(doc(db, "smsJobs", "sms-alpha-1"), {
      jobId: "sms-alpha-1",
      siteId: "site-alpha",
      emergencyId: "emg-alpha-1",
      emergencyType: "fall",
      status: "pending",
    });
    await setDoc(doc(db, "smsJobs", "sms-beta-1"), {
      jobId: "sms-beta-1",
      siteId: "site-beta",
      emergencyId: "emg-beta-1",
      emergencyType: "fall",
      status: "pending",
    });
  });
});

afterAll(async () => {
  if (testEnv) await testEnv.cleanup();
});

describe("Site-Scoped Firestore Security Rules", () => {
  it("allows Admin to read/query their assigned site and DENIES cross-site reads/queries/writes", async () => {
    const adminAlpha = testEnv
      .authenticatedContext("admin-alpha", { role: "admin", siteId: "site-alpha" })
      .firestore();

    // Own site allowed
    await assertSucceeds(getDoc(doc(adminAlpha, "sites", "site-alpha")));
    await assertSucceeds(
      getDocs(query(collection(adminAlpha, "workers"), where("siteId", "==", "site-alpha")))
    );
    await assertSucceeds(
      getDocs(query(collection(adminAlpha, "emergencies"), where("siteId", "==", "site-alpha")))
    );
    await assertSucceeds(
      getDocs(query(collection(adminAlpha, "smsJobs"), where("siteId", "==", "site-alpha")))
    );

    // Cross-site reads & queries denied
    await assertFails(getDoc(doc(adminAlpha, "sites", "site-beta")));
    await assertFails(getDoc(doc(adminAlpha, "workers", "wrk-beta-01")));
    await assertFails(getDoc(doc(adminAlpha, "emergencies", "emg-beta-1")));
    await assertFails(getDoc(doc(adminAlpha, "smsJobs", "sms-beta-1")));
    await assertFails(
      getDocs(query(collection(adminAlpha, "workers"), where("siteId", "==", "site-beta")))
    );
    // Unfiltered collection scan denied!
    await assertFails(getDocs(collection(adminAlpha, "workers")));
  });

  it("denies Admin from changing their own siteId, role, or creating cross-site workers", async () => {
    const adminAlpha = testEnv
      .authenticatedContext("admin-alpha", { role: "admin", siteId: "site-alpha" })
      .firestore();

    // Cannot mutate own siteId or role in users doc
    await assertFails(
      updateDoc(doc(adminAlpha, "users", "admin-alpha"), { siteId: "site-beta" })
    );
    await assertFails(
      updateDoc(doc(adminAlpha, "users", "admin-alpha"), { role: "superadmin" })
    );

    // Legitimate same-site Admin worker create & update MUST succeed
    await assertSucceeds(
      setDoc(doc(adminAlpha, "workers", "wrk-alpha-09"), {
        workerId: "wrk-alpha-09",
        siteId: "site-alpha",
        fullName: "Elena Santos",
        employeeCode: "ALP-109",
        roleTitle: "Safety Inspector",
        trade: "Safety",
        assignedDeviceId: null,
        status: "active",
        createdAt: "2026-12-03T05:00:00.000Z",
        updatedAt: "2026-12-03T05:00:00.000Z",
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminAlpha, "workers", "wrk-alpha-09"), {
        roleTitle: "Lead Safety Inspector",
        updatedAt: "2026-12-03T06:00:00.000Z",
      })
    );

    // Cannot create worker in another site
    await assertFails(
      setDoc(doc(adminAlpha, "workers", "wrk-spoof"), {
        workerId: "wrk-spoof",
        siteId: "site-beta",
        fullName: "Cross Site Spoof",
        employeeCode: "BAD-1",
        roleTitle: "Intruder",
        trade: "None",
        assignedDeviceId: null,
        status: "active",
        createdAt: "2026-12-03T05:00:00.000Z",
        updatedAt: "2026-12-03T05:00:00.000Z",
      })
    );

    // Cannot mutate immutable siteId on existing worker
    await assertFails(
      updateDoc(doc(adminAlpha, "workers", "wrk-alpha-01"), { siteId: "site-beta" })
    );
  });

  it("restricts Worker strictly to their own workerId + siteId and denies other workers, other sites, and smsJobs", async () => {
    const workerAlpha1 = testEnv
      .authenticatedContext("uid-worker-alpha-01", {
        role: "worker",
        siteId: "site-alpha",
        workerId: "wrk-alpha-01",
      })
      .firestore();

    // Own records allowed
    await assertSucceeds(getDoc(doc(workerAlpha1, "workers", "wrk-alpha-01")));
    await assertSucceeds(getDoc(doc(workerAlpha1, "devices", "dev-alpha-01")));
    await assertSucceeds(getDoc(doc(workerAlpha1, "emergencies", "emg-alpha-1")));

    // Another worker in SAME site denied
    await assertFails(getDoc(doc(workerAlpha1, "workers", "wrk-alpha-02")));
    // Worker in ANOTHER site denied
    await assertFails(getDoc(doc(workerAlpha1, "workers", "wrk-beta-01")));
    await assertFails(getDoc(doc(workerAlpha1, "emergencies", "emg-beta-1")));
    // Workers cannot read smsJobs
    await assertFails(getDoc(doc(workerAlpha1, "smsJobs", "sms-alpha-1")));
  });

  it("completely denies all client reads/writes to secrets, private emergency contacts, and direct emergency/smsJobs writes", async () => {
    const adminAlpha = testEnv
      .authenticatedContext("admin-alpha", { role: "admin", siteId: "site-alpha" })
      .firestore();

    await assertFails(getDoc(doc(adminAlpha, "deviceSecrets", "dev-alpha-01")));
    await assertFails(
      getDoc(doc(adminAlpha, "sites", "site-alpha", "private", "emergencyContacts"))
    );
    // Client cannot forge emergencies or smsJobs directly
    await assertFails(
      setDoc(doc(adminAlpha, "emergencies", "forged-emg"), {
        siteId: "site-alpha",
        type: "helmet_removal",
        notificationPolicy: "web_and_sms",
      })
    );
    await assertFails(
      setDoc(doc(adminAlpha, "smsJobs", "forged-sms"), {
        siteId: "site-alpha",
        emergencyType: "helmet_removal",
      })
    );
  });
});

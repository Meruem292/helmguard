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
  deleteDoc,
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

      // Spark-plan site emergency contacts & relayStatus
      await setDoc(doc(db, "sites", siteId, "emergencyContacts", `cnt-${siteId}-1`), {
        id: `cnt-${siteId}-1`,
        siteId,
        name: "Site Safety Officer",
        role: "Safety Lead",
        phoneE164: "+639171234567",
        maskedPhone: "***4567",
        active: true,
        updatedAt: now,
      });
      await setDoc(doc(db, "sites", siteId, "relayStatus", `relay-${siteId}-1`), {
        relayId: `relay-${siteId}-1`,
        siteId,
        status: "online",
        simReady: true,
        lastHeartbeatAt: now,
        jobsSentTotal: 1,
        jobsFailedTotal: 0,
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
    await setDoc(doc(db, "devices", "dev-beta-01"), {
      deviceId: "dev-beta-01",
      siteId: "site-beta",
      serialNumber: "HG-201",
      firmwareVersion: "2.4.1",
      assignedWorkerId: "wrk-beta-01",
      status: "active",
      healthStatus: "online",
      buckleState: "closed",
      batteryPercent: 90,
      rssiDbm: -60,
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

    // Attendance Intervals
    await setDoc(doc(db, "attendanceIntervals", "int-alpha-1"), {
      intervalId: "int-alpha-1",
      siteId: "site-alpha",
      workerId: "wrk-alpha-01",
      deviceId: "dev-alpha-01",
      workDate: "2026-12-03",
      timeInEventId: "evt-alpha-in-1",
      timeOutEventId: null,
      startedAt: now,
      endedAt: null,
      durationMinutes: 0,
      status: "open",
      endClassification: null,
      correctedBy: null,
      correctionReason: null,
      updatedAt: now,
    });
    await setDoc(doc(db, "attendanceIntervals", "int-beta-1"), {
      intervalId: "int-beta-1",
      siteId: "site-beta",
      workerId: "wrk-beta-01",
      deviceId: "dev-beta-01",
      workDate: "2026-12-03",
      timeInEventId: "evt-beta-in-1",
      timeOutEventId: null,
      startedAt: now,
      endedAt: null,
      durationMinutes: 0,
      status: "open",
      endClassification: null,
      correctedBy: null,
      correctionReason: null,
      updatedAt: now,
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
    // Workers cannot read smsJobs, emergencyContacts, or relayStatus
    await assertFails(getDoc(doc(workerAlpha1, "smsJobs", "sms-alpha-1")));
    await assertFails(
      getDoc(doc(workerAlpha1, "sites", "site-alpha", "emergencyContacts", "cnt-site-alpha-1"))
    );
    await assertFails(
      getDoc(doc(workerAlpha1, "sites", "site-alpha", "relayStatus", "relay-site-alpha-1"))
    );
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

  it("allows same-site Admin Spark operations (emergency resolve + audit, attendance correction, emergencyContacts CRUD) and DENIES cross-site Admin/Worker", async () => {
    const now = "2026-12-03T06:00:00.000Z";
    const adminAlpha = testEnv
      .authenticatedContext("admin-alpha", { role: "admin", siteId: "site-alpha" })
      .firestore();
    const adminBeta = testEnv
      .authenticatedContext("admin-beta", { role: "admin", siteId: "site-beta" })
      .firestore();
    const workerAlpha1 = testEnv
      .authenticatedContext("uid-worker-alpha-01", {
        role: "worker",
        siteId: "site-alpha",
        workerId: "wrk-alpha-01",
      })
      .firestore();

    // 1. Emergency acknowledge & resolve + append-only audit
    // Empty resolutionNotes MUST be denied
    await assertFails(
      updateDoc(doc(adminAlpha, "emergencies", "emg-alpha-1"), {
        status: "resolved",
        resolvedAt: now,
        resolvedBy: "admin-alpha",
        resolutionNotes: "   ",
      })
    );
    // Mutating immutable fields MUST be denied
    await assertFails(
      updateDoc(doc(adminAlpha, "emergencies", "emg-alpha-1"), {
        status: "acknowledged",
        type: "helmet_removal",
      })
    );
    // Valid acknowledge succeeds
    await assertSucceeds(
      updateDoc(doc(adminAlpha, "emergencies", "emg-alpha-1"), {
        status: "acknowledged",
        acknowledgedAt: now,
        acknowledgedBy: "admin-alpha",
      })
    );
    // Valid resolve succeeds
    await assertSucceeds(
      updateDoc(doc(adminAlpha, "emergencies", "emg-alpha-1"), {
        status: "resolved",
        resolvedAt: now,
        resolvedBy: "admin-alpha",
        resolutionNotes: "Worker checked by site clinic and cleared.",
      })
    );
    // Append-only audit create succeeds for same-site Admin
    await assertSucceeds(
      setDoc(doc(adminAlpha, "emergencies", "emg-alpha-1", "audit", "aud-res-1"), {
        auditId: "aud-res-1",
        emergencyId: "emg-alpha-1",
        siteId: "site-alpha",
        action: "resolved",
        actorUid: "admin-alpha",
        actorRole: "admin",
        notes: "Worker checked by site clinic and cleared.",
        createdAt: now,
      })
    );
    // Same-site Admin can list audit subcollection without extra filter
    await assertSucceeds(getDocs(collection(adminAlpha, "emergencies", "emg-alpha-1", "audit")));
    // Audit is immutable: update & delete MUST be denied
    await assertFails(
      updateDoc(doc(adminAlpha, "emergencies", "emg-alpha-1", "audit", "aud-res-1"), {
        notes: "Tampered audit note",
      })
    );
    await assertFails(
      deleteDoc(doc(adminAlpha, "emergencies", "emg-alpha-1", "audit", "aud-res-1"))
    );
    // Audit with spoofed actorUid MUST be denied
    await assertFails(
      setDoc(doc(adminAlpha, "emergencies", "emg-alpha-1", "audit", "aud-spoof"), {
        auditId: "aud-spoof",
        emergencyId: "emg-alpha-1",
        siteId: "site-alpha",
        action: "resolved",
        actorUid: "other-admin",
        actorRole: "admin",
        notes: "Spoofed actor",
        createdAt: now,
      })
    );
    // Cross-site Admin & Worker DENIED on emergency update and audit write
    await assertFails(
      updateDoc(doc(adminBeta, "emergencies", "emg-alpha-1"), {
        status: "resolved",
        resolutionNotes: "Cross-site attempt",
      })
    );
    await assertFails(
      setDoc(doc(adminAlpha, "emergencies", "emg-beta-1", "audit", "aud-xsite"), {
        auditId: "aud-xsite",
        emergencyId: "emg-beta-1",
        siteId: "site-alpha",
        action: "resolved",
        actorUid: "admin-alpha",
        actorRole: "admin",
        notes: "Cross-site audit injection",
        createdAt: now,
      })
    );
    await assertFails(
      updateDoc(doc(workerAlpha1, "emergencies", "emg-alpha-1"), {
        status: "resolved",
        resolutionNotes: "Worker trying to resolve",
      })
    );
    await assertFails(
      getDocs(collection(workerAlpha1, "emergencies", "emg-alpha-1", "audit"))
    );

    // 2. Audited Attendance Interval correction
    // Too-short reason (< 8 chars) denied
    await assertFails(
      updateDoc(doc(adminAlpha, "attendanceIntervals", "int-alpha-1"), {
        endedAt: now,
        durationMinutes: 60,
        status: "corrected",
        correctedBy: "admin-alpha",
        correctionReason: "short",
        updatedAt: now,
      })
    );
    // Valid audited correction succeeds
    await assertSucceeds(
      updateDoc(doc(adminAlpha, "attendanceIntervals", "int-alpha-1"), {
        endedAt: now,
        durationMinutes: 60,
        status: "corrected",
        correctedBy: "admin-alpha",
        correctionReason: "Verified manual helmet checkout at site gate",
        updatedAt: now,
      })
    );
    // Cross-site Admin & Worker denied
    await assertFails(
      updateDoc(doc(adminBeta, "attendanceIntervals", "int-alpha-1"), {
        status: "corrected",
        correctedBy: "admin-beta",
        correctionReason: "Cross-site attendance tamper attempt",
        updatedAt: now,
      })
    );
    await assertFails(
      updateDoc(doc(workerAlpha1, "attendanceIntervals", "int-alpha-1"), {
        status: "corrected",
        correctedBy: "uid-worker-alpha-01",
        correctionReason: "Worker self-correction attempt",
        updatedAt: now,
      })
    );

    // 3. Site Emergency Contacts CRUD (Admin same-site only; Cross-site & Worker denied)
    await assertSucceeds(
      getDocs(collection(adminAlpha, "sites", "site-alpha", "emergencyContacts"))
    );
    await assertSucceeds(
      setDoc(doc(adminAlpha, "sites", "site-alpha", "emergencyContacts", "cnt-new-1"), {
        id: "cnt-new-1",
        siteId: "site-alpha",
        name: "BGC Clinic Nurse",
        role: "Site Medic",
        phoneE164: "+639179998888",
        maskedPhone: "***8888",
        active: true,
        updatedAt: now,
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminAlpha, "sites", "site-alpha", "emergencyContacts", "cnt-new-1"), {
        role: "Lead Site Medic",
        updatedAt: now,
      })
    );
    await assertSucceeds(
      deleteDoc(doc(adminAlpha, "sites", "site-alpha", "emergencyContacts", "cnt-new-1"))
    );
    // Cross-site Admin & Worker completely denied on emergencyContacts
    await assertFails(
      getDocs(collection(adminBeta, "sites", "site-alpha", "emergencyContacts"))
    );
    await assertFails(
      setDoc(doc(adminAlpha, "sites", "site-beta", "emergencyContacts", "cnt-xsite"), {
        id: "cnt-xsite",
        siteId: "site-beta",
        name: "Cross-site Spoof",
        role: "Attacker",
        phoneE164: "+639171112222",
        active: true,
        updatedAt: now,
      })
    );
    await assertFails(
      setDoc(doc(workerAlpha1, "sites", "site-alpha", "emergencyContacts", "cnt-wrk"), {
        id: "cnt-wrk",
        siteId: "site-alpha",
        name: "Worker Spoof",
        role: "Worker",
        phoneE164: "+639171112222",
        active: true,
        updatedAt: now,
      })
    );
  });

  it("allows site-bound ESP32 Gateway telemetry, fall emergency, and fall-only smsJobs while DENYING non-fall smsJobs and cross-site access", async () => {
    const now = "2026-12-03T06:15:00.000Z";
    const gatewayAlpha = testEnv
      .authenticatedContext("gw-site-alpha-s2", {
        role: "gateway",
        siteId: "site-alpha",
      })
      .firestore();

    // Same-site Gateway reads allowed
    await assertSucceeds(getDoc(doc(gatewayAlpha, "sites", "site-alpha")));
    await assertSucceeds(
      getDocs(collection(gatewayAlpha, "sites", "site-alpha", "emergencyContacts"))
    );
    await assertSucceeds(
      getDocs(query(collection(gatewayAlpha, "workers"), where("siteId", "==", "site-alpha")))
    );
    await assertSucceeds(
      getDocs(query(collection(gatewayAlpha, "devices"), where("siteId", "==", "site-alpha")))
    );
    await assertSucceeds(
      getDocs(
        query(collection(gatewayAlpha, "attendanceIntervals"), where("siteId", "==", "site-alpha"))
      )
    );

    // Same-site Gateway writes: latestLocations, telemetry, device update, attendance, relayStatus, notifications
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "latestLocations", "dev-alpha-01"), {
        deviceId: "dev-alpha-01",
        siteId: "site-alpha",
        workerId: "wrk-alpha-01",
        location: { lat: 14.551, lng: 121.051 },
        insideGeofence: true,
        distanceOutsideMeters: 0,
        batteryPercent: 82,
        buckleState: "closed",
        healthStatus: "online",
        recordedAt: now,
        receivedAt: now,
      })
    );
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "devices", "dev-alpha-01", "telemetry", "tel-1"), {
        telemetryId: "tel-1",
        eventId: "evt-tel-1",
        siteId: "site-alpha",
        deviceId: "dev-alpha-01",
        workerId: "wrk-alpha-01",
        location: { lat: 14.551, lng: 121.051 },
        insideGeofence: true,
        distanceOutsideMeters: 0,
        batteryPercent: 82,
        rssiDbm: -66,
        buckleState: "closed",
        recordedAt: now,
        receivedAt: now,
      })
    );
    await assertSucceeds(
      updateDoc(doc(gatewayAlpha, "devices", "dev-alpha-01"), {
        batteryPercent: 82,
        lastSeenAt: now,
        updatedAt: now,
      })
    );
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "attendanceEvents", "evt-att-gw-1"), {
        eventId: "evt-att-gw-1",
        siteId: "site-alpha",
        workerId: "wrk-alpha-01",
        deviceId: "dev-alpha-01",
        type: "TIME_IN",
        buckleState: "closed",
        recordedAt: now,
        receivedAt: now,
        workDate: "2026-12-03",
        scheduleClassification: "work",
        generatedAlert: false,
        source: "helmet_buckle",
      })
    );
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "attendanceIntervals", "int-alpha-gw-2"), {
        intervalId: "int-alpha-gw-2",
        siteId: "site-alpha",
        workerId: "wrk-alpha-01",
        deviceId: "dev-alpha-01",
        workDate: "2026-12-03",
        timeInEventId: "evt-att-gw-1",
        timeOutEventId: null,
        startedAt: now,
        endedAt: null,
        durationMinutes: 0,
        status: "open",
        updatedAt: now,
      })
    );
    await assertSucceeds(
      updateDoc(doc(gatewayAlpha, "attendanceIntervals", "int-alpha-gw-2"), {
        endedAt: now,
        durationMinutes: 45,
        status: "closed",
        updatedAt: now,
      })
    );
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "attendanceDailySummaries", "sum-alpha-1"), {
        summaryId: "sum-alpha-1",
        siteId: "site-alpha",
        workerId: "wrk-alpha-01",
        workDate: "2026-12-03",
        firstTimeIn: now,
        lastTimeOut: now,
        workedMinutes: 45,
        breakMinutes: 0,
        intervalCount: 1,
        unscheduledRemovals: 0,
        dailyStatus: "present",
        updatedAt: now,
      })
    );
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "sites", "site-alpha", "relayStatus", "relay-s2"), {
        relayId: "relay-s2",
        siteId: "site-alpha",
        status: "online",
        modemSignalRssi: 21,
        simReady: true,
        lastHeartbeatAt: now,
        jobsSentTotal: 2,
        jobsFailedTotal: 0,
      })
    );
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "notifications", "notif-gw-1"), {
        notificationId: "notif-gw-1",
        siteId: "site-alpha",
        recipientRole: "admin",
        workerId: "wrk-alpha-01",
        emergencyId: "emg-gw-fall-1",
        category: "fall",
        severity: "critical",
        title: "Fall detected",
        body: "Impact 4.2G on helmet dev-alpha-01",
        read: false,
        createdAt: now,
      })
    );

    // Fall emergency with policy 'web_and_sms' succeeds
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "emergencies", "emg-gw-fall-1"), {
        emergencyId: "emg-gw-fall-1",
        eventId: "evt-fall-1",
        siteId: "site-alpha",
        workerId: "wrk-alpha-01",
        deviceId: "dev-alpha-01",
        type: "fall",
        notificationPolicy: "web_and_sms",
        severity: "critical",
        status: "active",
        recordedAt: now,
        receivedAt: now,
      })
    );
    // Non-fall emergency with policy 'web_only' succeeds
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "emergencies", "emg-gw-rem-1"), {
        emergencyId: "emg-gw-rem-1",
        eventId: "evt-rem-1",
        siteId: "site-alpha",
        workerId: "wrk-alpha-01",
        deviceId: "dev-alpha-01",
        type: "helmet_removal",
        notificationPolicy: "web_only",
        severity: "high",
        status: "active",
        recordedAt: now,
        receivedAt: now,
      })
    );
    // Policy violation: non-fall with 'web_and_sms' MUST be denied!
    await assertFails(
      setDoc(doc(gatewayAlpha, "emergencies", "emg-gw-bad-policy"), {
        emergencyId: "emg-gw-bad-policy",
        eventId: "evt-bad-1",
        siteId: "site-alpha",
        workerId: "wrk-alpha-01",
        deviceId: "dev-alpha-01",
        type: "helmet_removal",
        notificationPolicy: "web_and_sms",
        severity: "high",
        status: "active",
        recordedAt: now,
        receivedAt: now,
      })
    );

    // Fall-only smsJobs create & update succeed
    await assertSucceeds(
      setDoc(doc(gatewayAlpha, "smsJobs", "sms-gw-fall-1"), {
        jobId: "sms-gw-fall-1",
        siteId: "site-alpha",
        emergencyId: "emg-gw-fall-1",
        emergencyType: "fall",
        workerId: "wrk-alpha-01",
        deviceId: "dev-alpha-01",
        messageBody: "FALL ALERT: Juan Dela Cruz at Skyline Tower BGC",
        recipientCount: 1,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      })
    );
    await assertSucceeds(
      updateDoc(doc(gatewayAlpha, "smsJobs", "sms-gw-fall-1"), {
        status: "sent",
        sentAt: now,
        updatedAt: now,
      })
    );

    // Non-fall smsJobs MUST be strictly DENIED!
    await assertFails(
      setDoc(doc(gatewayAlpha, "smsJobs", "sms-gw-nonfall-1"), {
        jobId: "sms-gw-nonfall-1",
        siteId: "site-alpha",
        emergencyId: "emg-gw-rem-1",
        emergencyType: "helmet_removal",
        status: "pending",
        createdAt: now,
        updatedAt: now,
      })
    );
    await assertFails(
      setDoc(doc(gatewayAlpha, "smsJobs", "sms-gw-nonfall-2"), {
        jobId: "sms-gw-nonfall-2",
        siteId: "site-alpha",
        emergencyId: "emg-gw-geo-1",
        emergencyType: "geofence_breach",
        status: "pending",
        createdAt: now,
        updatedAt: now,
      })
    );

    // Cross-site Gateway reads & writes MUST be DENIED!
    await assertFails(getDoc(doc(gatewayAlpha, "sites", "site-beta")));
    await assertFails(
      getDocs(collection(gatewayAlpha, "sites", "site-beta", "emergencyContacts"))
    );
    await assertFails(
      setDoc(doc(gatewayAlpha, "emergencies", "emg-gw-xsite"), {
        emergencyId: "emg-gw-xsite",
        siteId: "site-beta",
        workerId: "wrk-beta-01",
        deviceId: "dev-beta-01",
        type: "fall",
        notificationPolicy: "web_and_sms",
        severity: "critical",
        status: "active",
        recordedAt: now,
      })
    );
    await assertFails(
      setDoc(doc(gatewayAlpha, "smsJobs", "sms-gw-xsite"), {
        jobId: "sms-gw-xsite",
        siteId: "site-beta",
        emergencyId: "emg-beta-1",
        emergencyType: "fall",
        status: "pending",
      })
    );
    // Cross-site telemetry injection into another site's device subcollection MUST be denied
    await assertFails(
      setDoc(doc(gatewayAlpha, "devices", "dev-beta-01", "telemetry", "tel-xsite"), {
        telemetryId: "tel-xsite",
        siteId: "site-alpha",
        deviceId: "dev-beta-01",
        workerId: "wrk-alpha-01",
        location: { lat: 14.551, lng: 121.051 },
        insideGeofence: true,
        batteryPercent: 80,
        buckleState: "closed",
        recordedAt: now,
      })
    );
    // Gateway cannot create devices or read secrets
    await assertFails(getDoc(doc(gatewayAlpha, "deviceSecrets", "dev-alpha-01")));
    await assertFails(
      setDoc(doc(gatewayAlpha, "devices", "dev-alpha-new"), {
        deviceId: "dev-alpha-new",
        siteId: "site-alpha",
        serialNumber: "HG-999",
        status: "active",
      })
    );
  });
});


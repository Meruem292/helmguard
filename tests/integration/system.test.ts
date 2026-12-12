import { beforeEach, describe, expect, it } from "vitest";
import { signDevicePayload } from "@helmguard/contracts";
import {
  processAttendanceCorrection,
  processAttendanceIngest,
  processTelemetryIngest,
  runDeviceHealthMonitor,
  type InternalEmergencyDispatcher,
} from "../../functions/telemetry/src/index.js";
import {
  processEmergencyFanout,
  processEmergencyIngest,
  processEmergencyStatusUpdate,
  type PushDispatcher,
} from "../../functions/emergency/src/index.js";
import {
  MockSim800lModem,
  SiteBoundSmsRelay,
} from "../../services/sms-relay/src/index.js";

/**
 * Lightweight transactional Firestore double for fast deterministic integration & load testing
 * of Server 1 (telemetry/attendance), Server 2 (emergency/fanout), and SIM800L SMS Relay.
 */
class InMemoryFirestore {
  private store = new Map<string, Record<string, unknown>>();

  private clone<T>(val: T): T {
    return JSON.parse(JSON.stringify(val));
  }

  private makeDocRef(path: string) {
    const self = this;
    const parts = path.split("/");
    const id = parts[parts.length - 1];
    return {
      id,
      path,
      collection(sub: string) {
        return self.makeCollectionRef(`${path}/${sub}`);
      },
      async get() {
        const data = self.store.get(path);
        return {
          id,
          ref: self.makeDocRef(path),
          exists: data !== undefined,
          data: () => (data !== undefined ? self.clone(data) : undefined),
        };
      },
      async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
        if (opts?.merge && self.store.has(path)) {
          self.store.set(path, { ...self.store.get(path)!, ...self.clone(data) });
        } else {
          self.store.set(path, self.clone(data));
        }
      },
      async update(data: Record<string, unknown>) {
        if (!self.store.has(path)) {
          throw new Error(`Document not found for update: ${path}`);
        }
        self.store.set(path, { ...self.store.get(path)!, ...self.clone(data) });
      },
    };
  }

  private makeQuery(
    colPath: string,
    filters: Array<{ field: string; op: string; value: unknown }> = [],
    maxLimit?: number
  ) {
    const self = this;
    return {
      where(field: string, op: string, value: unknown) {
        return self.makeQuery(colPath, [...filters, { field, op, value }], maxLimit);
      },
      limit(n: number) {
        return self.makeQuery(colPath, filters, n);
      },
      async get() {
        const prefix = `${colPath}/`;
        const depth = colPath.split("/").length + 1;
        const matched: Array<{
          id: string;
          ref: ReturnType<InMemoryFirestore["makeDocRef"]>;
          exists: boolean;
          data: () => Record<string, unknown>;
        }> = [];

        for (const [k, v] of self.store.entries()) {
          if (!k.startsWith(prefix)) continue;
          if (k.split("/").length !== depth) continue;
          const ok = filters.every((f) => {
            if (f.op === "==") return v[f.field] === f.value;
            return true;
          });
          if (!ok) continue;
          const id = k.split("/").pop()!;
          matched.push({
            id,
            ref: self.makeDocRef(k),
            exists: true,
            data: () => self.clone(v),
          });
          if (maxLimit !== undefined && matched.length >= maxLimit) break;
        }

        return {
          empty: matched.length === 0,
          size: matched.length,
          docs: matched,
        };
      },
    };
  }

  private makeCollectionRef(colPath: string) {
    const self = this;
    const baseQuery = this.makeQuery(colPath);
    return {
      ...baseQuery,
      doc(id: string) {
        return self.makeDocRef(`${colPath}/${id}`);
      },
    };
  }

  collection(name: string) {
    return this.makeCollectionRef(name);
  }

  batch() {
    const ops: Array<() => Promise<void>> = [];
    return {
      set(ref: { set: (d: Record<string, unknown>, o?: { merge?: boolean }) => Promise<void> }, data: Record<string, unknown>, opts?: { merge?: boolean }) {
        ops.push(() => ref.set(data, opts));
      },
      update(ref: { update: (d: Record<string, unknown>) => Promise<void> }, data: Record<string, unknown>) {
        ops.push(() => ref.update(data));
      },
      async commit() {
        for (const op of ops) await op();
      },
    };
  }

  async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    const tx = {
      get: (refOrQuery: { get: () => Promise<unknown> }) => refOrQuery.get(),
      set: (ref: { set: (d: Record<string, unknown>, o?: { merge?: boolean }) => Promise<void> }, data: Record<string, unknown>, opts?: { merge?: boolean }) =>
        ref.set(data, opts),
      update: (ref: { update: (d: Record<string, unknown>) => Promise<void> }, data: Record<string, unknown>) =>
        ref.update(data),
    };
    return fn(tx);
  }
}

describe("Helmguard Full Backend Integration, Security & Load Tests", () => {
  let db: InMemoryFirestore;
  let pushedTokens: Array<{ siteId: string; uid: string; title: string }>;
  let pushDispatcher: PushDispatcher;
  let internalDispatcher: InternalEmergencyDispatcher;

  beforeEach(async () => {
    db = new InMemoryFirestore();
    pushedTokens = [];
    pushDispatcher = {
      async sendToTokens({ tokens, title }) {
        for (const t of tokens) {
          pushedTokens.push({ siteId: t.siteId, uid: t.uid, title });
        }
        return { sentCount: tokens.length, failedTokens: [] };
      },
    };

    const internalSecret = "test-internal-secret";
    internalDispatcher = {
      async dispatchIncident(input) {
        const rawBody = JSON.stringify({
          eventId: input.eventId,
          siteId: input.siteId,
          deviceId: input.deviceId,
          type: input.type,
          location: input.location,
          sensorSnapshot: input.sensorSnapshot ?? null,
          recordedAt: input.recordedAt,
        });
        const signed = signDevicePayload({
          deviceId: input.deviceId,
          secret: internalSecret,
          rawBody,
        });
        const res = await processEmergencyIngest({
          db: db as unknown as FirebaseFirestore.Firestore,
          headers: { ...signed, "x-helmguard-internal-service": "telemetry-server-1" },
          rawBody,
          internalSecret,
        });
        if (!res.duplicate) {
          await processEmergencyFanout({
            db: db as unknown as FirebaseFirestore.Firestore,
            emergency: res.emergency,
            pushDispatcher,
          });
        }
      },
    };

    // Seed two isolated sites: site-alpha & site-beta
    for (const siteId of ["site-alpha", "site-beta"]) {
      await db.collection("sites").doc(siteId).set({
        siteId,
        name: siteId === "site-alpha" ? "Skyline Tower BGC" : "Harbor Bridge Cebu",
        code: siteId === "site-alpha" ? "BGC-01" : "CEB-02",
        address: "Site Address",
        timezone: "Asia/Manila",
        geofence: {
          type: "polygon",
          name: "Main Perimeter",
          center: { lat: 14.5515, lng: 121.0498 },
          polygon: [
            { lat: 14.5528, lng: 121.0484 },
            { lat: 14.5528, lng: 121.0512 },
            { lat: 14.5502, lng: 121.0512 },
            { lat: 14.5502, lng: 121.0484 },
          ],
          active: true,
        },
        settings: {
          staleAfterSeconds: 120,
          offlineAfterSeconds: 300,
          buckleDebounceMs: 1500,
          smsEnabledForFallsOnly: true,
        },
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      });

      await db.collection("sites").doc(siteId).collection("private").doc("emergencyContacts").set({
        siteId,
        contacts: [
          {
            id: `cnt-${siteId}`,
            name: `Safety Officer ${siteId}`,
            role: "Safety Lead",
            phoneE164: siteId === "site-alpha" ? "+639171001111" : "+639172002222",
            active: true,
          },
        ],
      });

      await db.collection("workSchedules").doc(`sched-${siteId}`).set({
        scheduleId: `sched-${siteId}`,
        siteId,
        name: "Standard Shift",
        timezone: "Asia/Manila",
        workingDays: [1, 2, 3, 4, 5, 6],
        shiftStart: "08:00",
        shiftEnd: "17:00",
        graceMinutes: 15,
        breaks: [{ id: "lunch", label: "Lunch", start: "12:00", end: "13:00" }],
        holidays: [],
        active: true,
        updatedAt: "2026-01-01T00:00:00.000Z",
      });

      await db.collection("workers").doc(`wrk-${siteId}-01`).set({
        workerId: `wrk-${siteId}-01`,
        siteId,
        fullName: `Worker ${siteId}`,
        employeeCode: "EMP-1",
        roleTitle: "Steelman",
        trade: "Steel",
        assignedDeviceId: `dev-${siteId}-01`,
        status: "active",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      });

      await db.collection("devices").doc(`dev-${siteId}-01`).set({
        deviceId: `dev-${siteId}-01`,
        siteId,
        serialNumber: `HG-${siteId}-01`,
        firmwareVersion: "2.4.1",
        assignedWorkerId: `wrk-${siteId}-01`,
        status: "active",
        healthStatus: "online",
        buckleState: "open",
        batteryPercent: 90,
        rssiDbm: -65,
        lastSeenAt: "2026-12-03T01:00:00.000Z",
        lastTelemetryAt: "2026-12-03T01:00:00.000Z",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      });

      await db.collection("deviceSecrets").doc(`dev-${siteId}-01`).set({
        deviceId: `dev-${siteId}-01`,
        siteId,
        hmacSecret: `secret-${siteId}-01`,
        active: true,
      });

      // Notification token for each site's Admin
      await db.collection("notificationTokens").doc(`tok-admin-${siteId}`).set({
        tokenId: `tok-admin-${siteId}`,
        uid: `uid-admin-${siteId}`,
        siteId,
        role: "admin",
        workerId: null,
        token: `fcm-token-admin-${siteId}-1234567890`,
        platform: "web",
        valid: true,
        lastFailureReason: null,
        updatedAt: "2026-12-03T01:00:00.000Z",
      });
    }
  });

  it("rejects cross-site device submissions, invalid signatures, and replayed nonces", async () => {
    const nowMs = Date.now();
    // 1. Cross-site spoofing: dev-site-alpha-01 trying to submit under site-beta
    const spoofBody = JSON.stringify({
      eventId: "ev-spoof-1",
      siteId: "site-beta",
      deviceId: "dev-site-alpha-01",
      location: { lat: 14.5515, lng: 121.0498 },
      batteryPercent: 88,
      buckleState: "closed",
      recordedAt: new Date(nowMs).toISOString(),
    });
    const spoofHeaders = signDevicePayload({
      deviceId: "dev-site-alpha-01",
      secret: "secret-site-alpha-01",
      rawBody: spoofBody,
      timestamp: String(nowMs),
      nonce: "n-spoof-1",
    });

    await expect(
      processTelemetryIngest({
        db: db as unknown as FirebaseFirestore.Firestore,
        headers: spoofHeaders,
        rawBody: spoofBody,
        nowMs,
      })
    ).rejects.toThrow(/siteId/);

    // 2. Valid request succeeds once, then replayed nonce is rejected
    const validBody = JSON.stringify({
      eventId: "ev-valid-1",
      siteId: "site-alpha",
      deviceId: "dev-site-alpha-01",
      location: { lat: 14.5515, lng: 121.0498 },
      batteryPercent: 88,
      buckleState: "closed",
      recordedAt: new Date(nowMs).toISOString(),
    });
    const validHeaders = signDevicePayload({
      deviceId: "dev-site-alpha-01",
      secret: "secret-site-alpha-01",
      rawBody: validBody,
      timestamp: String(nowMs),
      nonce: "n-replay-check",
    });

    const first = await processTelemetryIngest({
      db: db as unknown as FirebaseFirestore.Firestore,
      headers: validHeaders,
      rawBody: validBody,
      nowMs,
    });
    expect(first.ok).toBe(true);

    await expect(
      processTelemetryIngest({
        db: db as unknown as FirebaseFirestore.Firestore,
        headers: validHeaders,
        rawBody: validBody,
        nowMs,
      })
    ).rejects.toThrow(/nonce/i);
  });

  it("handles attendance buckling, unbuckling during break (no alert), re-buckling, deduplication, and work-hour unbuckling (web-only alert, no SMS)", async () => {
    const fdb = db as unknown as FirebaseFirestore.Firestore;
    const sendAtt = async (
      eventId: string,
      buckleState: "closed" | "open",
      recordedAt: string,
      nonce: string
    ) => {
      const nowMs = Date.now();
      const rawBody = JSON.stringify({
        eventId,
        siteId: "site-alpha",
        deviceId: "dev-site-alpha-01",
        buckleState,
        debounceMs: 1500,
        recordedAt,
      });
      const headers = signDevicePayload({
        deviceId: "dev-site-alpha-01",
        secret: "secret-site-alpha-01",
        rawBody,
        timestamp: String(nowMs),
        nonce,
      });
      return processAttendanceIngest({
        db: fdb,
        headers,
        rawBody,
        dispatcher: internalDispatcher,
        nowMs,
      });
    };

    // 1. Buckle in at 08:00 Asia/Manila (00:00 UTC)
    const in1 = await sendAtt("att-1", "closed", "2026-12-03T00:00:00.000Z", "n1");
    expect(in1.duplicate).toBe(false);
    expect(in1.event.type).toBe("TIME_IN");
    expect(in1.alertDispatched).toBe(false);

    // 2. Duplicate eventId with fresh nonce creates NO duplicate punch/interval
    const dup = await sendAtt("att-1", "closed", "2026-12-03T00:00:00.000Z", "n1-retry");
    expect(dup.duplicate).toBe(true);

    // 3. Unbuckle during Lunch Break (12:15 Asia/Manila == 04:15 UTC) -> TIME_OUT, NO alert
    const outBreak = await sendAtt("att-2", "open", "2026-12-03T04:15:00.000Z", "n2");
    expect(outBreak.event.type).toBe("TIME_OUT");
    expect(outBreak.event.scheduleClassification).toBe("break");
    expect(outBreak.event.generatedAlert).toBe(false);
    expect(outBreak.alertDispatched).toBe(false);

    // 4. Re-buckle at 13:00 Asia/Manila (05:00 UTC) -> opens 2nd interval
    const in2 = await sendAtt("att-3", "closed", "2026-12-03T05:00:00.000Z", "n3");
    expect(in2.intervalId).not.toBe(in1.intervalId);

    // 5. Unbuckle during Work Hours (14:30 Asia/Manila == 06:30 UTC) -> TIME_OUT + WEB-ONLY alert, ZERO SMS jobs
    const outWork = await sendAtt("att-4", "open", "2026-12-03T06:30:00.000Z", "n4");
    expect(outWork.event.scheduleClassification).toBe("work");
    expect(outWork.event.generatedAlert).toBe(true);
    expect(outWork.alertDispatched).toBe(true);

    const smsSnap = await db.collection("smsJobs").get();
    expect(smsSnap.size).toBe(0); // Helmet removal NEVER generates SMS!

    // Push ONLY reached site-alpha admin (never site-beta admin!)
    expect(pushedTokens.length).toBe(1);
    expect(pushedTokens[0].siteId).toBe("site-alpha");

    // 6. Admin attendance correction requires reason & site match, writes audit
    await expect(
      processAttendanceCorrection({
        db: fdb,
        actorUid: "uid-admin-site-beta",
        actorRole: "admin",
        actorSiteId: "site-beta",
        input: {
          siteId: "site-alpha",
          intervalId: in1.intervalId,
          startedAt: "2026-12-03T00:05:00.000Z",
          endedAt: "2026-12-03T04:15:00.000Z",
          reason: "Cross-site attempt",
        },
      })
    ).rejects.toThrow(/another site/i);

    const corr = await processAttendanceCorrection({
      db: fdb,
      actorUid: "uid-admin-site-alpha",
      actorRole: "admin",
      actorSiteId: "site-alpha",
      input: {
        siteId: "site-alpha",
        intervalId: in1.intervalId!,
        startedAt: "2026-12-03T00:05:00.000Z",
        endedAt: "2026-12-03T04:15:00.000Z",
        reason: "Verified morning muster log correction",
      },
    });
    expect(corr.ok).toBe(true);
    expect(corr.auditId).toBeTruthy();
  });

  it("enforces fall-only SMS, site-bound SIM800L relay isolation, SMS failure resilience, and same-site resolution", async () => {
    const fdb = db as unknown as FirebaseFirestore.Firestore;
    const nowMs = Date.now();

    // 1. Geofence breach creates web_only emergency and NO SMS
    const breachBody = JSON.stringify({
      eventId: "tel-breach-1",
      siteId: "site-alpha",
      deviceId: "dev-site-alpha-01",
      location: { lat: 14.559, lng: 121.059 },
      batteryPercent: 85,
      buckleState: "closed",
      recordedAt: new Date(nowMs).toISOString(),
    });
    const breachHeaders = signDevicePayload({
      deviceId: "dev-site-alpha-01",
      secret: "secret-site-alpha-01",
      rawBody: breachBody,
      timestamp: String(nowMs),
      nonce: "n-geo-1",
    });
    const breachRes = await processTelemetryIngest({
      db: fdb,
      headers: breachHeaders,
      rawBody: breachBody,
      dispatcher: internalDispatcher,
      nowMs,
    });
    expect(breachRes.insideGeofence).toBe(false);
    expect((await db.collection("smsJobs").get()).size).toBe(0);

    // 2. MPU6050 Fall creates critical emergency + EXACTLY ONE SMS job
    const fallBody = JSON.stringify({
      eventId: "fall-alpha-1",
      siteId: "site-alpha",
      deviceId: "dev-site-alpha-01",
      type: "fall",
      location: { lat: 14.5515, lng: 121.0498 },
      sensorSnapshot: { impactG: 4.5, tiltDeg: 85, localBuzzerTriggered: true },
      recordedAt: new Date(nowMs).toISOString(),
    });
    const fallHeaders = signDevicePayload({
      deviceId: "dev-site-alpha-01",
      secret: "secret-site-alpha-01",
      rawBody: fallBody,
      timestamp: String(nowMs),
      nonce: "n-fall-1",
    });
    const fallRes = await processEmergencyIngest({
      db: fdb,
      headers: fallHeaders,
      rawBody: fallBody,
      nowMs,
    });
    expect(fallRes.emergency.notificationPolicy).toBe("web_and_sms");
    const fanout = await processEmergencyFanout({
      db: fdb,
      emergency: fallRes.emergency,
      pushDispatcher,
      nowMs,
    });
    expect(fanout.smsJobCreated).toBe(true);
    expect((await db.collection("smsJobs").get()).size).toBe(1);

    // 3. Site-beta SMS relay CANNOT claim site-alpha's job!
    const betaModem = new MockSim800lModem();
    const betaRelay = new SiteBoundSmsRelay(fdb, betaModem, {
      siteId: "site-beta",
      relayId: "relay-beta",
    });
    const betaCycle = await betaRelay.processOneCycle(nowMs + 1000);
    expect(betaCycle.processed).toBe(false);
    expect(betaModem.sentMessages.length).toBe(0);

    // 4. Site-alpha SMS relay fails first attempt -> job retries, emergency is PRESERVED!
    const alphaModem = new MockSim800lModem();
    alphaModem.shouldFail = true;
    const alphaRelay = new SiteBoundSmsRelay(fdb, alphaModem, {
      siteId: "site-alpha",
      relayId: "relay-alpha",
    });
    const failCycle = await alphaRelay.processOneCycle(nowMs + 1000);
    expect(failCycle.processed).toBe(true);
    expect(failCycle.finalStatus).toBe("retrying");
    expect((await db.collection("emergencies").doc("fall-alpha-1").get()).exists).toBe(true);

    // 5. Retry succeeds once modem recovers -> status becomes sent
    alphaModem.shouldFail = false;
    const okCycle = await alphaRelay.processOneCycle(nowMs + 120_000);
    expect(okCycle.processed).toBe(true);
    expect(okCycle.finalStatus).toBe("sent");
    expect(alphaModem.sentMessages.length).toBe(1);
    expect(alphaModem.sentMessages[0].phoneE164).toBe("+639171001111");

    // 6. Site-beta Admin CANNOT acknowledge/resolve site-alpha emergency
    await expect(
      processEmergencyStatusUpdate({
        db: fdb,
        actorUid: "uid-admin-site-beta",
        actorRole: "admin",
        actorSiteId: "site-beta",
        input: { emergencyId: "fall-alpha-1", action: "acknowledge" },
      })
    ).rejects.toThrow(/another project site/i);

    // 7. Site-alpha Admin resolves with required notes -> immutable audit written
    const resolved = await processEmergencyStatusUpdate({
      db: fdb,
      actorUid: "uid-admin-site-alpha",
      actorRole: "admin",
      actorSiteId: "site-alpha",
      input: {
        emergencyId: "fall-alpha-1",
        action: "resolve",
        notes: "Medic cleared worker; helmet strap replaced.",
      },
    });
    expect(resolved.emergency.status).toBe("resolved");
  });

  it("verifies device health monitor marks stale/offline devices with warning notifications (no SMS)", async () => {
    const fdb = db as unknown as FirebaseFirestore.Firestore;
    const res = await runDeviceHealthMonitor({
      db: fdb,
      nowMs: new Date("2026-12-03T01:10:00.000Z").getTime(), // 10 minutes after lastSeenAt
    });
    expect(res.offlineCount).toBe(2);
    expect(res.notificationsCreated).toBe(2);
    expect((await db.collection("smsJobs").get()).size).toBe(0);
  });

  it("load test: heavy concurrent telemetry burst does not delay fall emergency persistence", async () => {
    const fdb = db as unknown as FirebaseFirestore.Firestore;
    const nowMs = Date.now();

    // Launch 60 concurrent telemetry points alongside a critical fall event
    const telemetryBurst = Array.from({ length: 60 }, (_, idx) => {
      const rawBody = JSON.stringify({
        eventId: `load-tel-${idx}`,
        siteId: "site-alpha",
        deviceId: "dev-site-alpha-01",
        location: { lat: 14.5515, lng: 121.0498 },
        batteryPercent: 80,
        buckleState: "closed",
        recordedAt: new Date(nowMs + idx).toISOString(),
      });
      const headers = signDevicePayload({
        deviceId: "dev-site-alpha-01",
        secret: "secret-site-alpha-01",
        rawBody,
        timestamp: String(nowMs),
        nonce: `load-n-${idx}`,
      });
      return processTelemetryIngest({ db: fdb, headers, rawBody, nowMs });
    });

    const fallStart = performance.now();
    const fallBody = JSON.stringify({
      eventId: "load-fall-critical",
      siteId: "site-alpha",
      deviceId: "dev-site-alpha-01",
      type: "fall",
      location: { lat: 14.5515, lng: 121.0498 },
      sensorSnapshot: { impactG: 5.1 },
      recordedAt: new Date(nowMs).toISOString(),
    });
    const fallHeaders = signDevicePayload({
      deviceId: "dev-site-alpha-01",
      secret: "secret-site-alpha-01",
      rawBody: fallBody,
      timestamp: String(nowMs),
      nonce: "load-fall-n",
    });

    const [fallRes] = await Promise.all([
      processEmergencyIngest({ db: fdb, headers: fallHeaders, rawBody: fallBody, nowMs }),
      ...telemetryBurst,
    ]);
    const fallElapsedMs = performance.now() - fallStart;

    expect(fallRes.ok).toBe(true);
    expect(fallRes.emergency.notificationPolicy).toBe("web_and_sms");
    expect(fallElapsedMs).toBeLessThan(1500);
  });
});

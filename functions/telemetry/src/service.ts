import type { Firestore } from "firebase-admin/firestore";
import {
  AttendanceCorrectionInputSchema,
  AttendanceIngestPayloadSchema,
  computeDailyAttendanceSummary,
  DEFAULT_TIMEZONE,
  evaluateGeofence,
  evaluateSiteSchedule,
  HMAC_HEADERS,
  signDevicePayload,
  TelemetryIngestPayloadSchema,
  type AttendanceDailySummaryDoc,
  type AttendanceEventDoc,
  type AttendanceIntervalDoc,
  type DeviceDoc,
  type EmergencyType,
  type GeoPoint,
  type LatestLocationDoc,
  type ScheduleExceptionDoc,
  type SiteDoc,
  type TelemetryPointDoc,
  type WorkScheduleDoc,
} from "@helmguard/contracts";
import { authenticateDeviceRequest, DeviceAuthError } from "./auth.js";

export interface InternalEmergencyDispatcher {
  dispatchIncident(input: {
    eventId: string;
    siteId: string;
    deviceId: string;
    workerId: string;
    type: Extract<EmergencyType, "helmet_removal" | "geofence_breach">;
    location: GeoPoint | null;
    recordedAt: string;
    sensorSnapshot?: Record<string, unknown>;
  }): Promise<void>;
}

export function createHttpEmergencyDispatcher(
  emergencyIngestUrl: string,
  internalSecret: string
): InternalEmergencyDispatcher {
  return {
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

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch(emergencyIngestUrl, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...signed,
            [HMAC_HEADERS.internalService]: "telemetry-server-1",
          },
          body: rawBody,
          signal: controller.signal,
        });
        if (!res.ok && res.status !== 409) {
          throw new Error(`Emergency server responded with ${res.status}`);
        }
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export async function processTelemetryIngest(params: {
  db: Firestore;
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  dispatcher?: InternalEmergencyDispatcher;
  nowMs?: number;
}) {
  const { db, headers, rawBody, dispatcher, nowMs = Date.now() } = params;
  const parsedJson = JSON.parse(rawBody);
  const payload = TelemetryIngestPayloadSchema.parse(parsedJson);

  const authCtx = await authenticateDeviceRequest({
    db,
    headers,
    rawBody,
    payloadDeviceId: payload.deviceId,
    payloadSiteId: payload.siteId,
    nowMs,
  });

  const telemetryRef = db
    .collection("devices")
    .doc(payload.deviceId)
    .collection("telemetry")
    .doc(payload.eventId);

  const existing = await telemetryRef.get();
  if (existing.exists) {
    return {
      ok: true,
      duplicate: true,
      telemetryId: payload.eventId,
      insideGeofence: (existing.data() as TelemetryPointDoc).insideGeofence,
    };
  }

  const siteSnap = await db.collection("sites").doc(authCtx.siteId).get();
  if (!siteSnap.exists) {
    throw new DeviceAuthError(404, "site_not_found", "Assigned project site does not exist");
  }
  const site = siteSnap.data() as SiteDoc;
  const geoResult = evaluateGeofence(payload.location, site.geofence);
  const receivedAt = new Date(nowMs).toISOString();

  const telemetryDoc: TelemetryPointDoc = {
    telemetryId: payload.eventId,
    eventId: payload.eventId,
    siteId: authCtx.siteId,
    deviceId: payload.deviceId,
    workerId: authCtx.worker.workerId,
    location: payload.location,
    insideGeofence: geoResult.inside,
    distanceOutsideMeters: geoResult.distanceOutsideMeters,
    batteryPercent: payload.batteryPercent,
    rssiDbm: payload.rssiDbm,
    buckleState: payload.buckleState,
    recordedAt: payload.recordedAt,
    receivedAt,
  };

  const latestLocationDoc: LatestLocationDoc = {
    deviceId: payload.deviceId,
    siteId: authCtx.siteId,
    workerId: authCtx.worker.workerId,
    workerName: authCtx.worker.fullName,
    location: payload.location,
    insideGeofence: geoResult.inside,
    distanceOutsideMeters: geoResult.distanceOutsideMeters,
    batteryPercent: payload.batteryPercent,
    buckleState: payload.buckleState,
    healthStatus: "online",
    recordedAt: payload.recordedAt,
    receivedAt,
  };

  const batch = db.batch();
  batch.set(telemetryRef, telemetryDoc);
  batch.set(db.collection("latestLocations").doc(payload.deviceId), latestLocationDoc, {
    merge: true,
  });
  batch.update(db.collection("devices").doc(payload.deviceId), {
    healthStatus: "online",
    buckleState: payload.buckleState,
    batteryPercent: payload.batteryPercent,
    ...(payload.rssiDbm !== undefined ? { rssiDbm: payload.rssiDbm } : {}),
    lastSeenAt: receivedAt,
    lastTelemetryAt: payload.recordedAt,
    updatedAt: receivedAt,
  });
  await batch.commit();

  let geofenceAlertDispatched = false;
  if (!geoResult.inside && dispatcher) {
    try {
      await dispatcher.dispatchIncident({
        eventId: `geo_${payload.eventId}`,
        siteId: authCtx.siteId,
        deviceId: payload.deviceId,
        workerId: authCtx.worker.workerId,
        type: "geofence_breach",
        location: payload.location,
        recordedAt: payload.recordedAt,
        sensorSnapshot: {
          buckleState: payload.buckleState,
          batteryPercent: payload.batteryPercent,
        },
      });
      geofenceAlertDispatched = true;
    } catch {
      // Telemetry persistence succeeds even if emergency dispatch temporarily fails
      geofenceAlertDispatched = false;
    }
  }

  return {
    ok: true,
    duplicate: false,
    telemetryId: payload.eventId,
    insideGeofence: geoResult.inside,
    distanceOutsideMeters: geoResult.distanceOutsideMeters,
    geofenceAlertDispatched,
  };
}

async function loadSiteScheduleAndExceptions(
  db: Firestore,
  siteId: string,
  workDateHint?: string
): Promise<{ schedule: WorkScheduleDoc; exceptions: ScheduleExceptionDoc[] }> {
  const schedSnap = await db
    .collection("workSchedules")
    .where("siteId", "==", siteId)
    .where("active", "==", true)
    .limit(1)
    .get();

  const defaultSchedule: WorkScheduleDoc = {
    scheduleId: `${siteId}_default`,
    siteId,
    name: "Standard Construction Shift",
    timezone: DEFAULT_TIMEZONE,
    workingDays: [1, 2, 3, 4, 5, 6],
    shiftStart: "08:00",
    shiftEnd: "17:00",
    graceMinutes: 15,
    breaks: [
      { id: "lunch", label: "Lunch Break", start: "12:00", end: "13:00" },
    ],
    holidays: [],
    active: true,
    updatedAt: new Date().toISOString(),
  };

  const schedule = schedSnap.empty
    ? defaultSchedule
    : (schedSnap.docs[0].data() as WorkScheduleDoc);

  let excQuery = db.collection("scheduleExceptions").where("siteId", "==", siteId);
  if (workDateHint) {
    excQuery = excQuery.where("date", "==", workDateHint);
  }
  const excSnap = await excQuery.get();
  const exceptions = excSnap.docs.map((d) => d.data() as ScheduleExceptionDoc);

  return { schedule, exceptions };
}

export async function recomputeAttendanceSummary(params: {
  db: Firestore;
  siteId: string;
  workerId: string;
  workDate: string;
  nowIso?: string;
}): Promise<AttendanceDailySummaryDoc> {
  const { db, siteId, workerId, workDate, nowIso = new Date().toISOString() } = params;
  const [intervalsSnap, eventsSnap, schedData] = await Promise.all([
    db
      .collection("attendanceIntervals")
      .where("siteId", "==", siteId)
      .where("workerId", "==", workerId)
      .where("workDate", "==", workDate)
      .get(),
    db
      .collection("attendanceEvents")
      .where("siteId", "==", siteId)
      .where("workerId", "==", workerId)
      .where("workDate", "==", workDate)
      .get(),
    loadSiteScheduleAndExceptions(db, siteId, workDate),
  ]);

  const intervals = intervalsSnap.docs.map((d) => d.data() as AttendanceIntervalDoc);
  const events = eventsSnap.docs.map((d) => d.data() as AttendanceEventDoc);
  const unscheduledRemovals = events.filter(
    (e) => e.type === "TIME_OUT" && e.generatedAlert
  ).length;

  const summary = computeDailyAttendanceSummary({
    siteId,
    workerId,
    workDate,
    intervals,
    schedule: schedData.schedule,
    unscheduledRemovals,
    nowIso,
  });

  await db
    .collection("attendanceDailySummaries")
    .doc(summary.summaryId)
    .set(summary, { merge: true });

  return summary;
}

export async function processAttendanceIngest(params: {
  db: Firestore;
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  dispatcher?: InternalEmergencyDispatcher;
  nowMs?: number;
}) {
  const { db, headers, rawBody, dispatcher, nowMs = Date.now() } = params;
  const parsedJson = JSON.parse(rawBody);
  const payload = AttendanceIngestPayloadSchema.parse(parsedJson);

  const authCtx = await authenticateDeviceRequest({
    db,
    headers,
    rawBody,
    payloadDeviceId: payload.deviceId,
    payloadSiteId: payload.siteId,
    nowMs,
  });

  const { schedule, exceptions } = await loadSiteScheduleAndExceptions(
    db,
    authCtx.siteId
  );
  const scheduleEval = evaluateSiteSchedule({
    recordedAtIso: payload.recordedAt,
    schedule,
    exceptions,
  });

  const eventType = payload.buckleState === "closed" ? "TIME_IN" : "TIME_OUT";
  const generatedAlert =
    eventType === "TIME_OUT" && scheduleEval.shouldAlertOnUnbuckle;
  const receivedAt = new Date(nowMs).toISOString();

  const eventRef = db.collection("attendanceEvents").doc(payload.eventId);

  const txResult = await db.runTransaction(async (tx) => {
    const existingEvent = await tx.get(eventRef);
    if (existingEvent.exists) {
      return {
        duplicate: true,
        event: existingEvent.data() as AttendanceEventDoc,
        intervalId: (existingEvent.data() as AttendanceEventDoc).intervalId ?? null,
      };
    }

    const openIntervalsQuery = db
      .collection("attendanceIntervals")
      .where("siteId", "==", authCtx.siteId)
      .where("workerId", "==", authCtx.worker.workerId)
      .where("status", "==", "open");

    const openSnap = await tx.get(openIntervalsQuery);
    let intervalId: string | undefined;

    if (eventType === "TIME_IN") {
      // If an interval is already open for this worker on the same day, avoid creating duplicate open intervals
      const sameDayOpen = openSnap.docs.find(
        (d) => (d.data() as AttendanceIntervalDoc).workDate === scheduleEval.workDate
      );
      if (sameDayOpen) {
        intervalId = sameDayOpen.id;
      } else {
        // Close any stale open interval from an earlier date cleanly
        for (const docSnap of openSnap.docs) {
          const prev = docSnap.data() as AttendanceIntervalDoc;
          const durMin = Math.max(
            0,
            Math.round(
              (new Date(payload.recordedAt).getTime() -
                new Date(prev.startedAt).getTime()) /
                60000
            )
          );
          tx.update(docSnap.ref, {
            endedAt: payload.recordedAt,
            durationMinutes: durMin,
            status: "closed",
            updatedAt: receivedAt,
          });
        }

        intervalId = `iv_${payload.eventId}`;
        const newInterval: AttendanceIntervalDoc = {
          intervalId,
          siteId: authCtx.siteId,
          workerId: authCtx.worker.workerId,
          deviceId: payload.deviceId,
          workDate: scheduleEval.workDate,
          timeInEventId: payload.eventId,
          timeOutEventId: null,
          startedAt: payload.recordedAt,
          endedAt: null,
          durationMinutes: 0,
          status: "open",
          endClassification: null,
          correctedBy: null,
          correctionReason: null,
          updatedAt: receivedAt,
        };
        tx.set(db.collection("attendanceIntervals").doc(intervalId), newInterval);
      }
    } else {
      // TIME_OUT: close the most recent open interval
      const sortedOpen = [...openSnap.docs].sort((a, b) => {
        const ad = a.data() as AttendanceIntervalDoc;
        const bd = b.data() as AttendanceIntervalDoc;
        return new Date(bd.startedAt).getTime() - new Date(ad.startedAt).getTime();
      });

      if (sortedOpen.length > 0) {
        const targetSnap = sortedOpen[0];
        const target = targetSnap.data() as AttendanceIntervalDoc;
        intervalId = target.intervalId;
        const durMin = Math.max(
          0,
          Math.round(
            (new Date(payload.recordedAt).getTime() -
              new Date(target.startedAt).getTime()) /
              60000
          )
        );
        tx.update(targetSnap.ref, {
          timeOutEventId: payload.eventId,
          endedAt: payload.recordedAt,
          durationMinutes: durMin,
          status: "closed",
          endClassification: scheduleEval.classification,
          updatedAt: receivedAt,
        });
      }
    }

    const eventDoc: AttendanceEventDoc = {
      eventId: payload.eventId,
      siteId: authCtx.siteId,
      workerId: authCtx.worker.workerId,
      deviceId: payload.deviceId,
      type: eventType,
      buckleState: payload.buckleState,
      recordedAt: payload.recordedAt,
      receivedAt,
      workDate: scheduleEval.workDate,
      scheduleClassification: scheduleEval.classification,
      generatedAlert,
      source: "helmet_buckle",
      debounceMs: payload.debounceMs,
      intervalId,
    };

    tx.set(eventRef, eventDoc);
    tx.update(db.collection("devices").doc(payload.deviceId), {
      buckleState: payload.buckleState,
      healthStatus: "online",
      lastSeenAt: receivedAt,
      ...(payload.batteryPercent !== undefined
        ? { batteryPercent: payload.batteryPercent }
        : {}),
      updatedAt: receivedAt,
    });

    return {
      duplicate: false,
      event: eventDoc,
      intervalId: intervalId ?? null,
    };
  });

  if (txResult.duplicate) {
    return {
      ok: true,
      duplicate: true,
      event: txResult.event,
      intervalId: txResult.intervalId,
      alertDispatched: false,
    };
  }

  const summary = await recomputeAttendanceSummary({
    db,
    siteId: authCtx.siteId,
    workerId: authCtx.worker.workerId,
    workDate: scheduleEval.workDate,
    nowIso: receivedAt,
  });

  let alertDispatched = false;
  if (generatedAlert && dispatcher) {
    try {
      await dispatcher.dispatchIncident({
        eventId: `hr_${payload.eventId}`,
        siteId: authCtx.siteId,
        deviceId: payload.deviceId,
        workerId: authCtx.worker.workerId,
        type: "helmet_removal",
        location: payload.location ?? null,
        recordedAt: payload.recordedAt,
        sensorSnapshot: {
          buckleState: "open",
          batteryPercent: payload.batteryPercent,
        },
      });
      alertDispatched = true;
    } catch {
      alertDispatched = false;
    }
  }

  return {
    ok: true,
    duplicate: false,
    event: txResult.event,
    intervalId: txResult.intervalId,
    summary,
    alertDispatched,
  };
}

export async function processAttendanceCorrection(params: {
  db: Firestore;
  actorUid: string;
  actorRole: string | undefined;
  actorSiteId: string | undefined;
  input: unknown;
  nowMs?: number;
}) {
  const { db, actorUid, actorRole, actorSiteId, nowMs = Date.now() } = params;
  if (actorRole !== "admin" || !actorSiteId) {
    throw new DeviceAuthError(403, "admin_required", "Only site admins can correct attendance");
  }

  const parsed = AttendanceCorrectionInputSchema.parse(params.input);
  if (parsed.siteId !== actorSiteId) {
    throw new DeviceAuthError(403, "cross_site_rejected", "Cannot correct attendance for another site");
  }

  const intervalRef = db.collection("attendanceIntervals").doc(parsed.intervalId);
  const nowIso = new Date(nowMs).toISOString();

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(intervalRef);
    if (!snap.exists) {
      throw new DeviceAuthError(404, "interval_not_found", "Attendance interval not found");
    }
    const existing = snap.data() as AttendanceIntervalDoc;
    if (existing.siteId !== actorSiteId) {
      throw new DeviceAuthError(403, "cross_site_rejected", "Attendance interval belongs to another site");
    }

    const durationMinutes = parsed.endedAt
      ? Math.max(
          0,
          Math.round(
            (new Date(parsed.endedAt).getTime() -
              new Date(parsed.startedAt).getTime()) /
              60000
          )
        )
      : 0;

    tx.update(intervalRef, {
      startedAt: parsed.startedAt,
      endedAt: parsed.endedAt,
      durationMinutes,
      status: "corrected",
      correctedBy: actorUid,
      correctionReason: parsed.reason.trim(),
      updatedAt: nowIso,
    });

    const auditId = `aud_${parsed.intervalId}_${nowMs}`;
    tx.set(db.collection("attendanceAudit").doc(auditId), {
      auditId,
      siteId: existing.siteId,
      workerId: existing.workerId,
      intervalId: existing.intervalId,
      actorUid,
      reason: parsed.reason.trim(),
      previousStartedAt: existing.startedAt,
      previousEndedAt: existing.endedAt,
      newStartedAt: parsed.startedAt,
      newEndedAt: parsed.endedAt,
      createdAt: nowIso,
    });

    return {
      siteId: existing.siteId,
      workerId: existing.workerId,
      workDate: existing.workDate,
      auditId,
    };
  });

  const summary = await recomputeAttendanceSummary({
    db,
    siteId: updated.siteId,
    workerId: updated.workerId,
    workDate: updated.workDate,
    nowIso,
  });

  return {
    ok: true,
    intervalId: parsed.intervalId,
    auditId: updated.auditId,
    summary,
  };
}

export async function runDeviceHealthMonitor(params: {
  db: Firestore;
  nowMs?: number;
}) {
  const { db, nowMs = Date.now() } = params;
  const nowIso = new Date(nowMs).toISOString();
  const sitesSnap = await db.collection("sites").get();

  let staleCount = 0;
  let offlineCount = 0;
  let notificationsCreated = 0;

  for (const siteDoc of sitesSnap.docs) {
    const site = siteDoc.data() as SiteDoc;
    const staleThresholdMs = (site.settings?.staleAfterSeconds ?? 120) * 1000;
    const offlineThresholdMs = (site.settings?.offlineAfterSeconds ?? 300) * 1000;

    const devicesSnap = await db
      .collection("devices")
      .where("siteId", "==", site.siteId)
      .where("status", "==", "active")
      .get();

    for (const devSnap of devicesSnap.docs) {
      const dev = devSnap.data() as DeviceDoc;
      if (!dev.lastSeenAt) continue;

      const ageMs = nowMs - new Date(dev.lastSeenAt).getTime();
      let nextHealth: DeviceDoc["healthStatus"] = "online";
      if (ageMs >= offlineThresholdMs) {
        nextHealth = "offline";
      } else if (ageMs >= staleThresholdMs) {
        nextHealth = "stale";
      }

      if (nextHealth === dev.healthStatus) continue;

      if (nextHealth === "stale") staleCount++;
      if (nextHealth === "offline") offlineCount++;

      const batch = db.batch();
      batch.update(devSnap.ref, {
        healthStatus: nextHealth,
        updatedAt: nowIso,
      });
      batch.set(
        db.collection("latestLocations").doc(dev.deviceId),
        { healthStatus: nextHealth },
        { merge: true }
      );

      if (nextHealth === "stale" || nextHealth === "offline") {
        const notifId = `health_${dev.deviceId}_${nextHealth}_${Math.floor(nowMs / 60000)}`;
        batch.set(db.collection("notifications").doc(notifId), {
          notificationId: notifId,
          siteId: site.siteId,
          recipientRole: "admin",
          workerId: dev.assignedWorkerId,
          emergencyId: null,
          category: "device_health",
          severity: "warning",
          title: `Helmet ${dev.serialNumber} is ${nextHealth}`,
          body: `No telemetry received from ${dev.serialNumber} for ${Math.round(ageMs / 1000)}s.`,
          read: false,
          readAt: null,
          createdAt: nowIso,
        });
        notificationsCreated++;
      }

      await batch.commit();
    }
  }

  return { staleCount, offlineCount, notificationsCreated };
}

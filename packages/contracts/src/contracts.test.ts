import { describe, expect, it } from "vitest";
import {
  canCreateSmsJob,
  computeDailyAttendanceSummary,
  evaluateGeofence,
  evaluateSiteSchedule,
  resolveNotificationPolicy,
  signDevicePayload,
  verifyDeviceSignature,
  type AttendanceIntervalDoc,
  type GeofenceConfig,
  type ScheduleExceptionDoc,
  type WorkScheduleDoc,
} from "./index.js";

const SAMPLE_SCHEDULE: WorkScheduleDoc = {
  scheduleId: "sched-site-alpha",
  siteId: "site-alpha",
  name: "Day Shift",
  timezone: "Asia/Manila",
  workingDays: [1, 2, 3, 4, 5, 6], // Mon-Sat
  shiftStart: "08:00",
  shiftEnd: "17:00",
  graceMinutes: 15,
  breaks: [
    { id: "am", label: "Morning Break", start: "10:00", end: "10:15" },
    { id: "lunch", label: "Lunch Break", start: "12:00", end: "13:00" },
  ],
  holidays: ["2026-12-25"],
  active: true,
  updatedAt: "2026-12-01T00:00:00.000Z",
};

describe("Authoritative Notification Policy", () => {
  it("enforces web_and_sms ONLY for falls and web_only for all other incident types", () => {
    expect(resolveNotificationPolicy("fall")).toBe("web_and_sms");
    expect(resolveNotificationPolicy("helmet_removal")).toBe("web_only");
    expect(resolveNotificationPolicy("geofence_breach")).toBe("web_only");

    expect(canCreateSmsJob("fall", "web_and_sms")).toBe(true);
    expect(canCreateSmsJob("helmet_removal", "web_and_sms")).toBe(false);
    expect(canCreateSmsJob("geofence_breach", "web_and_sms")).toBe(false);
    expect(canCreateSmsJob("fall", "web_only")).toBe(false);
  });
});

describe("HMAC Device Request Signing & Verification", () => {
  it("accepts valid signature within skew and rejects tampered body or stale timestamp", () => {
    const rawBody = JSON.stringify({ eventId: "ev-1", siteId: "site-alpha", deviceId: "dev-1" });
    const nowMs = 1_796_276_000_000;
    const headers = signDevicePayload({
      deviceId: "dev-1",
      secret: "super-secret-key",
      rawBody,
      timestamp: String(nowMs),
      nonce: "nonce-123",
    });

    expect(
      verifyDeviceSignature({
        deviceId: headers["x-helmguard-device-id"],
        timestamp: headers["x-helmguard-timestamp"],
        nonce: headers["x-helmguard-nonce"],
        signature: headers["x-helmguard-signature"],
        rawBody,
        secret: "super-secret-key",
        nowMs: nowMs + 1000,
      }).ok
    ).toBe(true);

    // Tampered payload
    expect(
      verifyDeviceSignature({
        deviceId: headers["x-helmguard-device-id"],
        timestamp: headers["x-helmguard-timestamp"],
        nonce: headers["x-helmguard-nonce"],
        signature: headers["x-helmguard-signature"],
        rawBody: rawBody.replace("site-alpha", "site-beta"),
        secret: "super-secret-key",
        nowMs: nowMs + 1000,
      })
    ).toEqual({ ok: false, reason: "invalid_signature" });

    // Stale timestamp (> 5 minutes old)
    expect(
      verifyDeviceSignature({
        deviceId: headers["x-helmguard-device-id"],
        timestamp: headers["x-helmguard-timestamp"],
        nonce: headers["x-helmguard-nonce"],
        signature: headers["x-helmguard-signature"],
        rawBody,
        secret: "super-secret-key",
        nowMs: nowMs + 10 * 60 * 1000,
      })
    ).toEqual({ ok: false, reason: "stale_timestamp" });
  });
});

describe("Site Schedule & Break Evaluation (Asia/Manila)", () => {
  it("classifies work hours as alert-eligible on unbuckle", () => {
    // 2026-12-03 is Thursday; 01:30 UTC == 09:30 Asia/Manila
    const res = evaluateSiteSchedule({
      recordedAtIso: "2026-12-03T01:30:00.000Z",
      schedule: SAMPLE_SCHEDULE,
    });
    expect(res.workDate).toBe("2026-12-03");
    expect(res.localTime).toBe("09:30");
    expect(res.classification).toBe("work");
    expect(res.shouldAlertOnUnbuckle).toBe(true);
  });

  it("classifies scheduled lunch break with NO alert", () => {
    // 04:30 UTC == 12:30 Asia/Manila (Lunch Break 12:00-13:00)
    const res = evaluateSiteSchedule({
      recordedAtIso: "2026-12-03T04:30:00.000Z",
      schedule: SAMPLE_SCHEDULE,
    });
    expect(res.classification).toBe("break");
    expect(res.shouldAlertOnUnbuckle).toBe(false);
  });

  it("classifies outside shift, Sunday, holiday, and date exceptions with NO alert", () => {
    // 10:15 UTC == 18:15 Asia/Manila (after 17:00 shift end)
    expect(
      evaluateSiteSchedule({
        recordedAtIso: "2026-12-03T10:15:00.000Z",
        schedule: SAMPLE_SCHEDULE,
      })
    ).toMatchObject({ classification: "outside_shift", shouldAlertOnUnbuckle: false });

    // Sunday 2026-12-06 02:00 UTC == 10:00 Asia/Manila
    expect(
      evaluateSiteSchedule({
        recordedAtIso: "2026-12-06T02:00:00.000Z",
        schedule: SAMPLE_SCHEDULE,
      })
    ).toMatchObject({ classification: "outside_shift", shouldAlertOnUnbuckle: false });

    // Holiday 2026-12-25 02:00 UTC == 10:00 Asia/Manila
    expect(
      evaluateSiteSchedule({
        recordedAtIso: "2026-12-25T02:00:00.000Z",
        schedule: SAMPLE_SCHEDULE,
      })
    ).toMatchObject({ classification: "outside_shift", shouldAlertOnUnbuckle: false });

    // Date exception
    const exceptions: ScheduleExceptionDoc[] = [
      {
        exceptionId: "exc-1",
        siteId: "site-alpha",
        date: "2026-12-03",
        type: "non_working",
        label: "Typhoon Signal #2",
        updatedAt: "2026-12-03T00:00:00.000Z",
      },
    ];
    expect(
      evaluateSiteSchedule({
        recordedAtIso: "2026-12-03T01:30:00.000Z",
        schedule: SAMPLE_SCHEDULE,
        exceptions,
      })
    ).toMatchObject({ classification: "outside_shift", shouldAlertOnUnbuckle: false });
  });
});

describe("Geofence Polygon & Circle Evaluation", () => {
  const polygonFence: GeofenceConfig = {
    type: "polygon",
    name: "BGC Lot",
    center: { lat: 14.5515, lng: 121.0498 },
    polygon: [
      { lat: 14.5528, lng: 121.0484 },
      { lat: 14.5528, lng: 121.0512 },
      { lat: 14.5502, lng: 121.0512 },
      { lat: 14.5502, lng: 121.0484 },
    ],
    active: true,
  };

  it("detects points inside and outside the site polygon", () => {
    const inside = evaluateGeofence({ lat: 14.5515, lng: 121.0498 }, polygonFence);
    expect(inside.inside).toBe(true);
    expect(inside.distanceOutsideMeters).toBe(0);

    const outside = evaluateGeofence({ lat: 14.555, lng: 121.055 }, polygonFence);
    expect(outside.inside).toBe(false);
    expect(outside.distanceOutsideMeters).toBeGreaterThan(100);
  });
});

describe("Daily Attendance Summary Calculator", () => {
  it("computes multi-interval worked minutes and break duration accurately", () => {
    const intervals: AttendanceIntervalDoc[] = [
      {
        intervalId: "iv-1",
        siteId: "site-alpha",
        workerId: "wrk-1",
        deviceId: "dev-1",
        workDate: "2026-12-03",
        timeInEventId: "e1",
        timeOutEventId: "e2",
        startedAt: "2026-12-03T00:00:00.000Z", // 08:00
        endedAt: "2026-12-03T04:00:00.000Z", // 12:00 (240m)
        durationMinutes: 240,
        status: "closed",
        endClassification: "break",
        correctedBy: null,
        correctionReason: null,
        updatedAt: "2026-12-03T04:00:00.000Z",
      },
      {
        intervalId: "iv-2",
        siteId: "site-alpha",
        workerId: "wrk-1",
        deviceId: "dev-1",
        workDate: "2026-12-03",
        timeInEventId: "e3",
        timeOutEventId: "e4",
        startedAt: "2026-12-03T05:00:00.000Z", // 13:00 (60m break gap)
        endedAt: "2026-12-03T09:00:00.000Z", // 17:00 (240m)
        durationMinutes: 240,
        status: "closed",
        endClassification: "outside_shift",
        correctedBy: null,
        correctionReason: null,
        updatedAt: "2026-12-03T09:00:00.000Z",
      },
    ];

    const summary = computeDailyAttendanceSummary({
      siteId: "site-alpha",
      workerId: "wrk-1",
      workDate: "2026-12-03",
      intervals,
      schedule: SAMPLE_SCHEDULE,
    });

    expect(summary.workedMinutes).toBe(480);
    expect(summary.breakMinutes).toBe(60);
    expect(summary.intervalCount).toBe(2);
    expect(summary.dailyStatus).toBe("present");
  });
});

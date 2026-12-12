import { z } from "zod";

export const DEFAULT_TIMEZONE = "Asia/Manila";

export const SiteIdSchema = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9-_]*$/, "siteId must be lowercase alphanumeric with hyphens/underscores");

export const AdminClaimsSchema = z.object({
  role: z.literal("admin"),
  siteId: SiteIdSchema,
});

export const WorkerClaimsSchema = z.object({
  role: z.literal("worker"),
  siteId: SiteIdSchema,
  workerId: z.string().min(2).max(128),
});

export const HelmguardClaimsSchema = z.discriminatedUnion("role", [
  AdminClaimsSchema,
  WorkerClaimsSchema,
]);

export type AdminClaims = z.infer<typeof AdminClaimsSchema>;
export type WorkerClaims = z.infer<typeof WorkerClaimsSchema>;
export type HelmguardClaims = z.infer<typeof HelmguardClaimsSchema>;

export const GeoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).max(5000).optional(),
  altitudeMeters: z.number().optional(),
  speedMps: z.number().min(0).optional(),
  headingDeg: z.number().min(0).max(360).optional(),
});
export type GeoPoint = z.infer<typeof GeoPointSchema>;

export const GeofenceConfigSchema = z.object({
  type: z.enum(["polygon", "circle"]),
  name: z.string().min(1).max(120),
  center: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  radiusMeters: z.number().positive().max(50000).optional(),
  polygon: z
    .array(
      z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      })
    )
    .min(3)
    .optional(),
  active: z.boolean().default(true),
});
export type GeofenceConfig = z.infer<typeof GeofenceConfigSchema>;

export const SiteDocSchema = z.object({
  siteId: SiteIdSchema,
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(32),
  address: z.string().max(240),
  timezone: z.string().min(3).max(64).default(DEFAULT_TIMEZONE),
  geofence: GeofenceConfigSchema,
  settings: z.object({
    staleAfterSeconds: z.number().int().min(30).max(3600).default(120),
    offlineAfterSeconds: z.number().int().min(60).max(7200).default(300),
    buckleDebounceMs: z.number().int().min(200).max(10000).default(1500),
    smsEnabledForFallsOnly: z.literal(true).default(true),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SiteDoc = z.infer<typeof SiteDocSchema>;

export const UserDocSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email(),
  displayName: z.string().min(1).max(120),
  role: z.enum(["admin", "worker"]),
  siteId: SiteIdSchema,
  workerId: z.string().min(2).max(128).optional(),
  themePreference: z.enum(["system", "light", "dark"]).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type UserDoc = z.infer<typeof UserDocSchema>;

export const WorkerDocSchema = z.object({
  workerId: z.string().min(2).max(128),
  siteId: SiteIdSchema,
  uid: z.string().min(1).optional(),
  fullName: z.string().min(2).max(120),
  employeeCode: z.string().min(2).max(40),
  roleTitle: z.string().min(2).max(80),
  trade: z.string().max(80).default("General Construction"),
  assignedDeviceId: z.string().max(128).nullable().default(null),
  status: z.enum(["active", "inactive", "suspended"]).default("active"),
  emergencyNote: z.string().max(240).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type WorkerDoc = z.infer<typeof WorkerDocSchema>;

export const DeviceHealthStatusSchema = z.enum(["online", "stale", "offline"]);
export type DeviceHealthStatus = z.infer<typeof DeviceHealthStatusSchema>;

export const DeviceDocSchema = z.object({
  deviceId: z.string().min(2).max(128),
  siteId: SiteIdSchema,
  serialNumber: z.string().min(3).max(64),
  firmwareVersion: z.string().max(32).default("1.0.0"),
  assignedWorkerId: z.string().max(128).nullable().default(null),
  status: z.enum(["active", "disabled", "maintenance"]).default("active"),
  healthStatus: DeviceHealthStatusSchema.default("offline"),
  buckleState: z.enum(["closed", "open", "unknown"]).default("unknown"),
  batteryPercent: z.number().min(0).max(100).nullable().default(null),
  rssiDbm: z.number().min(-150).max(0).nullable().default(null),
  lastSeenAt: z.string().nullable().default(null),
  lastTelemetryAt: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DeviceDoc = z.infer<typeof DeviceDocSchema>;

export const TimeHHMMSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM (24-hour)");

export const BreakWindowSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(80),
  start: TimeHHMMSchema,
  end: TimeHHMMSchema,
});
export type BreakWindow = z.infer<typeof BreakWindowSchema>;

export const WorkScheduleDocSchema = z.object({
  scheduleId: z.string().min(2).max(128),
  siteId: SiteIdSchema,
  name: z.string().min(2).max(100),
  timezone: z.string().min(3).max(64).default(DEFAULT_TIMEZONE),
  workingDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  shiftStart: TimeHHMMSchema,
  shiftEnd: TimeHHMMSchema,
  graceMinutes: z.number().int().min(0).max(120).default(15),
  breaks: z.array(BreakWindowSchema).default([]),
  holidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).default([]),
  active: z.boolean().default(true),
  updatedAt: z.string(),
});
export type WorkScheduleDoc = z.infer<typeof WorkScheduleDocSchema>;

export const ScheduleExceptionDocSchema = z.object({
  exceptionId: z.string().min(2).max(128),
  siteId: SiteIdSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(["holiday", "non_working", "custom_shift"]),
  label: z.string().min(2).max(120),
  shiftStart: TimeHHMMSchema.optional(),
  shiftEnd: TimeHHMMSchema.optional(),
  breaks: z.array(BreakWindowSchema).optional(),
  updatedAt: z.string(),
});
export type ScheduleExceptionDoc = z.infer<typeof ScheduleExceptionDocSchema>;

export const AttendanceEventTypeSchema = z.enum(["TIME_IN", "TIME_OUT"]);
export type AttendanceEventType = z.infer<typeof AttendanceEventTypeSchema>;

export const ScheduleClassificationSchema = z.enum([
  "work",
  "break",
  "outside_shift",
]);
export type ScheduleClassification = z.infer<typeof ScheduleClassificationSchema>;

export const AttendanceEventDocSchema = z.object({
  eventId: z.string().min(4).max(128),
  siteId: SiteIdSchema,
  workerId: z.string().min(2).max(128),
  deviceId: z.string().min(2).max(128),
  type: AttendanceEventTypeSchema,
  buckleState: z.enum(["closed", "open"]),
  recordedAt: z.string(),
  receivedAt: z.string(),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  scheduleClassification: ScheduleClassificationSchema,
  generatedAlert: z.boolean(),
  source: z.enum(["helmet_buckle", "admin_correction"]),
  debounceMs: z.number().int().min(0).optional(),
  intervalId: z.string().optional(),
});
export type AttendanceEventDoc = z.infer<typeof AttendanceEventDocSchema>;

export const AttendanceIntervalDocSchema = z.object({
  intervalId: z.string().min(4).max(128),
  siteId: SiteIdSchema,
  workerId: z.string().min(2).max(128),
  deviceId: z.string().min(2).max(128),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeInEventId: z.string(),
  timeOutEventId: z.string().nullable(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  durationMinutes: z.number().min(0),
  status: z.enum(["open", "closed", "corrected"]),
  endClassification: ScheduleClassificationSchema.nullable().default(null),
  correctedBy: z.string().nullable().default(null),
  correctionReason: z.string().nullable().default(null),
  updatedAt: z.string(),
});
export type AttendanceIntervalDoc = z.infer<typeof AttendanceIntervalDocSchema>;

export const AttendanceDailySummaryDocSchema = z.object({
  summaryId: z.string().min(4).max(160),
  siteId: SiteIdSchema,
  workerId: z.string().min(2).max(128),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  firstTimeIn: z.string().nullable(),
  lastTimeOut: z.string().nullable(),
  workedMinutes: z.number().min(0),
  breakMinutes: z.number().min(0),
  intervalCount: z.number().int().min(0),
  unscheduledRemovals: z.number().int().min(0).default(0),
  dailyStatus: z.enum(["on_shift", "present", "late", "incomplete", "absent", "holiday"]),
  updatedAt: z.string(),
});
export type AttendanceDailySummaryDoc = z.infer<typeof AttendanceDailySummaryDocSchema>;

export const AttendanceCorrectionInputSchema = z.object({
  siteId: SiteIdSchema,
  intervalId: z.string().min(4).max(128),
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime().nullable(),
  reason: z.string().min(8, "Audit reason must be at least 8 characters").max(500),
});
export type AttendanceCorrectionInput = z.infer<typeof AttendanceCorrectionInputSchema>;

export const TelemetryPointDocSchema = z.object({
  telemetryId: z.string().min(4).max(128),
  eventId: z.string().min(4).max(128),
  siteId: SiteIdSchema,
  deviceId: z.string().min(2).max(128),
  workerId: z.string().min(2).max(128),
  location: GeoPointSchema,
  insideGeofence: z.boolean(),
  distanceOutsideMeters: z.number().min(0),
  batteryPercent: z.number().min(0).max(100),
  rssiDbm: z.number().min(-150).max(0).optional(),
  buckleState: z.enum(["closed", "open"]),
  recordedAt: z.string(),
  receivedAt: z.string(),
});
export type TelemetryPointDoc = z.infer<typeof TelemetryPointDocSchema>;

export const LatestLocationDocSchema = z.object({
  deviceId: z.string().min(2).max(128),
  siteId: SiteIdSchema,
  workerId: z.string().min(2).max(128),
  workerName: z.string().max(120).optional(),
  location: GeoPointSchema,
  insideGeofence: z.boolean(),
  distanceOutsideMeters: z.number().min(0),
  batteryPercent: z.number().min(0).max(100),
  buckleState: z.enum(["closed", "open", "unknown"]),
  healthStatus: DeviceHealthStatusSchema,
  recordedAt: z.string(),
  receivedAt: z.string(),
});
export type LatestLocationDoc = z.infer<typeof LatestLocationDocSchema>;

export const EmergencyTypeSchema = z.enum([
  "fall",
  "helmet_removal",
  "geofence_breach",
]);
export type EmergencyType = z.infer<typeof EmergencyTypeSchema>;

export const NotificationPolicySchema = z.enum(["web_only", "web_and_sms"]);
export type NotificationPolicy = z.infer<typeof NotificationPolicySchema>;

export const EmergencySeveritySchema = z.enum(["critical", "high", "medium"]);
export type EmergencySeverity = z.infer<typeof EmergencySeveritySchema>;

export const EmergencyStatusSchema = z.enum(["active", "acknowledged", "resolved"]);
export type EmergencyStatus = z.infer<typeof EmergencyStatusSchema>;

export const SensorSnapshotSchema = z.object({
  accelX: z.number().optional(),
  accelY: z.number().optional(),
  accelZ: z.number().optional(),
  impactG: z.number().min(0).max(100).optional(),
  tiltDeg: z.number().min(0).max(180).optional(),
  gyroX: z.number().optional(),
  gyroY: z.number().optional(),
  gyroZ: z.number().optional(),
  buckleState: z.enum(["closed", "open"]).optional(),
  batteryPercent: z.number().min(0).max(100).optional(),
  localBuzzerTriggered: z.boolean().optional(),
});
export type SensorSnapshot = z.infer<typeof SensorSnapshotSchema>;

export const EmergencyDocSchema = z.object({
  emergencyId: z.string().min(4).max(128),
  eventId: z.string().min(4).max(128),
  siteId: SiteIdSchema,
  workerId: z.string().min(2).max(128),
  workerName: z.string().max(120).optional(),
  deviceId: z.string().min(2).max(128),
  type: EmergencyTypeSchema,
  notificationPolicy: NotificationPolicySchema,
  severity: EmergencySeveritySchema,
  status: EmergencyStatusSchema,
  location: GeoPointSchema.nullable(),
  sensorSnapshot: SensorSnapshotSchema.nullable(),
  summary: z.string().max(300),
  recordedAt: z.string(),
  receivedAt: z.string(),
  acknowledgedAt: z.string().nullable().default(null),
  acknowledgedBy: z.string().nullable().default(null),
  resolvedAt: z.string().nullable().default(null),
  resolvedBy: z.string().nullable().default(null),
  resolutionNotes: z.string().max(1000).nullable().default(null),
  smsJobId: z.string().nullable().default(null),
});
export type EmergencyDoc = z.infer<typeof EmergencyDocSchema>;

export const EmergencyAuditDocSchema = z.object({
  auditId: z.string(),
  emergencyId: z.string(),
  siteId: SiteIdSchema,
  action: z.enum(["created", "acknowledged", "resolved", "sms_queued", "push_dispatched"]),
  actorUid: z.string(),
  actorRole: z.enum(["system", "admin", "device"]),
  notes: z.string().max(1000),
  createdAt: z.string(),
});
export type EmergencyAuditDoc = z.infer<typeof EmergencyAuditDocSchema>;

export const EmergencyStatusUpdateInputSchema = z
  .object({
    emergencyId: z.string().min(4).max(128),
    action: z.enum(["acknowledge", "resolve"]),
    notes: z.string().max(1000).optional(),
  })
  .refine(
    (data) => data.action !== "resolve" || (data.notes !== undefined && data.notes.trim().length >= 5),
    {
      message: "Resolution requires notes of at least 5 characters",
      path: ["notes"],
    }
  );
export type EmergencyStatusUpdateInput = z.infer<typeof EmergencyStatusUpdateInputSchema>;

export const NotificationDocSchema = z.object({
  notificationId: z.string(),
  siteId: SiteIdSchema,
  recipientRole: z.enum(["admin", "worker"]),
  workerId: z.string().nullable().default(null),
  emergencyId: z.string().nullable().default(null),
  category: z.enum(["fall", "helmet_removal", "geofence_breach", "device_health", "attendance"]),
  severity: z.enum(["critical", "high", "warning", "info"]),
  title: z.string().max(160),
  body: z.string().max(400),
  read: z.boolean().default(false),
  readAt: z.string().nullable().default(null),
  createdAt: z.string(),
});
export type NotificationDoc = z.infer<typeof NotificationDocSchema>;

export const NotificationTokenDocSchema = z.object({
  tokenId: z.string(),
  uid: z.string(),
  siteId: SiteIdSchema,
  role: z.enum(["admin", "worker"]),
  workerId: z.string().nullable().default(null),
  token: z.string().min(10).max(512),
  platform: z.enum(["web", "ios_pwa", "android_pwa"]).default("web"),
  valid: z.boolean().default(true),
  lastFailureReason: z.string().nullable().default(null),
  updatedAt: z.string(),
});
export type NotificationTokenDoc = z.infer<typeof NotificationTokenDocSchema>;

export const SmsJobStatusSchema = z.enum([
  "pending",
  "leased",
  "sending",
  "sent",
  "retrying",
  "failed",
]);
export type SmsJobStatus = z.infer<typeof SmsJobStatusSchema>;

export const SmsJobDocSchema = z.object({
  jobId: z.string(),
  siteId: SiteIdSchema,
  emergencyId: z.string(),
  emergencyType: z.literal("fall"),
  workerId: z.string(),
  deviceId: z.string(),
  messageBody: z.string().max(320),
  recipientCount: z.number().int().min(1),
  recipientLabels: z.array(z.string()).default([]),
  status: SmsJobStatusSchema,
  attemptCount: z.number().int().min(0).default(0),
  maxAttempts: z.number().int().min(1).max(10).default(5),
  leasedBy: z.string().nullable().default(null),
  leaseExpiresAt: z.string().nullable().default(null),
  nextAttemptAt: z.string(),
  lastError: z.string().nullable().default(null),
  sentAt: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SmsJobDoc = z.infer<typeof SmsJobDocSchema>;

export const EmergencyContactSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(2).max(100),
  role: z.string().min(2).max(80),
  phoneE164: z.string().regex(/^\+[1-9]\d{7,14}$/, "Phone must be valid E.164 format (+639...)"),
  active: z.boolean().default(true),
});
export type EmergencyContact = z.infer<typeof EmergencyContactSchema>;

export const RelayStatusDocSchema = z.object({
  relayId: z.string(),
  siteId: SiteIdSchema,
  status: z.enum(["online", "degraded", "offline"]),
  modemSignalRssi: z.number().nullable().default(null),
  simReady: z.boolean().default(false),
  lastHeartbeatAt: z.string(),
  jobsSentTotal: z.number().int().min(0).default(0),
  jobsFailedTotal: z.number().int().min(0).default(0),
  version: z.string().default("1.0.0"),
});
export type RelayStatusDoc = z.infer<typeof RelayStatusDocSchema>;

// --- Device & Internal Ingest Payloads ---

export const TelemetryIngestPayloadSchema = z.object({
  eventId: z.string().min(4).max(128),
  siteId: SiteIdSchema,
  deviceId: z.string().min(2).max(128),
  location: GeoPointSchema,
  batteryPercent: z.number().min(0).max(100),
  rssiDbm: z.number().min(-150).max(0).optional(),
  buckleState: z.enum(["closed", "open"]),
  recordedAt: z.string().datetime(),
});
export type TelemetryIngestPayload = z.infer<typeof TelemetryIngestPayloadSchema>;

export const AttendanceIngestPayloadSchema = z.object({
  eventId: z.string().min(4).max(128),
  siteId: SiteIdSchema,
  deviceId: z.string().min(2).max(128),
  buckleState: z.enum(["closed", "open"]),
  debounceMs: z.number().int().min(0).max(60000).default(1500),
  location: GeoPointSchema.optional(),
  batteryPercent: z.number().min(0).max(100).optional(),
  recordedAt: z.string().datetime(),
});
export type AttendanceIngestPayload = z.infer<typeof AttendanceIngestPayloadSchema>;

export const EmergencyIngestPayloadSchema = z.object({
  eventId: z.string().min(4).max(128),
  siteId: SiteIdSchema,
  deviceId: z.string().min(2).max(128),
  type: EmergencyTypeSchema,
  location: GeoPointSchema.nullable().optional(),
  sensorSnapshot: SensorSnapshotSchema.nullable().optional(),
  recordedAt: z.string().datetime(),
  // Clients/devices may try to pass notificationPolicy — backend ignores it!
  notificationPolicy: z.string().optional(),
});
export type EmergencyIngestPayload = z.infer<typeof EmergencyIngestPayloadSchema>;

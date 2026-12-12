import type { Firestore } from "firebase-admin/firestore";
import {
  canCreateSmsJob,
  EmergencyContactSchema,
  EmergencyIngestPayloadSchema,
  EmergencyStatusUpdateInputSchema,
  HMAC_HEADERS,
  resolveEmergencySeverity,
  resolveNotificationPolicy,
  verifyDeviceSignature,
  type DeviceDoc,
  type EmergencyAuditDoc,
  type EmergencyContact,
  type EmergencyDoc,
  type EmergencyType,
  type NotificationDoc,
  type NotificationTokenDoc,
  type RelayStatusDoc,
  type SmsJobDoc,
  type WorkerDoc,
} from "@helmguard/contracts";

export class EmergencyError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "EmergencyError";
  }
}

export interface PushDispatchResult {
  sentCount: number;
  failedTokens: Array<{ tokenId: string; reason: string }>;
}

export interface PushDispatcher {
  sendToTokens(params: {
    tokens: NotificationTokenDoc[];
    title: string;
    body: string;
    data: Record<string, string>;
  }): Promise<PushDispatchResult>;
}

function buildEmergencySummary(type: EmergencyType, workerName: string): string {
  switch (type) {
    case "fall":
      return `CRITICAL FALL DETECTED: ${workerName} — MPU6050 impact alert`;
    case "helmet_removal":
      return `Work-hour helmet removal: ${workerName} unbuckled during active shift`;
    case "geofence_breach":
      return `Geofence breach: ${workerName} exited the authorized site perimeter`;
  }
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length <= 4) return "****";
  return `***${digits.slice(-4)}`;
}

async function authenticateEmergencyRequest(params: {
  db: Firestore;
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  payloadDeviceId: string;
  payloadSiteId: string;
  internalSecret: string;
  nowMs: number;
}): Promise<{ device: DeviceDoc; worker: WorkerDoc; actorRole: "device" | "system" }> {
  const { db, headers, rawBody, payloadDeviceId, payloadSiteId, internalSecret, nowMs } = params;
  const getHeader = (name: string): string | undefined => {
    const val = headers[name] ?? headers[name.toLowerCase()];
    return Array.isArray(val) ? val[0] : val;
  };

  const deviceId = getHeader(HMAC_HEADERS.deviceId);
  const timestamp = getHeader(HMAC_HEADERS.timestamp);
  const nonce = getHeader(HMAC_HEADERS.nonce);
  const signature = getHeader(HMAC_HEADERS.signature);
  const internalService = getHeader(HMAC_HEADERS.internalService);

  if (!deviceId || deviceId !== payloadDeviceId) {
    throw new EmergencyError(401, "device_mismatch", "Header deviceId does not match payload deviceId");
  }

  const deviceSnap = await db.collection("devices").doc(deviceId).get();
  if (!deviceSnap.exists) {
    throw new EmergencyError(401, "unknown_device", "Device is not registered");
  }
  const device = deviceSnap.data() as DeviceDoc;
  if (device.status !== "active") {
    throw new EmergencyError(403, "device_disabled", "Device is disabled");
  }
  if (device.siteId !== payloadSiteId) {
    throw new EmergencyError(403, "cross_site_rejected", "Payload siteId does not match device site assignment");
  }

  let secretToUse: string;
  let actorRole: "device" | "system" = "device";

  if (internalService === "telemetry-server-1") {
    secretToUse = internalSecret;
    actorRole = "system";
  } else {
    const secretSnap = await db.collection("deviceSecrets").doc(deviceId).get();
    if (!secretSnap.exists) {
      throw new EmergencyError(401, "missing_secret", "Device HMAC secret not found");
    }
    const secretData = secretSnap.data() as { hmacSecret?: string; siteId?: string; active?: boolean };
    if (secretData.active === false || !secretData.hmacSecret || secretData.siteId !== device.siteId) {
      throw new EmergencyError(403, "invalid_device_secret", "Device credentials invalid or cross-site");
    }
    secretToUse = secretData.hmacSecret;
  }

  const verify = verifyDeviceSignature({
    deviceId,
    timestamp,
    nonce,
    signature,
    rawBody,
    secret: secretToUse,
    nowMs,
  });

  if (!verify.ok) {
    throw new EmergencyError(401, verify.reason ?? "invalid_signature", `Signature check failed: ${verify.reason}`);
  }

  // Atomic nonce replay check
  const nonceDocId = `emg_${deviceId}_${nonce}`;
  const nonceRef = db.collection("deviceNonces").doc(nonceDocId);
  await db.runTransaction(async (tx) => {
    const existing = await tx.get(nonceRef);
    if (existing.exists) {
      throw new EmergencyError(409, "replayed_nonce", "Request nonce has already been used");
    }
    tx.set(nonceRef, {
      nonceId: nonceDocId,
      deviceId,
      siteId: device.siteId,
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + 15 * 60 * 1000).toISOString(),
    });
  });

  if (!device.assignedWorkerId) {
    throw new EmergencyError(403, "unassigned_device", "Device has no assigned worker");
  }

  const workerSnap = await db.collection("workers").doc(device.assignedWorkerId).get();
  if (!workerSnap.exists) {
    throw new EmergencyError(403, "worker_not_found", "Assigned worker does not exist");
  }
  const worker = workerSnap.data() as WorkerDoc;
  if (worker.siteId !== device.siteId) {
    throw new EmergencyError(403, "worker_site_mismatch", "Worker does not belong to device site");
  }

  return { device, worker, actorRole };
}

export async function processEmergencyIngest(params: {
  db: Firestore;
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  internalSecret?: string;
  nowMs?: number;
}) {
  const {
    db,
    headers,
    rawBody,
    internalSecret = process.env.HELMGUARD_INTERNAL_SECRET ?? "helmguard-dev-internal-secret",
    nowMs = Date.now(),
  } = params;

  const parsedJson = JSON.parse(rawBody);
  const payload = EmergencyIngestPayloadSchema.parse(parsedJson);

  const authCtx = await authenticateEmergencyRequest({
    db,
    headers,
    rawBody,
    payloadDeviceId: payload.deviceId,
    payloadSiteId: payload.siteId,
    internalSecret,
    nowMs,
  });

  // Authoritative policy & severity — client/device supplied notificationPolicy is ALWAYS ignored
  const notificationPolicy = resolveNotificationPolicy(payload.type);
  const severity = resolveEmergencySeverity(payload.type);
  const receivedAt = new Date(nowMs).toISOString();

  const emergencyRef = db.collection("emergencies").doc(payload.eventId);

  const txResult = await db.runTransaction(async (tx) => {
    const existing = await tx.get(emergencyRef);
    if (existing.exists) {
      return {
        duplicate: true,
        emergency: existing.data() as EmergencyDoc,
      };
    }

    const emergencyDoc: EmergencyDoc = {
      emergencyId: payload.eventId,
      eventId: payload.eventId,
      siteId: authCtx.device.siteId,
      workerId: authCtx.worker.workerId,
      workerName: authCtx.worker.fullName,
      deviceId: authCtx.device.deviceId,
      type: payload.type,
      notificationPolicy,
      severity,
      status: "active",
      location: payload.location ?? null,
      sensorSnapshot: payload.sensorSnapshot ?? null,
      summary: buildEmergencySummary(payload.type, authCtx.worker.fullName),
      recordedAt: payload.recordedAt,
      receivedAt,
      acknowledgedAt: null,
      acknowledgedBy: null,
      resolvedAt: null,
      resolvedBy: null,
      resolutionNotes: null,
      smsJobId: null,
    };

    const auditId = `aud_created_${payload.eventId}`;
    const auditDoc: EmergencyAuditDoc = {
      auditId,
      emergencyId: payload.eventId,
      siteId: authCtx.device.siteId,
      action: "created",
      actorUid: authCtx.device.deviceId,
      actorRole: authCtx.actorRole,
      notes: `Incident persisted with server-enforced policy=${notificationPolicy}, severity=${severity}`,
      createdAt: receivedAt,
    };

    tx.set(emergencyRef, emergencyDoc);
    tx.set(emergencyRef.collection("audit").doc(auditId), auditDoc);

    return {
      duplicate: false,
      emergency: emergencyDoc,
    };
  });

  return {
    ok: true,
    duplicate: txResult.duplicate,
    emergency: txResult.emergency,
  };
}

export async function processEmergencyFanout(params: {
  db: Firestore;
  emergency: EmergencyDoc;
  pushDispatcher?: PushDispatcher;
  nowMs?: number;
}) {
  const { db, emergency, pushDispatcher, nowMs = Date.now() } = params;
  const nowIso = new Date(nowMs).toISOString();

  // 1. Create site-scoped Admin notification + Worker self-notification (idempotent doc IDs)
  const adminNotifId = `notif_admin_${emergency.emergencyId}`;
  const workerNotifId = `notif_worker_${emergency.emergencyId}`;

  const adminNotification: NotificationDoc = {
    notificationId: adminNotifId,
    siteId: emergency.siteId,
    recipientRole: "admin",
    workerId: emergency.workerId,
    emergencyId: emergency.emergencyId,
    category: emergency.type,
    severity: emergency.severity === "medium" ? "warning" : emergency.severity,
    title:
      emergency.type === "fall"
        ? "CRITICAL FALL ALERT"
        : emergency.type === "geofence_breach"
          ? "Site Geofence Breach"
          : "Work-Hour Helmet Removal",
    body: emergency.summary,
    read: false,
    readAt: null,
    createdAt: nowIso,
  };

  const workerNotification: NotificationDoc = {
    notificationId: workerNotifId,
    siteId: emergency.siteId,
    recipientRole: "worker",
    workerId: emergency.workerId,
    emergencyId: emergency.emergencyId,
    category: emergency.type,
    severity: emergency.severity === "medium" ? "warning" : emergency.severity,
    title:
      emergency.type === "fall"
        ? "Fall Alert Triggered on Your Helmet"
        : emergency.type === "geofence_breach"
          ? "You Exited the Site Geofence"
          : "Helmet Unbuckled During Work Hours",
    body: emergency.summary,
    read: false,
    readAt: null,
    createdAt: nowIso,
  };

  await Promise.all([
    db.collection("notifications").doc(adminNotifId).set(adminNotification, { merge: true }),
    db.collection("notifications").doc(workerNotifId).set(workerNotification, { merge: true }),
  ]);

  // 2. Dispatch FCM push ONLY to Admins assigned to emergency.siteId
  let pushSentCount = 0;
  let pushFailedCount = 0;
  try {
    const tokensSnap = await db
      .collection("notificationTokens")
      .where("siteId", "==", emergency.siteId)
      .where("role", "==", "admin")
      .where("valid", "==", true)
      .get();

    const adminTokens = tokensSnap.docs
      .map((d) => d.data() as NotificationTokenDoc)
      .filter((t) => t.siteId === emergency.siteId && t.role === "admin");

    if (adminTokens.length > 0 && pushDispatcher) {
      const pushResult = await pushDispatcher.sendToTokens({
        tokens: adminTokens,
        title: adminNotification.title,
        body: adminNotification.body,
        data: {
          siteId: emergency.siteId,
          emergencyId: emergency.emergencyId,
          type: emergency.type,
          severity: emergency.severity,
          url: `/emergencies/${emergency.emergencyId}`,
        },
      });
      pushSentCount = pushResult.sentCount;
      pushFailedCount = pushResult.failedTokens.length;

      // Mark invalid/expired tokens
      for (const fail of pushResult.failedTokens) {
        await db.collection("notificationTokens").doc(fail.tokenId).set(
          {
            valid: false,
            lastFailureReason: fail.reason,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      }

      const pushAuditId = `aud_push_${emergency.emergencyId}`;
      await db
        .collection("emergencies")
        .doc(emergency.emergencyId)
        .collection("audit")
        .doc(pushAuditId)
        .set({
          auditId: pushAuditId,
          emergencyId: emergency.emergencyId,
          siteId: emergency.siteId,
          action: "push_dispatched",
          actorUid: "emergency-fanout",
          actorRole: "system",
          notes: `Push dispatched to site ${emergency.siteId} admins: sent=${pushSentCount}, failed=${pushFailedCount}`,
          createdAt: nowIso,
        });
    }
  } catch {
    // Push failure NEVER deletes or rolls back the emergency
  }

  // 3. Create EXACTLY ONE SMS job ONLY for backend-verified fall incidents
  let smsJobCreated = false;
  let smsJobId: string | null = null;

  if (canCreateSmsJob(emergency.type, emergency.notificationPolicy)) {
    try {
      const contactsSnap = await db
        .collection("sites")
        .doc(emergency.siteId)
        .collection("private")
        .doc("emergencyContacts")
        .get();

      const rawContacts =
        (contactsSnap.data()?.contacts as EmergencyContact[] | undefined) ?? [];
      const activeContacts = rawContacts.filter((c) => c.active !== false);

      if (activeContacts.length > 0) {
        smsJobId = `sms_${emergency.emergencyId}`;
        const jobRef = db.collection("smsJobs").doc(smsJobId);

        const created = await db.runTransaction(async (tx) => {
          const existing = await tx.get(jobRef);
          if (existing.exists) return false;

          const locStr = emergency.location
            ? `${emergency.location.lat.toFixed(5)},${emergency.location.lng.toFixed(5)}`
            : "GPS unavailable";

          const messageBody = `[HELMGUARD FALL] Site:${emergency.siteId} Worker:${emergency.workerName ?? emergency.workerId} GPS:${locStr} Time:${emergency.recordedAt}`;

          const jobDoc: SmsJobDoc = {
            jobId: smsJobId!,
            siteId: emergency.siteId,
            emergencyId: emergency.emergencyId,
            emergencyType: "fall",
            workerId: emergency.workerId,
            deviceId: emergency.deviceId,
            messageBody: messageBody.slice(0, 320),
            recipientCount: activeContacts.length,
            recipientLabels: activeContacts.map(
              (c) => `${c.name} (${c.role} · ${maskPhone(c.phoneE164)})`
            ),
            status: "pending",
            attemptCount: 0,
            maxAttempts: 5,
            leasedBy: null,
            leaseExpiresAt: null,
            nextAttemptAt: nowIso,
            lastError: null,
            sentAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          tx.set(jobRef, jobDoc);
          tx.update(db.collection("emergencies").doc(emergency.emergencyId), {
            smsJobId,
          });
          tx.set(
            db
              .collection("emergencies")
              .doc(emergency.emergencyId)
              .collection("audit")
              .doc(`aud_sms_${emergency.emergencyId}`),
            {
              auditId: `aud_sms_${emergency.emergencyId}`,
              emergencyId: emergency.emergencyId,
              siteId: emergency.siteId,
              action: "sms_queued",
              actorUid: "emergency-fanout",
              actorRole: "system",
              notes: `Queued fall-only SMS job ${smsJobId} for ${activeContacts.length} site contact(s)`,
              createdAt: nowIso,
            }
          );
          return true;
        });

        smsJobCreated = created;
      }
    } catch {
      // SMS queueing failure NEVER deletes or rolls back the emergency
      smsJobCreated = false;
    }
  }

  return {
    adminNotifId,
    workerNotifId,
    pushSentCount,
    pushFailedCount,
    smsJobCreated,
    smsJobId,
  };
}

export async function processEmergencyStatusUpdate(params: {
  db: Firestore;
  actorUid: string;
  actorRole: string | undefined;
  actorSiteId: string | undefined;
  input: unknown;
  nowMs?: number;
}) {
  const { db, actorUid, actorRole, actorSiteId, nowMs = Date.now() } = params;
  if (actorRole !== "admin" || !actorSiteId) {
    throw new EmergencyError(403, "admin_required", "Only site admins may acknowledge or resolve emergencies");
  }

  const parsed = EmergencyStatusUpdateInputSchema.parse(params.input);
  const emergencyRef = db.collection("emergencies").doc(parsed.emergencyId);
  const nowIso = new Date(nowMs).toISOString();

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(emergencyRef);
    if (!snap.exists) {
      throw new EmergencyError(404, "emergency_not_found", "Emergency incident not found");
    }
    const existing = snap.data() as EmergencyDoc;
    if (existing.siteId !== actorSiteId) {
      throw new EmergencyError(403, "cross_site_rejected", "Cannot manage emergencies belonging to another project site");
    }

    const nextStatus = parsed.action === "acknowledge" ? "acknowledged" : "resolved";
    const updates: Partial<EmergencyDoc> =
      parsed.action === "acknowledge"
        ? {
            status: "acknowledged",
            acknowledgedAt: existing.acknowledgedAt ?? nowIso,
            acknowledgedBy: existing.acknowledgedBy ?? actorUid,
          }
        : {
            status: "resolved",
            acknowledgedAt: existing.acknowledgedAt ?? nowIso,
            acknowledgedBy: existing.acknowledgedBy ?? actorUid,
            resolvedAt: nowIso,
            resolvedBy: actorUid,
            resolutionNotes: parsed.notes!.trim(),
          };

    const auditId = `aud_${parsed.action}_${nowMs}`;
    const auditDoc: EmergencyAuditDoc = {
      auditId,
      emergencyId: existing.emergencyId,
      siteId: existing.siteId,
      action: nextStatus,
      actorUid,
      actorRole: "admin",
      notes:
        parsed.notes?.trim() ||
        (parsed.action === "acknowledge"
          ? "Acknowledged by site safety administrator"
          : "Resolved"),
      createdAt: nowIso,
    };

    tx.update(emergencyRef, updates);
    tx.set(emergencyRef.collection("audit").doc(auditId), auditDoc);

    return {
      ...existing,
      ...updates,
      auditId,
    };
  });

  return { ok: true, emergency: updated };
}

export async function getSiteNotificationHealth(params: {
  db: Firestore;
  actorRole: string | undefined;
  actorSiteId: string | undefined;
}) {
  const { db, actorRole, actorSiteId } = params;
  if (actorRole !== "admin" || !actorSiteId) {
    throw new EmergencyError(403, "admin_required", "Only site admins can inspect notification health");
  }

  const [tokensSnap, smsSnap, relaySnap] = await Promise.all([
    db.collection("notificationTokens").where("siteId", "==", actorSiteId).get(),
    db.collection("smsJobs").where("siteId", "==", actorSiteId).get(),
    db.collection("sites").doc(actorSiteId).collection("relayStatus").get(),
  ]);

  const tokens = tokensSnap.docs.map((d) => d.data() as NotificationTokenDoc);
  const smsJobs = smsSnap.docs.map((d) => d.data() as SmsJobDoc);
  const relays = relaySnap.docs.map((d) => d.data() as RelayStatusDoc);

  return {
    siteId: actorSiteId,
    tokens: {
      total: tokens.length,
      valid: tokens.filter((t) => t.valid).length,
      expired: tokens.filter((t) => !t.valid).length,
    },
    sms: {
      total: smsJobs.length,
      pending: smsJobs.filter((j) => j.status === "pending" || j.status === "retrying").length,
      inFlight: smsJobs.filter((j) => j.status === "leased" || j.status === "sending").length,
      sent: smsJobs.filter((j) => j.status === "sent").length,
      failed: smsJobs.filter((j) => j.status === "failed").length,
    },
    relays,
  };
}

export async function manageSiteEmergencyContacts(params: {
  db: Firestore;
  actorRole: string | undefined;
  actorSiteId: string | undefined;
  action: "list" | "upsert" | "remove";
  contact?: unknown;
  contactId?: string;
}) {
  const { db, actorRole, actorSiteId, action } = params;
  if (actorRole !== "admin" || !actorSiteId) {
    throw new EmergencyError(403, "admin_required", "Only site admins can manage emergency contacts");
  }

  const docRef = db
    .collection("sites")
    .doc(actorSiteId)
    .collection("private")
    .doc("emergencyContacts");

  const snap = await docRef.get();
  const existing = (snap.data()?.contacts as EmergencyContact[] | undefined) ?? [];

  if (action === "list") {
    return {
      siteId: actorSiteId,
      contacts: existing.map((c) => ({
        id: c.id,
        name: c.name,
        role: c.role,
        maskedPhone: maskPhone(c.phoneE164),
        active: c.active,
      })),
    };
  }

  const nowIso = new Date().toISOString();

  if (action === "upsert") {
    const validated = EmergencyContactSchema.parse(params.contact);
    const next = [
      ...existing.filter((c) => c.id !== validated.id),
      validated,
    ];
    await docRef.set({ siteId: actorSiteId, contacts: next, updatedAt: nowIso }, { merge: true });
    return {
      ok: true,
      contacts: next.map((c) => ({
        id: c.id,
        name: c.name,
        role: c.role,
        maskedPhone: maskPhone(c.phoneE164),
        active: c.active,
      })),
    };
  }

  if (action === "remove" && params.contactId) {
    const next = existing.filter((c) => c.id !== params.contactId);
    await docRef.set({ siteId: actorSiteId, contacts: next, updatedAt: nowIso }, { merge: true });
    return {
      ok: true,
      contacts: next.map((c) => ({
        id: c.id,
        name: c.name,
        role: c.role,
        maskedPhone: maskPhone(c.phoneE164),
        active: c.active,
      })),
    };
  }

  throw new EmergencyError(400, "invalid_action", "Unsupported contact action");
}

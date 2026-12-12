import type { Firestore } from "firebase-admin/firestore";
import {
  HMAC_HEADERS,
  verifyDeviceSignature,
  type DeviceDoc,
  type WorkerDoc,
} from "@helmguard/contracts";

export interface AuthenticatedDeviceContext {
  device: DeviceDoc;
  worker: WorkerDoc;
  siteId: string;
}

export class DeviceAuthError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "DeviceAuthError";
  }
}

export async function authenticateDeviceRequest(params: {
  db: Firestore;
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  payloadDeviceId: string;
  payloadSiteId: string;
  nowMs?: number;
}): Promise<AuthenticatedDeviceContext> {
  const { db, headers, rawBody, payloadDeviceId, payloadSiteId } = params;
  const getHeader = (name: string): string | undefined => {
    const val = headers[name] ?? headers[name.toLowerCase()];
    return Array.isArray(val) ? val[0] : val;
  };

  const deviceId = getHeader(HMAC_HEADERS.deviceId);
  const timestamp = getHeader(HMAC_HEADERS.timestamp);
  const nonce = getHeader(HMAC_HEADERS.nonce);
  const signature = getHeader(HMAC_HEADERS.signature);

  if (!deviceId || deviceId !== payloadDeviceId) {
    throw new DeviceAuthError(401, "device_mismatch", "Header deviceId does not match payload deviceId");
  }

  const [deviceSnap, secretSnap] = await Promise.all([
    db.collection("devices").doc(deviceId).get(),
    db.collection("deviceSecrets").doc(deviceId).get(),
  ]);

  if (!deviceSnap.exists || !secretSnap.exists) {
    throw new DeviceAuthError(401, "unknown_device", "Device is not registered or provisioned");
  }

  const device = deviceSnap.data() as DeviceDoc;
  const secretData = secretSnap.data() as { hmacSecret?: string; siteId?: string; active?: boolean };

  if (device.status !== "active" || secretData.active === false || !secretData.hmacSecret) {
    throw new DeviceAuthError(403, "device_disabled", "Device is disabled or inactive");
  }

  // Never trust client/device-supplied siteId without checking authoritative assignment
  if (device.siteId !== payloadSiteId || secretData.siteId !== device.siteId) {
    throw new DeviceAuthError(403, "cross_site_rejected", "Payload siteId does not match authoritative device site assignment");
  }

  const verification = verifyDeviceSignature({
    deviceId,
    timestamp,
    nonce,
    signature,
    rawBody,
    secret: secretData.hmacSecret,
    nowMs: params.nowMs,
  });

  if (!verification.ok) {
    throw new DeviceAuthError(401, verification.reason ?? "invalid_signature", `Signature verification failed: ${verification.reason}`);
  }

  // Atomic replay check via deviceNonces
  const nonceDocId = `${deviceId}_${nonce}`;
  const nonceRef = db.collection("deviceNonces").doc(nonceDocId);
  await db.runTransaction(async (tx) => {
    const existing = await tx.get(nonceRef);
    if (existing.exists) {
      throw new DeviceAuthError(409, "replayed_nonce", "Request nonce has already been used");
    }
    const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();
    tx.set(nonceRef, {
      nonceId: nonceDocId,
      deviceId,
      siteId: device.siteId,
      createdAt: nowIso,
      expiresAt: new Date((params.nowMs ?? Date.now()) + 15 * 60 * 1000).toISOString(),
    });
  });

  if (!device.assignedWorkerId) {
    throw new DeviceAuthError(403, "unassigned_device", "Device has no assigned worker");
  }

  const workerSnap = await db.collection("workers").doc(device.assignedWorkerId).get();
  if (!workerSnap.exists) {
    throw new DeviceAuthError(403, "worker_not_found", "Assigned worker does not exist");
  }

  const worker = workerSnap.data() as WorkerDoc;
  if (worker.siteId !== device.siteId) {
    throw new DeviceAuthError(403, "worker_site_mismatch", "Assigned worker does not belong to device site");
  }

  return {
    device,
    worker,
    siteId: device.siteId,
  };
}

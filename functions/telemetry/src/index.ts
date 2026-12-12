import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { onRequest, onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { ZodError } from "zod";
import { DeviceAuthError } from "./auth.js";
import {
  createHttpEmergencyDispatcher,
  processAttendanceCorrection,
  processAttendanceIngest,
  processTelemetryIngest,
  recomputeAttendanceSummary,
  runDeviceHealthMonitor,
} from "./service.js";

if (getApps().length === 0) {
  initializeApp();
}

const db = getFirestore();

function getEmergencyDispatcher() {
  const url =
    process.env.EMERGENCY_INGEST_URL ??
    "http://127.0.0.1:5001/demo-helmguard/asia-southeast1/emergencyIngest";
  const secret =
    process.env.HELMGUARD_INTERNAL_SECRET ?? "helmguard-dev-internal-secret";
  return createHttpEmergencyDispatcher(url, secret);
}

function getRawBody(req: { rawBody?: Buffer; body: unknown }): string {
  if (req.rawBody && Buffer.isBuffer(req.rawBody)) {
    return req.rawBody.toString("utf8");
  }
  return typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
}

export const telemetryIngest = onRequest(
  {
    region: "asia-southeast1",
    maxInstances: 40,
    concurrency: 80,
    timeoutSeconds: 15,
    cors: true,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "method_not_allowed" });
      return;
    }
    try {
      const result = await processTelemetryIngest({
        db,
        headers: req.headers,
        rawBody: getRawBody(req),
        dispatcher: getEmergencyDispatcher(),
      });
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof DeviceAuthError) {
        res.status(err.statusCode).json({ error: err.code, message: err.message });
        return;
      }
      if (err instanceof ZodError) {
        res.status(400).json({ error: "validation_error", issues: err.issues });
        return;
      }
      res.status(500).json({ error: "internal_error", message: (err as Error).message });
    }
  }
);

export const attendanceIngest = onRequest(
  {
    region: "asia-southeast1",
    maxInstances: 20,
    concurrency: 40,
    timeoutSeconds: 15,
    cors: true,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({ error: "method_not_allowed" });
      return;
    }
    try {
      const result = await processAttendanceIngest({
        db,
        headers: req.headers,
        rawBody: getRawBody(req),
        dispatcher: getEmergencyDispatcher(),
      });
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof DeviceAuthError) {
        res.status(err.statusCode).json({ error: err.code, message: err.message });
        return;
      }
      if (err instanceof ZodError) {
        res.status(400).json({ error: "validation_error", issues: err.issues });
        return;
      }
      res.status(500).json({ error: "internal_error", message: (err as Error).message });
    }
  }
);

export const attendanceSummary = onCall(
  {
    region: "asia-southeast1",
    maxInstances: 10,
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required");
    }
    const role = request.auth.token.role as string | undefined;
    const siteId = request.auth.token.siteId as string | undefined;

    if (role !== "admin" || !siteId) {
      throw new HttpsError("permission-denied", "Only assigned site admins may manage attendance summaries");
    }

    const data = request.data as Record<string, unknown>;
    try {
      if (data.action === "correct") {
        return await processAttendanceCorrection({
          db,
          actorUid: request.auth.uid,
          actorRole: role,
          actorSiteId: siteId,
          input: data.payload,
        });
      }

      if (data.action === "recompute") {
        const targetSiteId = String(data.siteId ?? "");
        const workerId = String(data.workerId ?? "");
        const workDate = String(data.workDate ?? "");
        if (targetSiteId !== siteId) {
          throw new HttpsError("permission-denied", "Cross-site recompute rejected");
        }
        return await recomputeAttendanceSummary({
          db,
          siteId,
          workerId,
          workDate,
        });
      }

      throw new HttpsError("invalid-argument", "Unsupported action");
    } catch (err) {
      if (err instanceof HttpsError) throw err;
      if (err instanceof DeviceAuthError) {
        throw new HttpsError("permission-denied", err.message);
      }
      if (err instanceof ZodError) {
        throw new HttpsError("invalid-argument", err.issues.map((i) => i.message).join("; "));
      }
      throw new HttpsError("internal", (err as Error).message);
    }
  }
);

export const deviceHealthMonitor = onSchedule(
  {
    region: "asia-southeast1",
    schedule: "every 2 minutes",
    maxInstances: 2,
  },
  async () => {
    await runDeviceHealthMonitor({ db });
  }
);

export * from "./auth.js";
export * from "./service.js";

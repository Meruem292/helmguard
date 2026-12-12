import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onRequest, onCall, HttpsError } from "firebase-functions/v2/https";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { ZodError } from "zod";
import type { EmergencyDoc } from "@helmguard/contracts";
import {
  EmergencyError,
  getSiteNotificationHealth,
  manageSiteEmergencyContacts,
  processEmergencyFanout,
  processEmergencyIngest,
  processEmergencyStatusUpdate,
  type PushDispatcher,
} from "./service.js";

if (getApps().length === 0) {
  initializeApp();
}

const db = getFirestore();

const fcmPushDispatcher: PushDispatcher = {
  async sendToTokens({ tokens, title, body, data }) {
    const messaging = getMessaging();
    const response = await messaging.sendEachForMulticast({
      tokens: tokens.map((t) => t.token),
      notification: { title, body },
      data,
      webpush: {
        headers: { Urgency: "high" },
        notification: {
          title,
          body,
          requireInteraction: data.severity === "critical",
        },
      },
    });

    const failedTokens: Array<{ tokenId: string; reason: string }> = [];
    response.responses.forEach((res, idx) => {
      if (!res.success) {
        failedTokens.push({
          tokenId: tokens[idx].tokenId,
          reason: res.error?.code ?? "unknown_fcm_error",
        });
      }
    });

    return {
      sentCount: response.successCount,
      failedTokens,
    };
  },
};

function getRawBody(req: { rawBody?: Buffer; body: unknown }): string {
  if (req.rawBody && Buffer.isBuffer(req.rawBody)) {
    return req.rawBody.toString("utf8");
  }
  return typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
}

export const emergencyIngest = onRequest(
  {
    region: "asia-southeast1",
    maxInstances: 30,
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
      const result = await processEmergencyIngest({
        db,
        headers: req.headers,
        rawBody: getRawBody(req),
      });
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof EmergencyError) {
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

export const emergencyFanout = onDocumentCreated(
  {
    region: "asia-southeast1",
    document: "emergencies/{emergencyId}",
    maxInstances: 20,
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const emergency = snap.data() as EmergencyDoc;
    await processEmergencyFanout({
      db,
      emergency,
      pushDispatcher: fcmPushDispatcher,
    });
  }
);

export const emergencyStatusUpdate = onCall(
  {
    region: "asia-southeast1",
    maxInstances: 15,
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required");
    }
    try {
      return await processEmergencyStatusUpdate({
        db,
        actorUid: request.auth.uid,
        actorRole: request.auth.token.role as string | undefined,
        actorSiteId: request.auth.token.siteId as string | undefined,
        input: request.data,
      });
    } catch (err) {
      if (err instanceof EmergencyError) {
        throw new HttpsError(
          err.statusCode === 404 ? "not-found" : "permission-denied",
          err.message
        );
      }
      if (err instanceof ZodError) {
        throw new HttpsError("invalid-argument", err.issues.map((i) => i.message).join("; "));
      }
      throw new HttpsError("internal", (err as Error).message);
    }
  }
);

export const notificationHealth = onCall(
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
    const data = (request.data ?? {}) as Record<string, unknown>;

    try {
      if (data.action === "contacts_list") {
        return await manageSiteEmergencyContacts({
          db,
          actorRole: role,
          actorSiteId: siteId,
          action: "list",
        });
      }
      if (data.action === "contacts_upsert") {
        return await manageSiteEmergencyContacts({
          db,
          actorRole: role,
          actorSiteId: siteId,
          action: "upsert",
          contact: data.contact,
        });
      }
      if (data.action === "contacts_remove") {
        return await manageSiteEmergencyContacts({
          db,
          actorRole: role,
          actorSiteId: siteId,
          action: "remove",
          contactId: String(data.contactId ?? ""),
        });
      }

      return await getSiteNotificationHealth({
        db,
        actorRole: role,
        actorSiteId: siteId,
      });
    } catch (err) {
      if (err instanceof EmergencyError) {
        throw new HttpsError("permission-denied", err.message);
      }
      if (err instanceof ZodError) {
        throw new HttpsError("invalid-argument", err.issues.map((i) => i.message).join("; "));
      }
      throw new HttpsError("internal", (err as Error).message);
    }
  }
);

export * from "./service.js";

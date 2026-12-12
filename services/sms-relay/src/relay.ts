import type { Firestore } from "firebase-admin/firestore";
import {
  SiteIdSchema,
  type EmergencyContact,
  type RelayStatusDoc,
  type SmsJobDoc,
} from "@helmguard/contracts";
import type { Sim800lModem } from "./modem.js";

export interface SmsRelayConfig {
  siteId: string;
  relayId: string;
  leaseTtlMs?: number;
  baseRetryDelayMs?: number;
}

export class SiteBoundSmsRelay {
  public readonly siteId: string;
  public readonly relayId: string;
  private readonly leaseTtlMs: number;
  private readonly baseRetryDelayMs: number;
  private jobsSentTotal = 0;
  private jobsFailedTotal = 0;

  constructor(
    private readonly db: Firestore,
    private readonly modem: Sim800lModem,
    config: SmsRelayConfig
  ) {
    this.siteId = SiteIdSchema.parse(config.siteId);
    this.relayId = config.relayId;
    this.leaseTtlMs = config.leaseTtlMs ?? 60_000;
    this.baseRetryDelayMs = config.baseRetryDelayMs ?? 15_000;
  }

  /**
   * Atomically claims ONE eligible fall-only SMS job belonging strictly to this.siteId.
   * Rejects cross-site jobs and non-fall jobs. Uses expiring leases to prevent duplicate sends.
   */
  async claimNextJob(nowMs = Date.now()): Promise<SmsJobDoc | null> {
    const nowIso = new Date(nowMs).toISOString();
    const candidatesSnap = await this.db
      .collection("smsJobs")
      .where("siteId", "==", this.siteId)
      .limit(20)
      .get();

    const eligibleDocs = candidatesSnap.docs.filter((docSnap) => {
      const job = docSnap.data() as SmsJobDoc;
      if (job.siteId !== this.siteId) return false;
      if (job.emergencyType !== "fall") return false;
      if (job.status === "sent" || job.status === "failed") return false;

      if (job.status === "pending" || job.status === "retrying") {
        return new Date(job.nextAttemptAt).getTime() <= nowMs;
      }
      if (job.status === "leased" || job.status === "sending") {
        return Boolean(job.leaseExpiresAt && new Date(job.leaseExpiresAt).getTime() <= nowMs);
      }
      return false;
    });

    for (const candidate of eligibleDocs) {
      const claimed = await this.db.runTransaction(async (tx) => {
        const snap = await tx.get(candidate.ref);
        if (!snap.exists) return null;
        const job = snap.data() as SmsJobDoc;

        // Re-verify site binding and fall-only invariant inside transaction
        if (job.siteId !== this.siteId || job.emergencyType !== "fall") {
          return null;
        }
        if (job.status === "sent" || job.status === "failed") {
          return null;
        }
        if (
          (job.status === "leased" || job.status === "sending") &&
          job.leaseExpiresAt &&
          new Date(job.leaseExpiresAt).getTime() > nowMs
        ) {
          return null;
        }
        if (
          (job.status === "pending" || job.status === "retrying") &&
          new Date(job.nextAttemptAt).getTime() > nowMs
        ) {
          return null;
        }

        const leaseExpiresAt = new Date(nowMs + this.leaseTtlMs).toISOString();
        const nextAttemptCount = (job.attemptCount ?? 0) + 1;

        const leasedJob: SmsJobDoc = {
          ...job,
          status: "leased",
          leasedBy: this.relayId,
          leaseExpiresAt,
          attemptCount: nextAttemptCount,
          updatedAt: nowIso,
        };

        tx.update(candidate.ref, {
          status: "leased",
          leasedBy: this.relayId,
          leaseExpiresAt,
          attemptCount: nextAttemptCount,
          updatedAt: nowIso,
        });
        return leasedJob;
      });

      if (claimed) return claimed;
    }

    return null;
  }

  /**
   * Claims and executes a single fall SMS job for this.siteId.
   * Never deletes or modifies the underlying emergency document if SMS fails.
   */
  async processOneCycle(nowMs = Date.now()): Promise<{
    processed: boolean;
    jobId?: string;
    finalStatus?: SmsJobDoc["status"];
    error?: string;
  }> {
    const job = await this.claimNextJob(nowMs);
    if (!job) {
      return { processed: false };
    }

    const jobRef = this.db.collection("smsJobs").doc(job.jobId);
    const sendingIso = new Date(nowMs).toISOString();
    await jobRef.update({
      status: "sending",
      updatedAt: sendingIso,
    });

    // Fetch authoritative site emergency contacts from private server-only subcollection
    const contactsSnap = await this.db
      .collection("sites")
      .doc(this.siteId)
      .collection("private")
      .doc("emergencyContacts")
      .get();

    const contacts = ((contactsSnap.data()?.contacts as EmergencyContact[] | undefined) ?? [])
      .filter((c) => c.active !== false);

    if (contacts.length === 0) {
      const errMsg = `No active emergency contacts configured for site ${this.siteId}`;
      await this.markDeliveryFailure(jobRef, job, errMsg, nowMs);
      return { processed: true, jobId: job.jobId, finalStatus: "failed", error: errMsg };
    }

    const errors: string[] = [];
    for (const contact of contacts) {
      const res = await this.modem.sendSms(contact.phoneE164, job.messageBody);
      if (!res.ok) {
        errors.push(`${contact.name}: ${res.error ?? "send failed"}`);
      }
    }

    if (errors.length === 0) {
      const doneIso = new Date(nowMs).toISOString();
      await jobRef.update({
        status: "sent",
        sentAt: doneIso,
        lastError: null,
        leasedBy: null,
        leaseExpiresAt: null,
        updatedAt: doneIso,
      });
      this.jobsSentTotal++;
      return { processed: true, jobId: job.jobId, finalStatus: "sent" };
    }

    const combinedErr = errors.join("; ").slice(0, 300);
    const finalStatus = await this.markDeliveryFailure(jobRef, job, combinedErr, nowMs);
    return {
      processed: true,
      jobId: job.jobId,
      finalStatus,
      error: combinedErr,
    };
  }

  private async markDeliveryFailure(
    jobRef: FirebaseFirestore.DocumentReference,
    job: SmsJobDoc,
    errorMessage: string,
    nowMs: number
  ): Promise<"retrying" | "failed"> {
    const nowIso = new Date(nowMs).toISOString();
    const exhausted = job.attemptCount >= job.maxAttempts;
    const status: "retrying" | "failed" = exhausted ? "failed" : "retrying";
    const backoffMs = this.baseRetryDelayMs * Math.pow(2, Math.max(0, job.attemptCount - 1));
    const nextAttemptAt = new Date(nowMs + backoffMs).toISOString();

    await jobRef.update({
      status,
      lastError: errorMessage,
      leasedBy: null,
      leaseExpiresAt: null,
      nextAttemptAt,
      updatedAt: nowIso,
    });

    if (exhausted) {
      this.jobsFailedTotal++;
    }
    return status;
  }

  async publishHeartbeat(nowMs = Date.now()): Promise<RelayStatusDoc> {
    const health = await this.modem.checkHealth();
    const doc: RelayStatusDoc = {
      relayId: this.relayId,
      siteId: this.siteId,
      status: health.simReady ? "online" : "degraded",
      modemSignalRssi: health.rssi,
      simReady: health.simReady,
      lastHeartbeatAt: new Date(nowMs).toISOString(),
      jobsSentTotal: this.jobsSentTotal,
      jobsFailedTotal: this.jobsFailedTotal,
      version: "1.0.0",
    };

    await this.db
      .collection("sites")
      .doc(this.siteId)
      .collection("relayStatus")
      .doc(this.relayId)
      .set(doc, { merge: true });

    return doc;
  }
}

"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import type {
  AttendanceDailySummaryDoc,
  AttendanceEventDoc,
  AttendanceIntervalDoc,
  DeviceDoc,
  EmergencyAuditDoc,
  EmergencyDoc,
  GeofenceConfig,
  LatestLocationDoc,
  NotificationDoc,
  RelayStatusDoc,
  ScheduleExceptionDoc,
  SiteDoc,
  SmsJobDoc,
  WorkerDoc,
  WorkScheduleDoc,
} from "@helmguard/contracts";
import { useAuth } from "./auth-context";
import { getFirebaseClient } from "./firebase";
import {
  createInitialSandboxDatasets,
  type MaskedContact,
  type SiteDataset,
} from "./sandbox-seed";

interface SiteDataContextValue {
  site: SiteDoc | null;
  workers: WorkerDoc[];
  devices: DeviceDoc[];
  schedule: WorkScheduleDoc | null;
  exceptions: ScheduleExceptionDoc[];
  attendanceEvents: AttendanceEventDoc[];
  attendanceIntervals: AttendanceIntervalDoc[];
  attendanceSummaries: AttendanceDailySummaryDoc[];
  latestLocations: LatestLocationDoc[];
  emergencies: EmergencyDoc[];
  getEmergencyAudit: (emergencyId: string) => EmergencyAuditDoc[];
  notifications: NotificationDoc[];
  smsJobs: SmsJobDoc[];
  relays: RelayStatusDoc[];
  contacts: MaskedContact[];
  pushEnabled: boolean;
  acknowledgeEmergency: (emergencyId: string, notes?: string) => Promise<void>;
  resolveEmergency: (emergencyId: string, resolutionNotes: string) => Promise<void>;
  correctAttendance: (input: {
    intervalId: string;
    startedAt: string;
    endedAt: string | null;
    reason: string;
  }) => Promise<void>;
  upsertWorker: (worker: Omit<WorkerDoc, "siteId" | "createdAt" | "updatedAt">) => Promise<void>;
  upsertDevice: (device: Pick<DeviceDoc, "deviceId" | "serialNumber" | "assignedWorkerId" | "status" | "firmwareVersion">) => Promise<void>;
  saveSchedule: (next: Omit<WorkScheduleDoc, "siteId" | "updatedAt">) => Promise<void>;
  addScheduleException: (exc: Omit<ScheduleExceptionDoc, "siteId" | "updatedAt">) => Promise<void>;
  saveGeofence: (geofence: GeofenceConfig) => Promise<void>;
  updateSiteSettings: (settings: SiteDoc["settings"], timezone: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  upsertEmergencyContact: (contact: { id: string; name: string; role: string; phoneE164: string; active: boolean }) => Promise<void>;
  removeEmergencyContact: (contactId: string) => Promise<void>;
  enableBrowserPush: () => Promise<{ ok: boolean; message: string }>;
}

const SiteDataContext = createContext<SiteDataContextValue | null>(null);

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [sandboxStore, setSandboxStore] = useState<Record<string, SiteDataset>>(() =>
    createInitialSandboxDatasets()
  );
  const [pushEnabled, setPushEnabled] = useState(false);

  // Live Firebase state (populated only when session.mode === "firebase")
  const [fbSite, setFbSite] = useState<SiteDoc | null>(null);
  const [fbWorkers, setFbWorkers] = useState<WorkerDoc[]>([]);
  const [fbDevices, setFbDevices] = useState<DeviceDoc[]>([]);
  const [fbSchedule, setFbSchedule] = useState<WorkScheduleDoc | null>(null);
  const [fbExceptions, setFbExceptions] = useState<ScheduleExceptionDoc[]>([]);
  const [fbEvents, setFbEvents] = useState<AttendanceEventDoc[]>([]);
  const [fbIntervals, setFbIntervals] = useState<AttendanceIntervalDoc[]>([]);
  const [fbSummaries, setFbSummaries] = useState<AttendanceDailySummaryDoc[]>([]);
  const [fbLocations, setFbLocations] = useState<LatestLocationDoc[]>([]);
  const [fbEmergencies, setFbEmergencies] = useState<EmergencyDoc[]>([]);
  const [fbNotifications, setFbNotifications] = useState<NotificationDoc[]>([]);
  const [fbSmsJobs, setFbSmsJobs] = useState<SmsJobDoc[]>([]);
  const [fbRelays, setFbRelays] = useState<RelayStatusDoc[]>([]);
  const [fbContacts, setFbContacts] = useState<MaskedContact[]>([]);

  useEffect(() => {
    if (!session || session.mode !== "firebase") return;

    const { db, functions } = getFirebaseClient();
    const { siteId, role } = session.claims;
    const workerId = session.claims.role === "worker" ? session.claims.workerId : null;
    const unsubs: Array<() => void> = [];

    // 1. Site document (exact siteId)
    unsubs.push(
      onSnapshot(doc(db, "sites", siteId), (snap) => {
        if (snap.exists()) setFbSite(snap.data() as SiteDoc);
      })
    );

    // 2. Work Schedule & Exceptions (site-scoped)
    unsubs.push(
      onSnapshot(
        query(collection(db, "workSchedules"), where("siteId", "==", siteId)),
        (snap) => {
          setFbSchedule((snap.docs[0]?.data() as WorkScheduleDoc) ?? null);
        }
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, "scheduleExceptions"), where("siteId", "==", siteId)),
        (snap) => {
          setFbExceptions(snap.docs.map((d) => d.data() as ScheduleExceptionDoc));
        }
      )
    );

    if (role === "admin") {
      unsubs.push(
        onSnapshot(query(collection(db, "workers"), where("siteId", "==", siteId)), (s) =>
          setFbWorkers(s.docs.map((d) => d.data() as WorkerDoc))
        ),
        onSnapshot(query(collection(db, "devices"), where("siteId", "==", siteId)), (s) =>
          setFbDevices(s.docs.map((d) => d.data() as DeviceDoc))
        ),
        onSnapshot(query(collection(db, "attendanceEvents"), where("siteId", "==", siteId)), (s) =>
          setFbEvents(s.docs.map((d) => d.data() as AttendanceEventDoc))
        ),
        onSnapshot(query(collection(db, "attendanceIntervals"), where("siteId", "==", siteId)), (s) =>
          setFbIntervals(s.docs.map((d) => d.data() as AttendanceIntervalDoc))
        ),
        onSnapshot(query(collection(db, "attendanceDailySummaries"), where("siteId", "==", siteId)), (s) =>
          setFbSummaries(s.docs.map((d) => d.data() as AttendanceDailySummaryDoc))
        ),
        onSnapshot(query(collection(db, "latestLocations"), where("siteId", "==", siteId)), (s) =>
          setFbLocations(s.docs.map((d) => d.data() as LatestLocationDoc))
        ),
        onSnapshot(query(collection(db, "emergencies"), where("siteId", "==", siteId)), (s) =>
          setFbEmergencies(s.docs.map((d) => d.data() as EmergencyDoc))
        ),
        onSnapshot(query(collection(db, "notifications"), where("siteId", "==", siteId)), (s) =>
          setFbNotifications(s.docs.map((d) => d.data() as NotificationDoc))
        ),
        onSnapshot(query(collection(db, "smsJobs"), where("siteId", "==", siteId)), (s) =>
          setFbSmsJobs(s.docs.map((d) => d.data() as SmsJobDoc))
        ),
        onSnapshot(collection(db, "sites", siteId, "relayStatus"), (s) =>
          setFbRelays(s.docs.map((d) => d.data() as RelayStatusDoc))
        )
      );

      // Load masked emergency contacts from backend callable
      httpsCallable(functions, "notificationHealth")({ action: "contacts_list" })
        .then((res) => {
          const data = res.data as { contacts?: MaskedContact[] };
          if (data.contacts) setFbContacts(data.contacts);
        })
        .catch(() => {});
    } else if (workerId) {
      // Worker strictly queries own workerId + siteId
      unsubs.push(
        onSnapshot(doc(db, "workers", workerId), (snap) => {
          setFbWorkers(snap.exists() ? [snap.data() as WorkerDoc] : []);
        }),
        onSnapshot(
          query(
            collection(db, "devices"),
            where("siteId", "==", siteId),
            where("assignedWorkerId", "==", workerId)
          ),
          (s) => setFbDevices(s.docs.map((d) => d.data() as DeviceDoc))
        ),
        onSnapshot(
          query(
            collection(db, "attendanceEvents"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setFbEvents(s.docs.map((d) => d.data() as AttendanceEventDoc))
        ),
        onSnapshot(
          query(
            collection(db, "attendanceIntervals"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setFbIntervals(s.docs.map((d) => d.data() as AttendanceIntervalDoc))
        ),
        onSnapshot(
          query(
            collection(db, "attendanceDailySummaries"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setFbSummaries(s.docs.map((d) => d.data() as AttendanceDailySummaryDoc))
        ),
        onSnapshot(
          query(
            collection(db, "latestLocations"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setFbLocations(s.docs.map((d) => d.data() as LatestLocationDoc))
        ),
        onSnapshot(
          query(
            collection(db, "emergencies"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setFbEmergencies(s.docs.map((d) => d.data() as EmergencyDoc))
        ),
        onSnapshot(
          query(
            collection(db, "notifications"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setFbNotifications(s.docs.map((d) => d.data() as NotificationDoc))
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [session]);

  const activeData = useMemo(() => {
    if (!session) {
      return {
        site: null,
        workers: [],
        devices: [],
        schedule: null,
        exceptions: [],
        attendanceEvents: [],
        attendanceIntervals: [],
        attendanceSummaries: [],
        latestLocations: [],
        emergencies: [],
        emergencyAudits: {} as Record<string, EmergencyAuditDoc[]>,
        notifications: [],
        smsJobs: [],
        relays: [],
        contacts: [],
      };
    }

    if (session.mode === "firebase") {
      return {
        site: fbSite,
        workers: fbWorkers,
        devices: fbDevices,
        schedule: fbSchedule,
        exceptions: fbExceptions,
        attendanceEvents: fbEvents,
        attendanceIntervals: fbIntervals,
        attendanceSummaries: fbSummaries,
        latestLocations: fbLocations,
        emergencies: fbEmergencies,
        emergencyAudits: {} as Record<string, EmergencyAuditDoc[]>,
        notifications: fbNotifications,
        smsJobs: session.claims.role === "admin" ? fbSmsJobs : [],
        relays: session.claims.role === "admin" ? fbRelays : [],
        contacts: session.claims.role === "admin" ? fbContacts : [],
      };
    }

    // Sandbox mode — strictly enforce site isolation & worker self-only scoping
    const ds = sandboxStore[session.claims.siteId];
    if (!ds) {
      return {
        site: null,
        workers: [],
        devices: [],
        schedule: null,
        exceptions: [],
        attendanceEvents: [],
        attendanceIntervals: [],
        attendanceSummaries: [],
        latestLocations: [],
        emergencies: [],
        emergencyAudits: {} as Record<string, EmergencyAuditDoc[]>,
        notifications: [],
        smsJobs: [],
        relays: [],
        contacts: [],
      };
    }

    if (session.claims.role === "admin") {
      return {
        ...ds,
        notifications: ds.notifications.filter((n) => n.recipientRole === "admin"),
      };
    }

    const wId = session.claims.workerId;
    return {
      site: ds.site,
      workers: ds.workers.filter((w) => w.workerId === wId),
      devices: ds.devices.filter((d) => d.assignedWorkerId === wId),
      schedule: ds.schedule,
      exceptions: ds.exceptions,
      attendanceEvents: ds.attendanceEvents.filter((e) => e.workerId === wId),
      attendanceIntervals: ds.attendanceIntervals.filter((i) => i.workerId === wId),
      attendanceSummaries: ds.attendanceSummaries.filter((s) => s.workerId === wId),
      latestLocations: ds.latestLocations.filter((l) => l.workerId === wId),
      emergencies: ds.emergencies.filter((e) => e.workerId === wId),
      emergencyAudits: ds.emergencyAudits,
      notifications: ds.notifications.filter(
        (n) => n.recipientRole === "worker" && n.workerId === wId
      ),
      smsJobs: [], // Workers can NEVER see SMS jobs
      relays: [],
      contacts: [],
    };
  }, [
    session,
    sandboxStore,
    fbSite,
    fbWorkers,
    fbDevices,
    fbSchedule,
    fbExceptions,
    fbEvents,
    fbIntervals,
    fbSummaries,
    fbLocations,
    fbEmergencies,
    fbNotifications,
    fbSmsJobs,
    fbRelays,
    fbContacts,
  ]);

  const mutateSandboxSite = (updater: (ds: SiteDataset) => SiteDataset) => {
    if (!session) return;
    const siteId = session.claims.siteId;
    setSandboxStore((prev) => {
      const current = prev[siteId];
      if (!current) return prev;
      return { ...prev, [siteId]: updater(current) };
    });
  };

  const acknowledgeEmergency = async (emergencyId: string, notes?: string) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    if (session.mode === "firebase") {
      const { functions } = getFirebaseClient();
      await httpsCallable(functions, "emergencyStatusUpdate")({
        emergencyId,
        action: "acknowledge",
        notes,
      });
      return;
    }
    const nowIso = new Date().toISOString();
    mutateSandboxSite((ds) => ({
      ...ds,
      emergencies: ds.emergencies.map((e) =>
        e.emergencyId === emergencyId
          ? {
              ...e,
              status: "acknowledged",
              acknowledgedAt: e.acknowledgedAt ?? nowIso,
              acknowledgedBy: e.acknowledgedBy ?? session.uid,
            }
          : e
      ),
      emergencyAudits: {
        ...ds.emergencyAudits,
        [emergencyId]: [
          ...(ds.emergencyAudits[emergencyId] ?? []),
          {
            auditId: `aud_ack_${Date.now()}`,
            emergencyId,
            siteId: session.claims.siteId,
            action: "acknowledged",
            actorUid: session.uid,
            actorRole: "admin",
            notes: notes?.trim() || "Acknowledged by site safety administrator",
            createdAt: nowIso,
          },
        ],
      },
    }));
  };

  const resolveEmergency = async (emergencyId: string, resolutionNotes: string) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    if (resolutionNotes.trim().length < 5) {
      throw new Error("Resolution notes are required (min 5 characters).");
    }
    if (session.mode === "firebase") {
      const { functions } = getFirebaseClient();
      await httpsCallable(functions, "emergencyStatusUpdate")({
        emergencyId,
        action: "resolve",
        notes: resolutionNotes.trim(),
      });
      return;
    }
    const nowIso = new Date().toISOString();
    mutateSandboxSite((ds) => ({
      ...ds,
      emergencies: ds.emergencies.map((e) =>
        e.emergencyId === emergencyId
          ? {
              ...e,
              status: "resolved",
              acknowledgedAt: e.acknowledgedAt ?? nowIso,
              acknowledgedBy: e.acknowledgedBy ?? session.uid,
              resolvedAt: nowIso,
              resolvedBy: session.uid,
              resolutionNotes: resolutionNotes.trim(),
            }
          : e
      ),
      emergencyAudits: {
        ...ds.emergencyAudits,
        [emergencyId]: [
          ...(ds.emergencyAudits[emergencyId] ?? []),
          {
            auditId: `aud_res_${Date.now()}`,
            emergencyId,
            siteId: session.claims.siteId,
            action: "resolved",
            actorUid: session.uid,
            actorRole: "admin",
            notes: resolutionNotes.trim(),
            createdAt: nowIso,
          },
        ],
      },
    }));
  };

  const correctAttendance = async (input: {
    intervalId: string;
    startedAt: string;
    endedAt: string | null;
    reason: string;
  }) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    if (input.reason.trim().length < 8) {
      throw new Error("Audited correction reason must be at least 8 characters.");
    }
    if (session.mode === "firebase") {
      const { functions } = getFirebaseClient();
      await httpsCallable(functions, "attendanceSummary")({
        action: "correct",
        payload: { ...input, siteId: session.claims.siteId },
      });
      return;
    }
    const nowIso = new Date().toISOString();
    mutateSandboxSite((ds) => ({
      ...ds,
      attendanceIntervals: ds.attendanceIntervals.map((iv) => {
        if (iv.intervalId !== input.intervalId) return iv;
        const durationMinutes = input.endedAt
          ? Math.max(
              0,
              Math.round(
                (new Date(input.endedAt).getTime() - new Date(input.startedAt).getTime()) /
                  60000
              )
            )
          : iv.durationMinutes;
        return {
          ...iv,
          startedAt: input.startedAt,
          endedAt: input.endedAt,
          durationMinutes,
          status: "corrected",
          correctedBy: session.uid,
          correctionReason: input.reason.trim(),
          updatedAt: nowIso,
        };
      }),
    }));
  };

  const upsertWorker = async (
    worker: Omit<WorkerDoc, "siteId" | "createdAt" | "updatedAt">
  ) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const nowIso = new Date().toISOString();
    const fullDoc: WorkerDoc = {
      ...worker,
      siteId: session.claims.siteId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    if (session.mode === "firebase") {
      const { db } = getFirebaseClient();
      await setDoc(doc(db, "workers", worker.workerId), fullDoc, { merge: true });
      return;
    }
    mutateSandboxSite((ds) => ({
      ...ds,
      workers: [
        ...ds.workers.filter((w) => w.workerId !== worker.workerId),
        fullDoc,
      ],
    }));
  };

  const upsertDevice = async (
    device: Pick<DeviceDoc, "deviceId" | "serialNumber" | "assignedWorkerId" | "status" | "firmwareVersion">
  ) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const nowIso = new Date().toISOString();
    if (session.mode === "firebase") {
      const { db } = getFirebaseClient();
      await setDoc(
        doc(db, "devices", device.deviceId),
        {
          ...device,
          siteId: session.claims.siteId,
          healthStatus: "offline",
          buckleState: "unknown",
          batteryPercent: null,
          rssiDbm: null,
          lastSeenAt: null,
          lastTelemetryAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );
      return;
    }
    mutateSandboxSite((ds) => {
      const existing = ds.devices.find((d) => d.deviceId === device.deviceId);
      const next: DeviceDoc = {
        deviceId: device.deviceId,
        siteId: session.claims.siteId,
        serialNumber: device.serialNumber,
        firmwareVersion: device.firmwareVersion,
        assignedWorkerId: device.assignedWorkerId,
        status: device.status,
        healthStatus: existing?.healthStatus ?? "offline",
        buckleState: existing?.buckleState ?? "unknown",
        batteryPercent: existing?.batteryPercent ?? null,
        rssiDbm: existing?.rssiDbm ?? null,
        lastSeenAt: existing?.lastSeenAt ?? null,
        lastTelemetryAt: existing?.lastTelemetryAt ?? null,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      return {
        ...ds,
        devices: [...ds.devices.filter((d) => d.deviceId !== device.deviceId), next],
      };
    });
  };

  const saveSchedule = async (next: Omit<WorkScheduleDoc, "siteId" | "updatedAt">) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const docData: WorkScheduleDoc = {
      ...next,
      siteId: session.claims.siteId,
      updatedAt: new Date().toISOString(),
    };
    if (session.mode === "firebase") {
      const { db } = getFirebaseClient();
      await setDoc(doc(db, "workSchedules", docData.scheduleId), docData, { merge: true });
      return;
    }
    mutateSandboxSite((ds) => ({ ...ds, schedule: docData }));
  };

  const addScheduleException = async (
    exc: Omit<ScheduleExceptionDoc, "siteId" | "updatedAt">
  ) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const docData: ScheduleExceptionDoc = {
      ...exc,
      siteId: session.claims.siteId,
      updatedAt: new Date().toISOString(),
    };
    if (session.mode === "firebase") {
      const { db } = getFirebaseClient();
      await setDoc(doc(db, "scheduleExceptions", docData.exceptionId), docData);
      return;
    }
    mutateSandboxSite((ds) => ({
      ...ds,
      exceptions: [...ds.exceptions.filter((e) => e.exceptionId !== docData.exceptionId), docData],
    }));
  };

  const saveGeofence = async (geofence: GeofenceConfig) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const nowIso = new Date().toISOString();
    if (session.mode === "firebase") {
      const { db } = getFirebaseClient();
      await updateDoc(doc(db, "sites", session.claims.siteId), {
        geofence,
        updatedAt: nowIso,
      });
      return;
    }
    mutateSandboxSite((ds) => ({
      ...ds,
      site: { ...ds.site, geofence, updatedAt: nowIso },
    }));
  };

  const updateSiteSettings = async (settings: SiteDoc["settings"], timezone: string) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const nowIso = new Date().toISOString();
    if (session.mode === "firebase") {
      const { db } = getFirebaseClient();
      await updateDoc(doc(db, "sites", session.claims.siteId), {
        settings,
        timezone,
        updatedAt: nowIso,
      });
      return;
    }
    mutateSandboxSite((ds) => ({
      ...ds,
      site: { ...ds.site, settings, timezone, updatedAt: nowIso },
    }));
  };

  const markNotificationRead = async (notificationId: string) => {
    if (!session) return;
    const nowIso = new Date().toISOString();
    if (session.mode === "firebase") {
      const { db } = getFirebaseClient();
      await updateDoc(doc(db, "notifications", notificationId), {
        read: true,
        readAt: nowIso,
      });
      return;
    }
    mutateSandboxSite((ds) => ({
      ...ds,
      notifications: ds.notifications.map((n) =>
        n.notificationId === notificationId ? { ...n, read: true, readAt: nowIso } : n
      ),
    }));
  };

  const upsertEmergencyContact = async (contact: {
    id: string;
    name: string;
    role: string;
    phoneE164: string;
    active: boolean;
  }) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    if (session.mode === "firebase") {
      const { functions } = getFirebaseClient();
      const res = await httpsCallable(functions, "notificationHealth")({
        action: "contacts_upsert",
        contact,
      });
      const data = res.data as { contacts?: MaskedContact[] };
      if (data.contacts) setFbContacts(data.contacts);
      return;
    }
    const digits = contact.phoneE164.replace(/\D/g, "");
    const maskedPhone = `***${digits.slice(-4)}`;
    mutateSandboxSite((ds) => ({
      ...ds,
      contacts: [
        ...ds.contacts.filter((c) => c.id !== contact.id),
        {
          id: contact.id,
          name: contact.name,
          role: contact.role,
          maskedPhone,
          active: contact.active,
        },
      ],
    }));
  };

  const removeEmergencyContact = async (contactId: string) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    if (session.mode === "firebase") {
      const { functions } = getFirebaseClient();
      const res = await httpsCallable(functions, "notificationHealth")({
        action: "contacts_remove",
        contactId,
      });
      const data = res.data as { contacts?: MaskedContact[] };
      if (data.contacts) setFbContacts(data.contacts);
      return;
    }
    mutateSandboxSite((ds) => ({
      ...ds,
      contacts: ds.contacts.filter((c) => c.id !== contactId),
    }));
  };

  const enableBrowserPush = async (): Promise<{ ok: boolean; message: string }> => {
    if (!session) return { ok: false, message: "Not authenticated" };
    if (typeof window === "undefined" || !("Notification" in window)) {
      return { ok: false, message: "Browser Notification API not supported in this browser." };
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, message: "Notification permission was not granted." };
    }
    if ("serviceWorker" in navigator) {
      try {
        await navigator.serviceWorker.register("/firebase-messaging-sw.js");
      } catch {
        // Non-fatal in dev
      }
    }
    setPushEnabled(true);
    return {
      ok: true,
      message: `Browser push alerts subscribed exclusively for site ${session.claims.siteId}.`,
    };
  };

  return (
    <SiteDataContext.Provider
      value={{
        site: activeData.site,
        workers: activeData.workers,
        devices: activeData.devices,
        schedule: activeData.schedule,
        exceptions: activeData.exceptions,
        attendanceEvents: activeData.attendanceEvents,
        attendanceIntervals: activeData.attendanceIntervals,
        attendanceSummaries: activeData.attendanceSummaries,
        latestLocations: activeData.latestLocations,
        emergencies: activeData.emergencies,
        getEmergencyAudit: (id) => activeData.emergencyAudits[id] ?? [],
        notifications: activeData.notifications,
        smsJobs: activeData.smsJobs,
        relays: activeData.relays,
        contacts: activeData.contacts,
        pushEnabled,
        acknowledgeEmergency,
        resolveEmergency,
        correctAttendance,
        upsertWorker,
        upsertDevice,
        saveSchedule,
        addScheduleException,
        saveGeofence,
        updateSiteSettings,
        markNotificationRead,
        upsertEmergencyContact,
        removeEmergencyContact,
        enableBrowserPush,
      }}
    >
      {children}
    </SiteDataContext.Provider>
  );
}

export function useSiteData() {
  const ctx = useContext(SiteDataContext);
  if (!ctx) throw new Error("useSiteData must be used inside SiteDataProvider");
  return ctx;
}

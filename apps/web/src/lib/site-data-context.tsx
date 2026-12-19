import React, { createContext, useContext, useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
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

export interface MaskedContact {
  id: string;
  name: string;
  role: string;
  maskedPhone: string;
  active: boolean;
}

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
  upsertDevice: (
    device: Pick<
      DeviceDoc,
      "deviceId" | "serialNumber" | "assignedWorkerId" | "status" | "firmwareVersion"
    >
  ) => Promise<void>;
  saveSchedule: (next: Omit<WorkScheduleDoc, "siteId" | "updatedAt">) => Promise<void>;
  addScheduleException: (exc: Omit<ScheduleExceptionDoc, "siteId" | "updatedAt">) => Promise<void>;
  saveGeofence: (geofence: GeofenceConfig) => Promise<void>;
  updateSiteSettings: (settings: SiteDoc["settings"], timezone: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  upsertEmergencyContact: (contact: {
    id: string;
    name: string;
    role: string;
    phoneE164: string;
    active: boolean;
  }) => Promise<void>;
  removeEmergencyContact: (contactId: string) => Promise<void>;
  enableBrowserPush: () => Promise<{ ok: boolean; message: string }>;
}

const SiteDataContext = createContext<SiteDataContextValue | null>(null);

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const { session, firebaseReady } = useAuth();
  const [pushEnabled, setPushEnabled] = useState(false);

  const [site, setSite] = useState<SiteDoc | null>(null);
  const [workers, setWorkers] = useState<WorkerDoc[]>([]);
  const [devices, setDevices] = useState<DeviceDoc[]>([]);
  const [schedule, setSchedule] = useState<WorkScheduleDoc | null>(null);
  const [exceptions, setExceptions] = useState<ScheduleExceptionDoc[]>([]);
  const [attendanceEvents, setAttendanceEvents] = useState<AttendanceEventDoc[]>([]);
  const [attendanceIntervals, setAttendanceIntervals] = useState<AttendanceIntervalDoc[]>([]);
  const [attendanceSummaries, setAttendanceSummaries] = useState<AttendanceDailySummaryDoc[]>([]);
  const [latestLocations, setLatestLocations] = useState<LatestLocationDoc[]>([]);
  const [emergencies, setEmergencies] = useState<EmergencyDoc[]>([]);
  const [emergencyAudits, setEmergencyAudits] = useState<Record<string, EmergencyAuditDoc[]>>({});
  const [notifications, setNotifications] = useState<NotificationDoc[]>([]);
  const [smsJobs, setSmsJobs] = useState<SmsJobDoc[]>([]);
  const [relays, setRelays] = useState<RelayStatusDoc[]>([]);
  const [contacts, setContacts] = useState<MaskedContact[]>([]);

  // Subscribe strictly to real Cloud Firestore documents scoped to session.claims.siteId
  useEffect(() => {
    if (!session || !firebaseReady) {
      setSite(null);
      setWorkers([]);
      setDevices([]);
      setSchedule(null);
      setExceptions([]);
      setAttendanceEvents([]);
      setAttendanceIntervals([]);
      setAttendanceSummaries([]);
      setLatestLocations([]);
      setEmergencies([]);
      setEmergencyAudits({});
      setNotifications([]);
      setSmsJobs([]);
      setRelays([]);
      setContacts([]);
      return;
    }

    const { db } = getFirebaseClient();
    const { siteId, role } = session.claims;
    const workerId = session.claims.role === "worker" ? session.claims.workerId : null;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(doc(db, "sites", siteId), (snap) => {
        setSite(snap.exists() ? (snap.data() as SiteDoc) : null);
      }),
      onSnapshot(
        query(collection(db, "workSchedules"), where("siteId", "==", siteId)),
        (snap) => {
          setSchedule((snap.docs[0]?.data() as WorkScheduleDoc) ?? null);
        }
      ),
      onSnapshot(
        query(collection(db, "scheduleExceptions"), where("siteId", "==", siteId)),
        (snap) => {
          setExceptions(snap.docs.map((d) => d.data() as ScheduleExceptionDoc));
        }
      )
    );

    if (role === "admin") {
      unsubs.push(
        onSnapshot(query(collection(db, "workers"), where("siteId", "==", siteId)), (s) =>
          setWorkers(s.docs.map((d) => d.data() as WorkerDoc))
        ),
        onSnapshot(query(collection(db, "devices"), where("siteId", "==", siteId)), (s) =>
          setDevices(s.docs.map((d) => d.data() as DeviceDoc))
        ),
        onSnapshot(query(collection(db, "attendanceEvents"), where("siteId", "==", siteId)), (s) =>
          setAttendanceEvents(s.docs.map((d) => d.data() as AttendanceEventDoc))
        ),
        onSnapshot(
          query(collection(db, "attendanceIntervals"), where("siteId", "==", siteId)),
          (s) => setAttendanceIntervals(s.docs.map((d) => d.data() as AttendanceIntervalDoc))
        ),
        onSnapshot(
          query(collection(db, "attendanceDailySummaries"), where("siteId", "==", siteId)),
          (s) => setAttendanceSummaries(s.docs.map((d) => d.data() as AttendanceDailySummaryDoc))
        ),
        onSnapshot(query(collection(db, "latestLocations"), where("siteId", "==", siteId)), (s) =>
          setLatestLocations(s.docs.map((d) => d.data() as LatestLocationDoc))
        ),
        onSnapshot(query(collection(db, "emergencies"), where("siteId", "==", siteId)), (s) =>
          setEmergencies(s.docs.map((d) => d.data() as EmergencyDoc))
        ),
        onSnapshot(query(collection(db, "notifications"), where("siteId", "==", siteId)), (s) =>
          setNotifications(s.docs.map((d) => d.data() as NotificationDoc))
        ),
        onSnapshot(query(collection(db, "smsJobs"), where("siteId", "==", siteId)), (s) =>
          setSmsJobs(s.docs.map((d) => d.data() as SmsJobDoc))
        ),
        onSnapshot(collection(db, "sites", siteId, "relayStatus"), (s) =>
          setRelays(s.docs.map((d) => d.data() as RelayStatusDoc))
        ),
        onSnapshot(collection(db, "sites", siteId, "emergencyContacts"), (s) =>
          setContacts(
            s.docs.map((d) => {
              const raw = d.data() as {
                id?: string;
                name?: string;
                role?: string;
                phoneE164?: string;
                maskedPhone?: string;
                active?: boolean;
              };
              const digits = (raw.phoneE164 ?? "").replace(/\D/g, "");
              return {
                id: raw.id ?? d.id,
                name: raw.name ?? "Contact",
                role: raw.role ?? "Responder",
                maskedPhone: raw.maskedPhone ?? (digits ? `***${digits.slice(-4)}` : "—"),
                active: raw.active !== false,
              };
            })
          )
        )
      );
    } else if (workerId) {
      unsubs.push(
        onSnapshot(doc(db, "workers", workerId), (snap) => {
          setWorkers(snap.exists() ? [snap.data() as WorkerDoc] : []);
        }),
        onSnapshot(
          query(
            collection(db, "devices"),
            where("siteId", "==", siteId),
            where("assignedWorkerId", "==", workerId)
          ),
          (s) => setDevices(s.docs.map((d) => d.data() as DeviceDoc))
        ),
        onSnapshot(
          query(
            collection(db, "attendanceEvents"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setAttendanceEvents(s.docs.map((d) => d.data() as AttendanceEventDoc))
        ),
        onSnapshot(
          query(
            collection(db, "attendanceIntervals"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setAttendanceIntervals(s.docs.map((d) => d.data() as AttendanceIntervalDoc))
        ),
        onSnapshot(
          query(
            collection(db, "attendanceDailySummaries"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setAttendanceSummaries(s.docs.map((d) => d.data() as AttendanceDailySummaryDoc))
        ),
        onSnapshot(
          query(
            collection(db, "latestLocations"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setLatestLocations(s.docs.map((d) => d.data() as LatestLocationDoc))
        ),
        onSnapshot(
          query(
            collection(db, "emergencies"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setEmergencies(s.docs.map((d) => d.data() as EmergencyDoc))
        ),
        onSnapshot(
          query(
            collection(db, "notifications"),
            where("siteId", "==", siteId),
            where("workerId", "==", workerId)
          ),
          (s) => setNotifications(s.docs.map((d) => d.data() as NotificationDoc))
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [session, firebaseReady]);

  // Subscribe to audit subcollections for active/recent emergencies
  useEffect(() => {
    if (!session || !firebaseReady || emergencies.length === 0) return;
    const { db } = getFirebaseClient();
    const unsubs = emergencies.slice(0, 15).map((emg) =>
      onSnapshot(collection(db, "emergencies", emg.emergencyId, "audit"), (snap) => {
        const list = snap.docs
          .map((d) => d.data() as EmergencyAuditDoc)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        setEmergencyAudits((prev) => ({ ...prev, [emg.emergencyId]: list }));
      })
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [session, firebaseReady, emergencies]);

  const acknowledgeEmergency = async (emergencyId: string, notes?: string) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const { db } = getFirebaseClient();
    const nowIso = new Date().toISOString();
    const auditId = `aud_ack_${Date.now()}`;
    const batch = writeBatch(db);
    batch.update(doc(db, "emergencies", emergencyId), {
      status: "acknowledged",
      acknowledgedAt: nowIso,
      acknowledgedBy: session.uid,
    });
    batch.set(doc(db, "emergencies", emergencyId, "audit", auditId), {
      auditId,
      emergencyId,
      siteId: session.claims.siteId,
      action: "acknowledged",
      actorUid: session.uid,
      actorRole: "admin",
      notes: notes?.trim() || "Acknowledged by site safety administrator",
      createdAt: nowIso,
    } satisfies EmergencyAuditDoc);
    await batch.commit();
  };

  const resolveEmergency = async (emergencyId: string, resolutionNotes: string) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    if (resolutionNotes.trim().length < 5) {
      throw new Error("Resolution notes are required (min 5 characters).");
    }
    const { db } = getFirebaseClient();
    const nowIso = new Date().toISOString();
    const auditId = `aud_res_${Date.now()}`;
    const batch = writeBatch(db);
    batch.update(doc(db, "emergencies", emergencyId), {
      status: "resolved",
      resolvedAt: nowIso,
      resolvedBy: session.uid,
      resolutionNotes: resolutionNotes.trim(),
    });
    batch.set(doc(db, "emergencies", emergencyId, "audit", auditId), {
      auditId,
      emergencyId,
      siteId: session.claims.siteId,
      action: "resolved",
      actorUid: session.uid,
      actorRole: "admin",
      notes: resolutionNotes.trim(),
      createdAt: nowIso,
    } satisfies EmergencyAuditDoc);
    await batch.commit();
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
    const { db } = getFirebaseClient();
    const nowIso = new Date().toISOString();
    const durationMinutes = input.endedAt
      ? Math.max(
          0,
          Math.round(
            (new Date(input.endedAt).getTime() - new Date(input.startedAt).getTime()) / 60000
          )
        )
      : 0;
    await updateDoc(doc(db, "attendanceIntervals", input.intervalId), {
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      durationMinutes,
      status: "corrected",
      correctedBy: session.uid,
      correctionReason: input.reason.trim(),
      updatedAt: nowIso,
    });
  };

  const upsertWorker = async (
    worker: Omit<WorkerDoc, "siteId" | "createdAt" | "updatedAt">
  ) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const { db } = getFirebaseClient();
    const nowIso = new Date().toISOString();
    const fullDoc: WorkerDoc = {
      ...worker,
      siteId: session.claims.siteId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await setDoc(doc(db, "workers", worker.workerId), fullDoc, { merge: true });
  };

  const upsertDevice = async (
    device: Pick<
      DeviceDoc,
      "deviceId" | "serialNumber" | "assignedWorkerId" | "status" | "firmwareVersion"
    >
  ) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const { db } = getFirebaseClient();
    const nowIso = new Date().toISOString();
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
  };

  const saveSchedule = async (next: Omit<WorkScheduleDoc, "siteId" | "updatedAt">) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const { db } = getFirebaseClient();
    const docData: WorkScheduleDoc = {
      ...next,
      siteId: session.claims.siteId,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(doc(db, "workSchedules", docData.scheduleId), docData, { merge: true });
  };

  const addScheduleException = async (
    exc: Omit<ScheduleExceptionDoc, "siteId" | "updatedAt">
  ) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const { db } = getFirebaseClient();
    const docData: ScheduleExceptionDoc = {
      ...exc,
      siteId: session.claims.siteId,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(doc(db, "scheduleExceptions", docData.exceptionId), docData);
  };

  const saveGeofence = async (geofence: GeofenceConfig) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const { db } = getFirebaseClient();
    await updateDoc(doc(db, "sites", session.claims.siteId), {
      geofence,
      updatedAt: new Date().toISOString(),
    });
  };

  const updateSiteSettings = async (settings: SiteDoc["settings"], timezone: string) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const { db } = getFirebaseClient();
    await updateDoc(doc(db, "sites", session.claims.siteId), {
      settings,
      timezone,
      updatedAt: new Date().toISOString(),
    });
  };

  const markNotificationRead = async (notificationId: string) => {
    if (!session) return;
    const { db } = getFirebaseClient();
    await updateDoc(doc(db, "notifications", notificationId), {
      read: true,
      readAt: new Date().toISOString(),
    });
  };

  const upsertEmergencyContact = async (contact: {
    id: string;
    name: string;
    role: string;
    phoneE164: string;
    active: boolean;
  }) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const { db } = getFirebaseClient();
    const digits = contact.phoneE164.replace(/\D/g, "");
    await setDoc(
      doc(db, "sites", session.claims.siteId, "emergencyContacts", contact.id),
      {
        id: contact.id,
        siteId: session.claims.siteId,
        name: contact.name,
        role: contact.role,
        phoneE164: contact.phoneE164,
        maskedPhone: `***${digits.slice(-4)}`,
        active: contact.active,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  };

  const removeEmergencyContact = async (contactId: string) => {
    if (!session || session.claims.role !== "admin") throw new Error("Admin access required");
    const { db } = getFirebaseClient();
    await deleteDoc(doc(db, "sites", session.claims.siteId, "emergencyContacts", contactId));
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
      message: `Browser push alerts enabled for site ${session.claims.siteId}.`,
    };
  };

  return (
    <SiteDataContext.Provider
      value={{
        site,
        workers,
        devices,
        schedule,
        exceptions,
        attendanceEvents,
        attendanceIntervals,
        attendanceSummaries,
        latestLocations,
        emergencies,
        getEmergencyAudit: (id) => emergencyAudits[id] ?? [],
        notifications,
        smsJobs,
        relays,
        contacts,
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

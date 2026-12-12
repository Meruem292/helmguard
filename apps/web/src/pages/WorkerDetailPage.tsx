import React from "react";
import { Link, useParams } from "react-router-dom";
import { MetricCard, ResponsiveTable, SectionHeader, StatusBadge } from "@helmguard/ui";
import { UsersIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalDateTime, formatLocalTime, formatMinutes } from "@/lib/format";

export function WorkerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { site, workers, devices, attendanceIntervals, emergencies } = useSiteData();
  const tz = site?.timezone ?? "Asia/Manila";
  const worker = workers.find((w) => w.workerId === id);

  if (!worker) {
    return (
      <AppShell allowedRoles={["admin"]} breadcrumb="Worker">
        <section className="hg-card" role="alert">
          <h1 style={{ marginTop: 0, fontSize: "var(--hg-text-lg)" }}>Worker Not Found in Assigned Site</h1>
          <p style={{ color: "var(--hg-text-muted)", fontSize: "var(--hg-text-sm)" }}>
            Cross-site worker access is strictly denied.
          </p>
          <Link to="/workers" className="hg-btn hg-btn-primary">Return to Site Workers</Link>
        </section>
      </AppShell>
    );
  }

  const device = devices.find((d) => d.deviceId === worker.assignedDeviceId);
  const intervals = attendanceIntervals.filter((i) => i.workerId === worker.workerId);
  const workerEmergencies = emergencies.filter((e) => e.workerId === worker.workerId);

  return (
    <AppShell allowedRoles={["admin"]} breadcrumb={`Workers · ${worker.fullName}`}>
      <SectionHeader
        title={worker.fullName}
        subtitle={`${worker.roleTitle} · ${worker.trade} · Code ${worker.employeeCode} · Site ${worker.siteId}`}
        action={
          <Link to="/workers" className="hg-btn hg-btn-secondary">
            <UsersIcon size={18} animate="hover" motion="playful-elastic" />
            <span>Back to Workers</span>
          </Link>
        }
      />

      <div className="hg-grid-metrics">
        <MetricCard label="Status" value={worker.status.toUpperCase()} tone={worker.status === "active" ? "success" : "warning"} />
        <MetricCard
          label="Assigned Helmet"
          value={device?.serialNumber ?? "None"}
          hint={device ? `${device.healthStatus} · ${device.batteryPercent ?? "—"}%` : "Unassigned"}
          tone="accent"
        />
        <MetricCard label="Intervals" value={intervals.length} hint="Site shift logs" />
        <MetricCard label="Safety Incidents" value={workerEmergencies.length} tone={workerEmergencies.length > 0 ? "danger" : "success"} />
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
        <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Attendance History</h2>
        <ResponsiveTable
          caption={`Attendance intervals for ${worker.fullName}`}
          rows={intervals}
          rowKey={(i) => i.intervalId}
          columns={[
            { key: "date", header: "Date", isRowHeader: true, render: (i) => <span className="hg-tabular">{i.workDate}</span> },
            { key: "in", header: "Time In", render: (i) => <span className="hg-tabular">{formatLocalTime(i.startedAt, tz)}</span> },
            { key: "out", header: "Time Out", render: (i) => <span className="hg-tabular">{i.endedAt ? formatLocalTime(i.endedAt, tz) : "Open"}</span> },
            { key: "dur", header: "Duration", render: (i) => <span className="hg-tabular">{formatMinutes(i.durationMinutes)}</span> },
            { key: "status", header: "Status", render: (i) => <StatusBadge tone="info">{i.status}</StatusBadge> },
          ]}
        />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
        <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Safety Incidents</h2>
        <ResponsiveTable
          caption={`Incidents for ${worker.fullName}`}
          rows={workerEmergencies}
          rowKey={(e) => e.emergencyId}
          emptyMessage="No safety incidents recorded for this worker."
          columns={[
            {
              key: "id",
              header: "Incident",
              isRowHeader: true,
              render: (e) => (
                <Link to={`/emergencies/${e.emergencyId}`} style={{ fontWeight: 600, color: "var(--hg-text)" }}>
                  {e.type.replace("_", " ")}
                </Link>
              ),
            },
            { key: "policy", header: "Policy", render: (e) => e.notificationPolicy },
            { key: "status", header: "Status", render: (e) => <StatusBadge dot tone={e.status === "resolved" ? "success" : "danger"}>{e.status}</StatusBadge> },
            { key: "at", header: "Recorded", render: (e) => <span className="hg-tabular">{formatLocalDateTime(e.recordedAt, tz)}</span> },
          ]}
        />
      </section>
    </AppShell>
  );
}

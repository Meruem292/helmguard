import React from "react";
import { MetricCard, SectionHeader, StatusBadge } from "@helmguard/ui";
import { AppShell } from "@/components/AppShell";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalDateTime } from "@/lib/format";

export function WorkerDevicePage() {
  const { site, devices } = useSiteData();
  const device = devices[0];
  const tz = site?.timezone ?? "Asia/Manila";

  return (
    <AppShell allowedRoles={["worker"]} breadcrumb="My Helmet">
      <SectionHeader
        title="My Smart Helmet"
        subtitle="Hardware telemetry, buckle contact state, and MPU6050 safety sensor readiness"
      />

      {!device ? (
        <section className="hg-card">
          <p style={{ margin: 0, color: "var(--hg-text-muted)" }}>
            No smart helmet is currently assigned to your worker profile. Contact your site safety administrator.
          </p>
        </section>
      ) : (
        <>
          <div className="hg-grid-metrics">
            <MetricCard label="Serial Number" value={device.serialNumber} hint={`Firmware v${device.firmwareVersion}`} tone="accent" />
            <MetricCard
              label="Buckle Contact"
              value={device.buckleState.toUpperCase()}
              hint={device.buckleState === "closed" ? "Active time-in interval" : "Unbuckled"}
              tone={device.buckleState === "closed" ? "success" : "warning"}
            />
            <MetricCard
              label="Battery"
              value={`${device.batteryPercent ?? "—"}%`}
              hint={`Signal ${device.rssiDbm ?? "—"} dBm`}
              tone={(device.batteryPercent ?? 100) < 25 ? "danger" : "success"}
            />
            <MetricCard
              label="Telemetry Link"
              value={device.healthStatus.toUpperCase()}
              hint={`Last seen ${formatLocalDateTime(device.lastSeenAt, tz)}`}
              tone={device.healthStatus === "online" ? "success" : "warning"}
            />
          </div>

          <section className="hg-card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>On-Helmet Safety Sensors</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              <StatusBadge dot tone="success">ESP32 + ESP-NOW Active</StatusBadge>
              <StatusBadge dot tone="success">MPU6050 Fall Detector Armed</StatusBadge>
              <StatusBadge dot tone="info">GPS Module Linked</StatusBadge>
              <StatusBadge dot tone="accent">Local Buzzer &amp; LED Armed</StatusBadge>
            </div>
            <p style={{ margin: 0, fontSize: "var(--hg-text-sm)", color: "var(--hg-text-muted)" }}>
              Buckling your helmet automatically records your shift time-in. Unbuckling during scheduled breaks or outside shift hours records time-out without triggering an alert.
            </p>
          </section>
        </>
      )}
    </AppShell>
  );
}

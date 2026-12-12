import React from "react";
import { ResponsiveTable, SectionHeader, StatusBadge } from "@helmguard/ui";
import { AppShell } from "@/components/AppShell";
import { SiteMap } from "@/components/SiteMap";
import { useAuth } from "@/lib/auth-context";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalDateTime } from "@/lib/format";

export function MapPage() {
  const { session } = useAuth();
  const { site, latestLocations, emergencies } = useSiteData();
  const isAdmin = session?.claims.role === "admin";
  const tz = site?.timezone ?? "Asia/Manila";

  return (
    <AppShell breadcrumb="Live Map">
      <SectionHeader
        title={isAdmin ? "Live Site GPS & Geofence Map" : "My Site Location"}
        subtitle={
          site
            ? `${site.name} · Boundary: ${site.geofence.name} (${site.geofence.type})`
            : "Site geofence telemetry"
        }
      />

      {site && (
        <section className="hg-card-flush">
          <div className="hg-card-header">
            <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>
              {site.geofence.name}
            </h2>
            <StatusBadge dot tone="success">
              {latestLocations.length} tracked helmet(s)
            </StatusBadge>
          </div>
          <SiteMap
            geofence={site.geofence}
            locations={latestLocations}
            emergencies={emergencies}
            height="clamp(22rem, 54dvh, 38rem)"
          />
        </section>
      )}

      <section style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
        <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>
          {isAdmin ? "Latest Helmet Coordinates" : "My Latest Helmet Coordinate"}
        </h2>
        <ResponsiveTable
          caption="Latest helmet telemetry locations"
          rows={latestLocations}
          rowKey={(l) => l.deviceId}
          columns={[
            { key: "worker", header: "Worker", isRowHeader: true, render: (l) => l.workerName ?? l.workerId },
            {
              key: "coords",
              header: "Coordinates",
              render: (l) => (
                <code className="hg-tabular">
                  {l.location.lat.toFixed(5)}, {l.location.lng.toFixed(5)}
                </code>
              ),
            },
            {
              key: "geofence",
              header: "Geofence",
              render: (l) => (
                <StatusBadge dot tone={l.insideGeofence ? "success" : "danger"}>
                  {l.insideGeofence ? "Inside" : `Breach (+${l.distanceOutsideMeters}m)`}
                </StatusBadge>
              ),
            },
            {
              key: "health",
              header: "Telemetry",
              render: (l) => (
                <StatusBadge
                  dot
                  tone={l.healthStatus === "online" ? "success" : l.healthStatus === "stale" ? "warning" : "danger"}
                >
                  {l.healthStatus}
                </StatusBadge>
              ),
            },
            { key: "battery", header: "Battery", render: (l) => <span className="hg-tabular">{l.batteryPercent}%</span> },
            { key: "updated", header: "Recorded", render: (l) => <span className="hg-tabular">{formatLocalDateTime(l.recordedAt, tz)}</span> },
          ]}
        />
      </section>
    </AppShell>
  );
}

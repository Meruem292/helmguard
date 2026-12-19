import React from "react";
import { Link } from "react-router-dom";
import { MetricCard, StatusBadge } from "@helmguard/ui";
import {
  ConeHazardIcon,
  ExternalLinkIcon,
  EyeIcon,
  HardHatIcon,
  LocationPinIcon,
  MegaphoneIcon,
  WifiSignalIcon,
} from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useTactileEntrance } from "@/components/MascotCompanion";
import { SiteMap } from "@/components/SiteMap";
import { useAuth } from "@/lib/auth-context";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalDateTime, formatLocalTime, formatMinutes } from "@/lib/format";

export function DashboardPage() {
  const { session } = useAuth();
  const {
    site,
    workers,
    devices,
    attendanceSummaries,
    latestLocations,
    emergencies,
  } = useSiteData();

  const isAdmin = session?.claims.role === "admin";
  const tz = site?.timezone ?? "Asia/Manila";
  const scopeRef = useTactileEntrance([session?.claims.siteId, session?.claims.role]);

  if (!isAdmin) {
    const myWorker = workers[0];
    const myDevice = devices[0];
    const mySummary = attendanceSummaries[0];
    const myLocation = latestLocations[0];
    const myOpenEmergencies = emergencies.filter((e) => e.status !== "resolved");

    return (
      <AppShell allowedRoles={["worker"]} breadcrumb="My Safety">
        <div
          ref={scopeRef}
          style={{ display: "flex", flexDirection: "column", gap: "clamp(0.95rem, 0.8rem + 0.5vw, 1.35rem)" }}
        >
          <div className="hg-grid-metrics">
            <div data-animate="card">
              <MetricCard
                label="Helmet Buckle"
                value={myDevice ? (myDevice.buckleState === "closed" ? "BUCKLED" : "OPEN") : "—"}
                hint={myDevice ? `Serial ${myDevice.serialNumber}` : "No helmet assigned"}
                tone={myDevice?.buckleState === "closed" ? "success" : "neutral"}
              />
            </div>
            <div data-animate="card">
              <MetricCard
                label="Worked Today"
                value={formatMinutes(mySummary?.workedMinutes ?? 0)}
                hint={
                  mySummary?.firstTimeIn
                    ? `First in ${formatLocalTime(mySummary.firstTimeIn, tz)}`
                    : "No time-in recorded"
                }
              />
            </div>
            <div data-animate="card">
              <MetricCard
                label="Helmet Battery"
                value={
                  myDevice?.batteryPercent !== null && myDevice?.batteryPercent !== undefined
                    ? `${myDevice.batteryPercent}%`
                    : "—"
                }
                hint={myDevice ? `Link ${myDevice.healthStatus}` : "Waiting for telemetry"}
              />
            </div>
            <div data-animate="card">
              <MetricCard
                label="Site Geofence"
                value={
                  myLocation
                    ? myLocation.insideGeofence !== false
                      ? "INSIDE"
                      : "BREACH"
                    : "—"
                }
                hint={site?.geofence.name ?? "No geofence configured"}
                tone={myLocation?.insideGeofence === false ? "danger" : "neutral"}
              />
            </div>
          </div>

          <div className="hg-grid-command">
            <section className="hg-card-flush" data-animate="card">
              <div className="hg-card-header">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <LocationPinIcon size={20} animate="hover" motion="playful-elastic" />
                  <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>
                    My Site Position · {myWorker?.fullName ?? session?.displayName}
                  </h2>
                </div>
                {site?.geofence.name && <StatusBadge tone="neutral">{site.geofence.name}</StatusBadge>}
              </div>
              {site ? (
                <SiteMap
                  geofence={site.geofence}
                  locations={latestLocations}
                  emergencies={myOpenEmergencies}
                  height="clamp(18rem, 44dvh, 27rem)"
                />
              ) : (
                <div style={{ padding: "var(--hg-space-xl)", textAlign: "center", color: "var(--hg-text-muted)", fontSize: "var(--hg-text-sm)" }}>
                  Waiting for site geofence configuration in Firestore.
                </div>
              )}
            </section>

            <section className="hg-card-flush" data-animate="card">
              <div className="hg-card-header">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <ConeHazardIcon size={20} animate="hover" motion="playful-elastic" />
                  <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>
                    My Safety Alerts
                  </h2>
                </div>
                <Link
                  to="/attendance"
                  className="hg-mono"
                  style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--hg-text)", textDecoration: "none" }}
                >
                  ATTENDANCE →
                </Link>
              </div>
              {emergencies.length === 0 ? (
                <div style={{ padding: "var(--hg-space-xl)", textAlign: "center" }}>
                  <div className="hg-mono" style={{ fontSize: "0.72rem", color: "var(--hg-text-muted)", letterSpacing: "0.06em" }}>
                    STATUS // ALL CLEAR
                  </div>
                  <p style={{ margin: "0.35rem 0 0", fontSize: "var(--hg-text-sm)", color: "var(--hg-text-muted)" }}>
                    No safety alerts recorded for your helmet today.
                  </p>
                </div>
              ) : (
                <div>
                  {emergencies.map((emg) => (
                    <Link
                      key={emg.emergencyId}
                      to={`/emergencies/${emg.emergencyId}`}
                      className="hg-list-row"
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
                        <span
                          className="hg-dot"
                          style={{
                            background:
                              emg.status === "resolved"
                                ? "var(--hg-success)"
                                : emg.type === "fall"
                                  ? "var(--hg-danger)"
                                  : "var(--hg-warning)",
                          }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: "var(--hg-text-sm)" }}>
                            {emg.type.replace("_", " ").toUpperCase()}
                          </div>
                          <div className="hg-mono" style={{ fontSize: "0.72rem", color: "var(--hg-text-muted)" }}>
                            {formatLocalDateTime(emg.recordedAt, tz)}
                          </div>
                        </div>
                      </div>
                      <StatusBadge tone={emg.status === "resolved" ? "neutral" : "danger"}>
                        {emg.status}
                      </StatusBadge>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </AppShell>
    );
  }

  // Admin / Host Editorial Operations Dashboard (100% live Firestore metrics)
  const activeEmergencies = emergencies.filter((e) => e.status === "active");
  const buckledCount = devices.filter((d) => d.buckleState === "closed").length;
  const onlineDevices = devices.filter((d) => d.healthStatus === "online").length;
  const staleOrOffline = devices.filter((d) => d.healthStatus !== "online").length;

  return (
    <AppShell allowedRoles={["admin"]} breadcrumb="Operations">
      <div
        ref={scopeRef}
        style={{ display: "flex", flexDirection: "column", gap: "clamp(0.95rem, 0.8rem + 0.5vw, 1.35rem)" }}
      >
        {/* 4-Column Monochromatic Editorial KPI Strip */}
        <div className="hg-grid-metrics">
          <div data-animate="card">
            <MetricCard
              label="Active Emergencies"
              value={activeEmergencies.length}
              hint={
                activeEmergencies.some((e) => e.type === "fall")
                  ? "Fall alert active"
                  : activeEmergencies.length > 0
                    ? "Active web alert"
                    : "No active incidents"
              }
              tone={activeEmergencies.length > 0 ? "danger" : "neutral"}
            />
          </div>
          <div data-animate="card">
            <MetricCard
              label="Workers Buckled In"
              value={buckledCount}
              denominator={workers.length}
              hint="Live helmet attendance"
            />
          </div>
          <div data-animate="card">
            <MetricCard
              label="Helmets Online"
              value={onlineDevices}
              denominator={devices.length}
              hint={
                devices.length === 0
                  ? "No devices registered"
                  : staleOrOffline > 0
                    ? `${staleOrOffline} stale or offline`
                    : "All helmets reporting"
              }
            />
          </div>
          <div data-animate="card">
            <MetricCard
              label="Attendance Logs"
              value={attendanceSummaries.length}
              hint={site ? `${site.timezone} schedule` : "Live Firestore sync"}
            />
          </div>
        </div>

        {/* Asymmetric 2-Column Command Grid */}
        <div className="hg-grid-command">
          {/* Left: Site Geofence & Live Helmets Map */}
          <section className="hg-card-flush" data-animate="card">
            <div className="hg-card-header">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <LocationPinIcon size={20} animate="hover" motion="playful-elastic" />
                <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700, letterSpacing: "-0.015em" }}>
                  Site Geofence &amp; Live Helmets
                </h2>
              </div>
              <Link
                to="/map"
                className="hg-btn hg-btn-secondary"
                style={{ minHeight: "36px", padding: "0.3rem 0.75rem", fontSize: "var(--hg-text-xs)" }}
              >
                <ExternalLinkIcon size={15} animate="hover" motion="playful-elastic" />
                <span>Expand Map</span>
              </Link>
            </div>
            {site ? (
              <SiteMap
                geofence={site.geofence}
                locations={latestLocations}
                emergencies={activeEmergencies}
                height="clamp(20rem, 48dvh, 30rem)"
              />
            ) : (
              <div style={{ padding: "var(--hg-space-xl)", textAlign: "center" }}>
                <div className="hg-mono" style={{ fontSize: "0.72rem", color: "var(--hg-text-muted)", letterSpacing: "0.06em" }}>
                  SITE MAP // NO DATA YET
                </div>
                <p style={{ margin: "0.35rem 0 0", fontSize: "var(--hg-text-sm)", color: "var(--hg-text-muted)" }}>
                  Configure your site document and geofence in Firestore to display live helmet positions.
                </p>
              </div>
            )}
          </section>

          {/* Right: Live Site Incidents & Crew */}
          <section className="hg-card-flush" data-animate="card">
            <div className="hg-card-header">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <HardHatIcon size={20} animate="hover" motion="playful-elastic" />
                <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700, letterSpacing: "-0.015em" }}>
                  Live Site Incidents &amp; Crew
                </h2>
              </div>
              <Link
                to="/emergencies"
                className="hg-btn hg-btn-secondary"
                style={{ minHeight: "36px", padding: "0.3rem 0.75rem", fontSize: "var(--hg-text-xs)" }}
              >
                <EyeIcon size={15} animate="hover" motion="playful-elastic" />
                <span>View All</span>
              </Link>
            </div>

            {emergencies.length === 0 ? (
              <div style={{ padding: "var(--hg-space-xl)", textAlign: "center" }}>
                <div className="hg-mono" style={{ fontSize: "0.72rem", color: "var(--hg-text-muted)", letterSpacing: "0.06em" }}>
                  INCIDENT QUEUE // EMPTY
                </div>
                <p style={{ margin: "0.35rem 0 0", fontSize: "var(--hg-text-sm)", color: "var(--hg-text-muted)" }}>
                  No incidents reported on {site?.name ?? session?.claims.siteId}.
                </p>
              </div>
            ) : (
              <div>
                {emergencies.slice(0, 6).map((emg) => {
                  const dotColor =
                    emg.status === "resolved"
                      ? "var(--hg-success)"
                      : emg.status === "acknowledged"
                        ? "var(--hg-warning)"
                        : "var(--hg-danger)";
                  const pillTone =
                    emg.status === "resolved"
                      ? "neutral"
                      : emg.status === "acknowledged"
                        ? "warning"
                        : "danger";
                  const statusLabel =
                    emg.status.charAt(0).toUpperCase() + emg.status.slice(1);
                  const policyLabel =
                    emg.notificationPolicy === "web_and_sms" ? "WEB + SMS" : "WEB ONLY";

                  return (
                    <Link
                      key={emg.emergencyId}
                      to={`/emergencies/${emg.emergencyId}`}
                      className="hg-list-row"
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
                        <span className="hg-dot" style={{ background: dotColor }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: "var(--hg-text-sm)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {emg.workerName ?? emg.workerId}
                          </div>
                          <div className="hg-mono" style={{ fontSize: "0.68rem", letterSpacing: "0.04em", color: "var(--hg-text-muted)", marginTop: "0.1rem" }}>
                            {emg.type.replace("_", " ").toUpperCase()} · {policyLabel}
                          </div>
                        </div>
                      </div>

                      <StatusBadge tone={pillTone}>{statusLabel}</StatusBadge>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Compact Crew Footer */}
            <div
              style={{
                borderTop: "1px solid var(--hg-border)",
                padding: "0.75rem 1.15rem",
                background: "var(--hg-surface-2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.5rem",
                fontSize: "var(--hg-text-xs)",
                color: "var(--hg-text-muted)",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                <WifiSignalIcon size={17} animate="hover" motion="playful-elastic" />
                <span className="hg-mono">
                  <strong style={{ color: "var(--hg-text)" }}>{workers.length}</strong> crew ·{" "}
                  <strong style={{ color: "var(--hg-text)" }}>{devices.length}</strong> helmets
                </span>
              </span>
              <Link
                to="/workers"
                className="hg-mono"
                style={{ color: "var(--hg-text)", fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
              >
                <MegaphoneIcon size={15} animate="hover" motion="playful-elastic" />
                <span>ROSTER →</span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}

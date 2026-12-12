import React from "react";
import { Link } from "react-router-dom";
import { MetricCard, StatusBadge } from "@helmguard/ui";
import {
  AzzetEmoji,
  ConeHazardIcon,
  ExternalLinkIcon,
  EyeIcon,
  HardHatIcon,
  LocationPinIcon,
  MegaphoneIcon,
  WifiSignalIcon,
} from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { AzzetMascot, useTactileEntrance } from "@/components/MascotCompanion";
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
    relays,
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
        <div ref={scopeRef} style={{ display: "flex", flexDirection: "column", gap: "clamp(0.9rem, 0.75rem + 0.5vw, 1.25rem)" }}>
          <div className="hg-grid-metrics">
            <div data-animate="card">
              <MetricCard
                label="Helmet Buckle"
                value={myDevice?.buckleState === "closed" ? "BUCKLED" : "OPEN"}
                hint={myDevice ? `Serial ${myDevice.serialNumber}` : "Unassigned"}
                tone={myDevice?.buckleState === "closed" ? "success" : "warning"}
              />
            </div>
            <div data-animate="card">
              <MetricCard
                label="Worked Today"
                value={formatMinutes(mySummary?.workedMinutes ?? 0)}
                hint={
                  mySummary?.firstTimeIn
                    ? `First in ${formatLocalTime(mySummary.firstTimeIn, tz)}`
                    : "No time-in yet"
                }
                tone="accent"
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
                hint={`Link ${myDevice?.healthStatus ?? "offline"}`}
                tone={myDevice?.healthStatus === "online" ? "success" : "warning"}
              />
            </div>
            <div data-animate="card">
              <MetricCard
                label="Site Geofence"
                value={myLocation?.insideGeofence !== false ? "INSIDE" : "BREACH"}
                hint={site?.geofence.name ?? "Perimeter"}
                tone={myLocation?.insideGeofence !== false ? "success" : "danger"}
              />
            </div>
          </div>

          <div className="hg-grid-command">
            <section className="hg-card-flush" data-animate="card">
              <div className="hg-card-header">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <LocationPinIcon size={22} animate="hover" motion="playful-elastic" />
                  <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>
                    My Site Position · {myWorker?.fullName ?? session?.displayName}
                  </h2>
                </div>
                <StatusBadge tone="accent">{site?.geofence.name}</StatusBadge>
              </div>
              {site && (
                <SiteMap
                  geofence={site.geofence}
                  locations={latestLocations}
                  emergencies={myOpenEmergencies}
                  height="clamp(18rem, 44dvh, 27rem)"
                />
              )}
            </section>

            <section className="hg-card-flush" data-animate="card">
              <div className="hg-card-header">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <ConeHazardIcon size={22} animate="hover" motion="playful-elastic" />
                  <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>
                    My Safety Alerts
                  </h2>
                </div>
                <Link
                  to="/attendance"
                  style={{ fontSize: "var(--hg-text-xs)", fontWeight: 600, color: "var(--hg-accent)", textDecoration: "none" }}
                >
                  Attendance Log
                </Link>
              </div>
              {emergencies.length === 0 ? (
                <div style={{ padding: "var(--hg-space-lg)", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.55rem", textAlign: "center" }}>
                  <AzzetMascot state="welcome" size={84} caption="All clear — no safety alerts today!" />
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
                          <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
                            {formatLocalDateTime(emg.recordedAt, tz)}
                          </div>
                        </div>
                      </div>
                      <StatusBadge tone={emg.status === "resolved" ? "success" : "danger"}>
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

  // Admin / Host Operations Dashboard with GSAP tactile card choreography & MascotUI icons
  const activeEmergencies = emergencies.filter((e) => e.status === "active");
  const buckledCount = devices.filter((d) => d.buckleState === "closed").length;
  const onlineDevices = devices.filter((d) => d.healthStatus === "online").length;
  const staleOrOffline = devices.filter((d) => d.healthStatus !== "online").length;
  const primaryRelay = relays[0];

  return (
    <AppShell allowedRoles={["admin"]} breadcrumb="Operations">
      <div ref={scopeRef} style={{ display: "flex", flexDirection: "column", gap: "clamp(0.9rem, 0.75rem + 0.5vw, 1.25rem)" }}>
        {/* 4-Column Centered KPI Strip with MascotUI Duotone Icons */}
        <div className="hg-grid-metrics">
          <div data-animate="card" style={{ position: "relative" }}>
            <MetricCard
              label="Active Emergencies"
              value={activeEmergencies.length}
              hint={
                activeEmergencies.some((e) => e.type === "fall")
                  ? "Fall · SMS Sent"
                  : activeEmergencies.length > 0
                    ? "Active web alert"
                    : "All clear on site"
              }
              tone={activeEmergencies.length > 0 ? "danger" : "success"}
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
              hint={staleOrOffline > 0 ? `${staleOrOffline} stale telemetry` : "All devices healthy"}
            />
          </div>
          <div data-animate="card">
            <MetricCard
              label="SIM800L Relay"
              value={primaryRelay?.status === "online" ? "ONLINE" : "OFFLINE"}
              hint={`CSQ ${primaryRelay?.modemSignalRssi ?? "—"} · Fall-only`}
              tone={primaryRelay?.status === "online" ? "success" : "warning"}
            />
          </div>
        </div>

        {/* Asymmetric 2-Column Command Grid */}
        <div className="hg-grid-command">
          {/* Left: Site Geofence & Live Helmets Map */}
          <section className="hg-card-flush" data-animate="card">
            <div className="hg-card-header">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <LocationPinIcon size={22} animate="hover" motion="playful-elastic" />
                <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700, letterSpacing: "-0.015em" }}>
                  Site Geofence &amp; Live Helmets
                </h2>
              </div>
              <Link
                to="/map"
                className="hg-btn hg-btn-secondary"
                style={{ minHeight: "36px", padding: "0.3rem 0.75rem", fontSize: "var(--hg-text-xs)" }}
              >
                <ExternalLinkIcon size={16} animate="hover" motion="playful-elastic" />
                <span>Expand Map</span>
              </Link>
            </div>
            {site && (
              <SiteMap
                geofence={site.geofence}
                locations={latestLocations}
                emergencies={activeEmergencies}
                height="clamp(20rem, 48dvh, 30rem)"
              />
            )}
          </section>

          {/* Right: Live Site Incidents & Crew */}
          <section className="hg-card-flush" data-animate="card">
            <div className="hg-card-header">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <HardHatIcon size={22} animate="hover" motion="playful-elastic" />
                <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700, letterSpacing: "-0.015em" }}>
                  Live Site Incidents &amp; Crew
                </h2>
              </div>
              <Link
                to="/emergencies"
                className="hg-btn hg-btn-secondary"
                style={{ minHeight: "36px", padding: "0.3rem 0.75rem", fontSize: "var(--hg-text-xs)" }}
              >
                <EyeIcon size={16} animate="hover" motion="playful-elastic" />
                <span>View All</span>
              </Link>
            </div>

            {emergencies.length === 0 ? (
              <div style={{ padding: "var(--hg-space-lg)", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
                <AzzetMascot
                  state="empty-box"
                  size={84}
                  caption={`No active incidents on ${site?.name ?? "this site"}`}
                />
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
                          <div style={{ fontSize: "var(--hg-text-2xs)", fontWeight: 600, letterSpacing: "0.03em", color: "var(--hg-text-muted)", marginTop: "0.1rem" }}>
                            {emg.type.replace("_", " ").toUpperCase()} · {policyLabel}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexShrink: 0 }}>
                        {emg.type === "fall" && emg.status === "active" && (
                          <AzzetEmoji name="fire" size={20} trigger="hover" />
                        )}
                        <StatusBadge tone={pillTone}>{statusLabel}</StatusBadge>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Compact Crew & Relay Footer */}
            <div
              style={{
                borderTop: "1px solid var(--hg-border)",
                padding: "0.7rem 1.15rem",
                background: "var(--hg-surface-2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.5rem",
                fontSize: "var(--hg-text-xs)",
                color: "var(--hg-text-muted)",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <WifiSignalIcon size={18} animate="hover" motion="playful-elastic" />
                <span>
                  <strong style={{ color: "var(--hg-text)" }}>{workers.length}</strong> crew ·{" "}
                  <strong style={{ color: "var(--hg-text)" }}>{attendanceSummaries.length}</strong> logs today
                </span>
              </span>
              <Link
                to="/workers"
                style={{ color: "var(--hg-accent)", fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
              >
                <MegaphoneIcon size={16} animate="hover" motion="playful-elastic" />
                <span>Roster</span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}

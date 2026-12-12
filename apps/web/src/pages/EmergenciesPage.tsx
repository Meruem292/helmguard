import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  MetricCard,
  ResponsiveTable,
  SectionHeader,
  StatusBadge,
} from "@helmguard/ui";
import { EyeIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalDateTime } from "@/lib/format";

export function EmergenciesPage() {
  const { session } = useAuth();
  const { site, emergencies } = useSiteData();
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const isAdmin = session?.claims.role === "admin";
  const tz = site?.timezone ?? "Asia/Manila";

  const filtered = emergencies.filter((e) => {
    if (typeFilter !== "all" && e.type !== typeFilter) return false;
    if (statusFilter !== "all" && e.status !== statusFilter) return false;
    return true;
  });

  const activeCount = emergencies.filter((e) => e.status === "active").length;
  const fallCount = emergencies.filter((e) => e.type === "fall").length;
  const webOnlyCount = emergencies.filter((e) => e.notificationPolicy === "web_only").length;

  return (
    <AppShell breadcrumb="Emergencies">
      <SectionHeader
        title={isAdmin ? "Site Emergencies & Alerts" : "My Safety Alerts"}
        subtitle="Server-enforced policy: MPU6050 falls dispatch Web + SIM800L SMS; helmet removal & geofence breaches are Web-only."
      />

      <div className="hg-grid-metrics">
        <MetricCard label="Active Unresolved" value={activeCount} tone={activeCount > 0 ? "danger" : "success"} />
        <MetricCard label="Fall Incidents" value={fallCount} hint="web_and_sms policy" tone={fallCount > 0 ? "danger" : "neutral"} />
        <MetricCard label="Web-Only Alerts" value={webOnlyCount} hint="Removal & geofence" tone="accent" />
        <MetricCard label="Total Recorded" value={emergencies.length} hint={site?.siteId ?? ""} />
      </div>

      <div
        className="hg-card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.75rem",
          alignItems: "center",
          padding: "0.75rem 1rem",
        }}
      >
        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>
          Type
          <select className="hg-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ width: "auto" }}>
            <option value="all">All Types</option>
            <option value="fall">MPU6050 Fall (SMS)</option>
            <option value="helmet_removal">Work-Hour Helmet Removal</option>
            <option value="geofence_breach">Geofence Breach</option>
          </select>
        </label>

        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>
          Status
          <select className="hg-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: "auto" }}>
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
          </select>
        </label>
      </div>

      <ResponsiveTable
        caption="Site emergency incidents"
        rows={filtered}
        rowKey={(e) => e.emergencyId}
        emptyMessage="No incidents match the selected filters."
        columns={[
          {
            key: "worker",
            header: "Worker",
            isRowHeader: true,
            render: (e) => (
              <Link to={`/emergencies/${e.emergencyId}`} style={{ color: "var(--hg-text)", fontWeight: 600, textDecoration: "none" }}>
                {e.workerName ?? e.workerId}
              </Link>
            ),
          },
          {
            key: "type",
            header: "Incident",
            render: (e) => (
              <StatusBadge tone={e.type === "fall" ? "danger" : e.type === "geofence_breach" ? "warning" : "accent"}>
                {e.type.replace("_", " ")}
              </StatusBadge>
            ),
          },
          {
            key: "policy",
            header: "Policy",
            render: (e) => (
              <StatusBadge tone={e.notificationPolicy === "web_and_sms" ? "danger" : "info"}>
                {e.notificationPolicy === "web_and_sms" ? "Web + SMS" : "Web Only"}
              </StatusBadge>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (e) => (
              <StatusBadge dot tone={e.status === "resolved" ? "success" : e.status === "acknowledged" ? "warning" : "danger"}>
                {e.status}
              </StatusBadge>
            ),
          },
          { key: "time", header: "Recorded", render: (e) => <span className="hg-tabular">{formatLocalDateTime(e.recordedAt, tz)}</span> },
          {
            key: "inspect",
            header: "Action",
            render: (e) => (
              <Link to={`/emergencies/${e.emergencyId}`} className="hg-btn hg-btn-secondary">
                <EyeIcon size={18} animate="hover" motion="playful-elastic" />
                <span>Inspect</span>
              </Link>
            ),
          },
        ]}
      />
    </AppShell>
  );
}

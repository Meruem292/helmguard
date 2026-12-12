import React, { useState } from "react";
import { ModalDialog, ResponsiveTable, SectionHeader, StatusBadge } from "@helmguard/ui";
import { CheckCircleIcon, CpuIcon, PlusCircleIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalDateTime } from "@/lib/format";

export function DevicesPage() {
  const { site, devices, workers, upsertDevice } = useSiteData();
  const tz = site?.timezone ?? "Asia/Manila";

  const [open, setOpen] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [assignedWorkerId, setAssignedWorkerId] = useState("");
  const [firmwareVersion, setFirmwareVersion] = useState("2.4.1");
  const [status, setStatus] = useState<"active" | "disabled" | "maintenance">("active");

  const workerName = (id: string | null) =>
    id ? workers.find((w) => w.workerId === id)?.fullName ?? id : "Unassigned";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await upsertDevice({
      deviceId: deviceId.trim(),
      serialNumber: serialNumber.trim(),
      assignedWorkerId: assignedWorkerId || null,
      firmwareVersion: firmwareVersion.trim() || "2.4.1",
      status,
    });
    setOpen(false);
  };

  return (
    <AppShell allowedRoles={["admin"]} breadcrumb="Devices">
      <SectionHeader
        title="Smart Helmet Devices"
        subtitle={`ESP32 + MPU6050 + GPS + Buckle telemetry fleet for ${site?.name ?? ""}`}
        action={
          <button
            type="button"
            className="hg-btn hg-btn-primary"
            onClick={() => {
              setDeviceId(`dev-${site?.siteId?.replace("site-", "") ?? "site"}-${String(devices.length + 1).padStart(2, "0")}`);
              setSerialNumber("");
              setAssignedWorkerId("");
              setStatus("active");
              setOpen(true);
            }}
          >
            <PlusCircleIcon size={20} animate="hover" motion="playful-elastic" sound />
            <span>Register Helmet</span>
          </button>
        }
      />

      <ResponsiveTable
        caption="Site smart helmet devices"
        rows={devices}
        rowKey={(d) => d.deviceId}
        columns={[
          { key: "serial", header: "Serial", isRowHeader: true, render: (d) => <code>{d.serialNumber}</code> },
          { key: "worker", header: "Assigned Worker", render: (d) => workerName(d.assignedWorkerId) },
          {
            key: "health",
            header: "Telemetry",
            render: (d) => (
              <StatusBadge dot tone={d.healthStatus === "online" ? "success" : d.healthStatus === "stale" ? "warning" : "danger"}>
                {d.healthStatus}
              </StatusBadge>
            ),
          },
          {
            key: "buckle",
            header: "Buckle",
            render: (d) => <StatusBadge tone={d.buckleState === "closed" ? "success" : "accent"}>{d.buckleState}</StatusBadge>,
          },
          { key: "battery", header: "Battery / RSSI", render: (d) => <span className="hg-tabular">{d.batteryPercent ?? "—"}% · {d.rssiDbm ?? "—"} dBm</span> },
          { key: "seen", header: "Last Seen", render: (d) => <span className="hg-tabular">{formatLocalDateTime(d.lastSeenAt, tz)}</span> },
          { key: "status", header: "State", render: (d) => <StatusBadge tone={d.status === "active" ? "info" : "warning"}>{d.status}</StatusBadge> },
        ]}
      />

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Register Smart Helmet"
        description="HMAC signing secrets are provisioned via server-side Admin SDK script (never client-readable)."
        headerBadge={<CpuIcon size={28} animate="hover" motion="playful-elastic" />}
      >
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <div>
            <label htmlFor="d-id" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Device ID</label>
            <input id="d-id" className="hg-input" value={deviceId} onChange={(e) => setDeviceId(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="d-ser" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Serial Number</label>
            <input id="d-ser" className="hg-input" placeholder="HG-BGC-004" value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} required autoFocus />
          </div>
          <div>
            <label htmlFor="d-wrk" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Assign to Worker</label>
            <select id="d-wrk" className="hg-select" value={assignedWorkerId} onChange={(e) => setAssignedWorkerId(e.target.value)}>
              <option value="">Unassigned</option>
              {workers.map((w) => (
                <option key={w.workerId} value={w.workerId}>{w.fullName} ({w.employeeCode})</option>
              ))}
            </select>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.65rem" }}>
            <div>
              <label htmlFor="d-fw" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Firmware</label>
              <input id="d-fw" className="hg-input" value={firmwareVersion} onChange={(e) => setFirmwareVersion(e.target.value)} />
            </div>
            <div>
              <label htmlFor="d-st" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Status</label>
              <select id="d-st" className="hg-select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <button type="button" className="hg-btn hg-btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="hg-btn hg-btn-primary">
              <CheckCircleIcon size={19} animate="hover" motion="playful-elastic" sound />
              <span>Save Helmet</span>
            </button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}

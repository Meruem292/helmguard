import React, { useState } from "react";
import { MetricCard, ModalDialog, ResponsiveTable, SectionHeader, StatusBadge } from "@helmguard/ui";
import { CheckCircleIcon, PhoneIcon, PlusCircleIcon, TrashIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalDateTime } from "@/lib/format";

export function SmsPage() {
  const { site, smsJobs, relays, contacts, upsertEmergencyContact, removeEmergencyContact } =
    useSiteData();
  const tz = site?.timezone ?? "Asia/Manila";

  const [contactOpen, setContactOpen] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [phoneE164, setPhoneE164] = useState("+639");
  const [err, setErr] = useState<string | null>(null);

  const primaryRelay = relays[0];

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\+[1-9]\d{7,14}$/.test(phoneE164.trim())) {
      setErr("Phone number must be valid E.164 format (e.g. +639171234567).");
      return;
    }
    setErr(null);
    await upsertEmergencyContact({
      id: `cnt_${Date.now()}`,
      name: name.trim(),
      role: role.trim(),
      phoneE164: phoneE164.trim(),
      active: true,
    });
    setName("");
    setRole("");
    setPhoneE164("+639");
    setContactOpen(false);
  };

  return (
    <AppShell allowedRoles={["admin"]} breadcrumb="SMS Relay">
      <SectionHeader
        title="SIM800L Fall-Only SMS Relay"
        subtitle={`Bound strictly to ${site?.siteId ?? ""} · Only backend-verified MPU6050 fall incidents create SMS jobs.`}
        action={
          <button type="button" className="hg-btn hg-btn-primary" onClick={() => setContactOpen(true)}>
            <PlusCircleIcon size={20} animate="hover" motion="playful-elastic" sound />
            <span>Add Contact</span>
          </button>
        }
      />

      <div className="hg-grid-metrics">
        <MetricCard
          label="On-Site Relay"
          value={primaryRelay?.status.toUpperCase() ?? "OFFLINE"}
          hint={primaryRelay ? `${primaryRelay.relayId} · SIM ${primaryRelay.simReady ? "Ready" : "Error"}` : "No heartbeat"}
          tone={primaryRelay?.status === "online" ? "success" : "warning"}
        />
        <MetricCard
          label="Modem Signal"
          value={primaryRelay?.modemSignalRssi !== null && primaryRelay?.modemSignalRssi !== undefined ? `CSQ ${primaryRelay.modemSignalRssi}` : "—"}
          hint={primaryRelay ? formatLocalDateTime(primaryRelay.lastHeartbeatAt, tz) : "—"}
        />
        <MetricCard label="SMS Jobs Sent" value={smsJobs.filter((j) => j.status === "sent").length} hint="Fall incidents only" tone="success" />
        <MetricCard
          label="Pending / Failed"
          value={smsJobs.filter((j) => j.status !== "sent").length}
          hint="Failures preserve incident"
          tone={smsJobs.some((j) => j.status === "failed") ? "danger" : "neutral"}
        />
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
        <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Site Emergency Contacts (Protected)</h2>
        <p style={{ margin: 0, fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
          Raw phone numbers and SIM800L credentials stay in server-only Firestore paths and are masked on client reads.
        </p>
        <ResponsiveTable
          caption="Site emergency SMS recipients"
          rows={contacts}
          rowKey={(c) => c.id}
          emptyMessage="No emergency contacts configured for this site."
          columns={[
            { key: "name", header: "Contact", isRowHeader: true, render: (c) => c.name },
            { key: "role", header: "Role", render: (c) => c.role },
            { key: "phone", header: "Masked Number", render: (c) => <code className="hg-tabular">{c.maskedPhone}</code> },
            { key: "status", header: "Active", render: (c) => <StatusBadge dot tone={c.active ? "success" : "neutral"}>{c.active ? "Active" : "Paused"}</StatusBadge> },
            {
              key: "del",
              header: "Action",
              render: (c) => (
                <button type="button" className="hg-btn hg-btn-ghost" onClick={() => removeEmergencyContact(c.id)}>
                  <TrashIcon size={17} animate="hover" motion="playful-elastic" />
                  <span>Remove</span>
                </button>
              ),
            },
          ]}
        />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
        <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Fall-Only SMS Delivery Queue</h2>
        <ResponsiveTable
          caption="Site SMS delivery jobs"
          rows={smsJobs}
          rowKey={(j) => j.jobId}
          emptyMessage="No fall SMS jobs queued for this site."
          columns={[
            { key: "job", header: "Job ID", isRowHeader: true, render: (j) => <code>{j.jobId}</code> },
            { key: "type", header: "Trigger", render: (j) => <StatusBadge tone="danger">{j.emergencyType}</StatusBadge> },
            {
              key: "status",
              header: "State",
              render: (j) => (
                <StatusBadge dot tone={j.status === "sent" ? "success" : j.status === "failed" ? "danger" : "warning"}>
                  {j.status}
                </StatusBadge>
              ),
            },
            { key: "attempts", header: "Attempts", render: (j) => <span className="hg-tabular">{j.attemptCount} / {j.maxAttempts}</span> },
            { key: "recipients", header: "Recipients", render: (j) => `${j.recipientCount} contact(s)` },
            { key: "time", header: "Updated", render: (j) => <span className="hg-tabular">{formatLocalDateTime(j.updatedAt, tz)}</span> },
          ]}
        />
      </section>

      <ModalDialog
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        title="Add Site Emergency Contact"
        description="Stored in private server-only site config for the on-site SIM800L relay."
        headerBadge={<PhoneIcon size={28} animate="hover" motion="playful-elastic" />}
      >
        <form onSubmit={handleAddContact} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {err && <div role="alert" style={{ color: "var(--hg-danger)", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>{err}</div>}
          <div>
            <label htmlFor="c-name" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Full Name</label>
            <input id="c-name" className="hg-input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          </div>
          <div>
            <label htmlFor="c-role" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Safety Role</label>
            <input id="c-role" className="hg-input" placeholder="Site Safety Officer / Clinic" value={role} onChange={(e) => setRole(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="c-phone" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Phone (E.164)</label>
            <input id="c-phone" className="hg-input" placeholder="+639171234567" value={phoneE164} onChange={(e) => setPhoneE164(e.target.value)} required />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <button type="button" className="hg-btn hg-btn-secondary" onClick={() => setContactOpen(false)}>Cancel</button>
            <button type="submit" className="hg-btn hg-btn-primary">
              <CheckCircleIcon size={19} animate="hover" motion="playful-elastic" sound />
              <span>Save Contact</span>
            </button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}

import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ModalDialog, SectionHeader, StatusBadge } from "@helmguard/ui";
import { AzzetEmoji, CheckCircleIcon, LayersIcon, ShieldIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { SiteMap } from "@/components/SiteMap";
import { useAuth } from "@/lib/auth-context";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalDateTime } from "@/lib/format";

export function EmergencyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const {
    site,
    emergencies,
    getEmergencyAudit,
    smsJobs,
    acknowledgeEmergency,
    resolveEmergency,
  } = useSiteData();

  const isAdmin = session?.claims.role === "admin";
  const tz = site?.timezone ?? "Asia/Manila";
  const emergency = emergencies.find((e) => e.emergencyId === id);

  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!emergency) {
    return (
      <AppShell breadcrumb="Incident">
        <section className="hg-card" role="alert">
          <h1 style={{ marginTop: 0, fontSize: "var(--hg-text-lg)" }}>Incident Not Found in Assigned Site</h1>
          <p style={{ color: "var(--hg-text-muted)", fontSize: "var(--hg-text-sm)" }}>
            This emergency either does not exist or belongs to a different project site.
          </p>
          <Link to="/emergencies" className="hg-btn hg-btn-primary">Back to Emergencies</Link>
        </section>
      </AppShell>
    );
  }

  const auditEntries = getEmergencyAudit(emergency.emergencyId);
  const linkedSms = emergency.smsJobId
    ? smsJobs.find((j) => j.jobId === emergency.smsJobId)
    : undefined;

  const handleAck = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await acknowledgeEmergency(emergency.emergencyId);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resolutionNotes.trim().length < 5) {
      setErrorMsg("Resolution notes are mandatory (minimum 5 characters).");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await resolveEmergency(emergency.emergencyId, resolutionNotes.trim());
      setResolveOpen(false);
      setResolutionNotes("");
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell breadcrumb={`Incident · ${emergency.emergencyId}`}>
      <SectionHeader
        title={`Incident ${emergency.emergencyId}`}
        subtitle={emergency.summary}
        action={
          <>
            <Link to="/emergencies" className="hg-btn hg-btn-secondary">
              <LayersIcon size={18} animate="hover" motion="playful-elastic" />
              <span>Back</span>
            </Link>
            {isAdmin && emergency.status === "active" && (
              <button type="button" disabled={busy} className="hg-btn hg-btn-primary" onClick={handleAck}>
                <CheckCircleIcon size={19} animate="hover" motion="playful-elastic" sound />
                <span>Acknowledge</span>
              </button>
            )}
            {isAdmin && emergency.status !== "resolved" && (
              <button type="button" disabled={busy} className="hg-btn hg-btn-danger" onClick={() => setResolveOpen(true)}>
                <ShieldIcon size={19} animate="hover" motion="playful-elastic" sound />
                <span>Resolve Incident</span>
              </button>
            )}
          </>
        }
      />

      {errorMsg && (
        <div role="alert" className="hg-card" style={{ background: "var(--hg-danger-soft)", color: "var(--hg-danger)" }}>
          {errorMsg}
        </div>
      )}

      <div className="hg-grid-command">
        <section className="hg-card-flush">
          <div className="hg-card-header">
            <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>GPS Incident Pinpoint</h2>
            <StatusBadge tone={emergency.type === "fall" ? "danger" : "warning"}>
              {emergency.type.replace("_", " ")}
            </StatusBadge>
          </div>
          {site && emergency.location ? (
            <SiteMap
              geofence={site.geofence}
              locations={[
                {
                  deviceId: emergency.deviceId,
                  siteId: emergency.siteId,
                  workerId: emergency.workerId,
                  workerName: emergency.workerName,
                  location: emergency.location,
                  insideGeofence: emergency.type !== "geofence_breach",
                  distanceOutsideMeters: 0,
                  batteryPercent: emergency.sensorSnapshot?.batteryPercent ?? 100,
                  buckleState: emergency.sensorSnapshot?.buckleState ?? "unknown",
                  healthStatus: "online",
                  recordedAt: emergency.recordedAt,
                  receivedAt: emergency.receivedAt,
                },
              ]}
              emergencies={[emergency]}
              height="clamp(18rem, 42dvh, 26rem)"
            />
          ) : (
            <div style={{ padding: "var(--hg-space-lg)", color: "var(--hg-text-muted)" }}>
              GPS coordinates unavailable for this event.
            </div>
          )}
        </section>

        <section className="hg-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
            <StatusBadge dot tone={emergency.status === "resolved" ? "success" : emergency.status === "acknowledged" ? "warning" : "danger"}>
              {emergency.status}
            </StatusBadge>
            <StatusBadge tone={emergency.notificationPolicy === "web_and_sms" ? "danger" : "info"}>
              {emergency.notificationPolicy === "web_and_sms" ? "Web + SMS" : "Web Only"}
            </StatusBadge>
          </div>

          <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "0.5rem 1rem", margin: 0, fontSize: "var(--hg-text-sm)" }}>
            <dt style={{ color: "var(--hg-text-muted)" }}>Site ID</dt>
            <dd style={{ margin: 0 }}><code>{emergency.siteId}</code></dd>
            <dt style={{ color: "var(--hg-text-muted)" }}>Worker</dt>
            <dd style={{ margin: 0, fontWeight: 600 }}>{emergency.workerName ?? emergency.workerId}</dd>
            <dt style={{ color: "var(--hg-text-muted)" }}>Helmet</dt>
            <dd style={{ margin: 0 }}><code>{emergency.deviceId}</code></dd>
            <dt style={{ color: "var(--hg-text-muted)" }}>Recorded</dt>
            <dd style={{ margin: 0 }} className="hg-tabular">{formatLocalDateTime(emergency.recordedAt, tz)}</dd>
            {emergency.resolutionNotes && (
              <>
                <dt style={{ color: "var(--hg-text-muted)" }}>Resolution</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>{emergency.resolutionNotes}</dd>
              </>
            )}
          </dl>

          {emergency.sensorSnapshot && (
            <div style={{ padding: "0.8rem", borderRadius: "var(--hg-radius-md)", background: "var(--hg-surface-2)", border: "1px solid var(--hg-border)" }}>
              <div style={{ fontSize: "var(--hg-text-2xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--hg-accent)", marginBottom: "0.4rem" }}>
                MPU6050 &amp; Helmet Snapshot
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.85rem", fontSize: "var(--hg-text-xs)" }} className="hg-tabular">
                {emergency.sensorSnapshot.impactG !== undefined && <span>Impact <strong>{emergency.sensorSnapshot.impactG}G</strong></span>}
                {emergency.sensorSnapshot.tiltDeg !== undefined && <span>Tilt <strong>{emergency.sensorSnapshot.tiltDeg}°</strong></span>}
                {emergency.sensorSnapshot.buckleState && <span>Buckle <strong>{emergency.sensorSnapshot.buckleState}</strong></span>}
                {emergency.sensorSnapshot.batteryPercent !== undefined && <span>Battery <strong>{emergency.sensorSnapshot.batteryPercent}%</strong></span>}
                {emergency.sensorSnapshot.localBuzzerTriggered && <span>Local Alarm <strong>Buzzer + LED</strong></span>}
              </div>
            </div>
          )}

          {isAdmin && (
            <div style={{ padding: "0.8rem", borderRadius: "var(--hg-radius-md)", background: "var(--hg-surface-2)", border: "1px solid var(--hg-border)" }}>
              <div style={{ fontSize: "var(--hg-text-2xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--hg-text-muted)", marginBottom: "0.25rem" }}>
                SIM800L SMS Dispatch
              </div>
              <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
                {linkedSms
                  ? `Job ${linkedSms.jobId} · ${linkedSms.status.toUpperCase()} · ${linkedSms.recipientCount} site contact(s)`
                  : emergency.type === "fall"
                    ? "SMS pending or relay offline — incident safely preserved."
                    : "No SMS generated — non-fall incidents strictly enforce web_only policy."}
              </div>
            </div>
          )}
        </section>
      </div>

      {isAdmin && (
        <section className="hg-card-flush">
          <div className="hg-card-header">
            <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Immutable Audit Trail</h2>
          </div>
          {auditEntries.length === 0 ? (
            <div style={{ padding: "var(--hg-space-md)", fontSize: "var(--hg-text-sm)", color: "var(--hg-text-muted)" }}>
              Persisted in Firestore <code>emergencies/{emergency.emergencyId}/audit</code>.
            </div>
          ) : (
            <div>
              {auditEntries.map((aud) => (
                <div key={aud.auditId} className="hg-list-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "var(--hg-text-sm)" }}>
                      {aud.action.toUpperCase()} · <span style={{ fontWeight: 400, color: "var(--hg-text-muted)" }}>{aud.actorUid} ({aud.actorRole})</span>
                    </div>
                    <div style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)", marginTop: "0.15rem" }}>
                      {aud.notes}
                    </div>
                  </div>
                  <span className="hg-tabular" style={{ fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)", flexShrink: 0 }}>
                    {formatLocalDateTime(aud.createdAt, tz)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <ModalDialog
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        title="Resolve Site Emergency"
        description="Resolution notes are required and recorded in the immutable incident audit trail."
        headerBadge={<AzzetEmoji name="salute" size={32} trigger="mount" />}
      >
        <form onSubmit={handleResolve} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          <div>
            <label htmlFor="res-notes" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600, marginBottom: "0.35rem" }}>
              Resolution Notes (required)
            </label>
            <textarea
              id="res-notes"
              className="hg-textarea"
              placeholder="Document medical check, harness/helmet verification, and site clearance…"
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <button type="button" className="hg-btn hg-btn-secondary" onClick={() => setResolveOpen(false)}>Cancel</button>
            <button type="submit" disabled={busy} className="hg-btn hg-btn-primary">
              <CheckCircleIcon size={19} animate="hover" motion="playful-elastic" sound />
              <span>Confirm Resolution</span>
            </button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}

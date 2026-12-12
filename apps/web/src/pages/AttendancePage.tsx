import React, { useState } from "react";
import {
  MetricCard,
  ModalDialog,
  ResponsiveTable,
  SectionHeader,
  StatusBadge,
} from "@helmguard/ui";
import type { AttendanceIntervalDoc } from "@helmguard/contracts";
import { CheckCircleIcon, EditIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { useSiteData } from "@/lib/site-data-context";
import { formatLocalTime, formatMinutes } from "@/lib/format";

export function AttendancePage() {
  const { session } = useAuth();
  const {
    site,
    workers,
    attendanceIntervals,
    attendanceSummaries,
    correctAttendance,
  } = useSiteData();

  const isAdmin = session?.claims.role === "admin";
  const tz = site?.timezone ?? "Asia/Manila";

  const [editing, setEditing] = useState<AttendanceIntervalDoc | null>(null);
  const [startVal, setStartVal] = useState("");
  const [endVal, setEndVal] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const workerName = (id: string) =>
    workers.find((w) => w.workerId === id)?.fullName ?? id;

  const openCorrection = (iv: AttendanceIntervalDoc) => {
    setEditing(iv);
    setStartVal(iv.startedAt.slice(0, 16));
    setEndVal(iv.endedAt ? iv.endedAt.slice(0, 16) : "");
    setReason("");
    setFormError(null);
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (reason.trim().length < 8) {
      setFormError("An audited correction reason of at least 8 characters is mandatory.");
      return;
    }
    try {
      await correctAttendance({
        intervalId: editing.intervalId,
        startedAt: new Date(startVal).toISOString(),
        endedAt: endVal ? new Date(endVal).toISOString() : null,
        reason: reason.trim(),
      });
      setEditing(null);
    } catch (err) {
      setFormError((err as Error).message);
    }
  };

  const totalWorkedMin = attendanceSummaries.reduce((acc, s) => acc + s.workedMinutes, 0);
  const totalRemovals = attendanceSummaries.reduce((acc, s) => acc + s.unscheduledRemovals, 0);

  return (
    <AppShell breadcrumb="Attendance">
      <SectionHeader
        title={isAdmin ? "Site Attendance & Intervals" : "My Attendance"}
        subtitle={`Helmet buckle time-in/time-out evaluated against ${site?.name ?? "site"} shift schedule (${tz})`}
      />

      <div className="hg-grid-metrics">
        <MetricCard label="Daily Summaries" value={attendanceSummaries.length} hint="Site shift records" />
        <MetricCard label="Intervals Logged" value={attendanceIntervals.length} hint="Multi-interval support" tone="accent" />
        <MetricCard label="Total Worked" value={formatMinutes(totalWorkedMin)} hint="Excludes break gaps" tone="success" />
        <MetricCard
          label="Work-Hour Unbuckles"
          value={totalRemovals}
          hint="Break unbuckles never alert"
          tone={totalRemovals > 0 ? "warning" : "success"}
        />
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
        <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Daily Attendance Summaries</h2>
        <ResponsiveTable
          caption="Daily attendance summaries"
          rows={attendanceSummaries}
          rowKey={(s) => s.summaryId}
          columns={[
            { key: "worker", header: "Worker", isRowHeader: true, render: (s) => workerName(s.workerId) },
            { key: "date", header: "Work Date", render: (s) => <span className="hg-tabular">{s.workDate}</span> },
            { key: "firstIn", header: "First Time-In", render: (s) => <span className="hg-tabular">{formatLocalTime(s.firstTimeIn, tz)}</span> },
            { key: "lastOut", header: "Last Time-Out", render: (s) => <span className="hg-tabular">{formatLocalTime(s.lastTimeOut, tz)}</span> },
            {
              key: "worked",
              header: "Worked / Break",
              render: (s) => (
                <span className="hg-tabular">
                  {formatMinutes(s.workedMinutes)} / {formatMinutes(s.breakMinutes)}
                </span>
              ),
            },
            {
              key: "status",
              header: "Daily Status",
              render: (s) => (
                <StatusBadge
                  dot
                  tone={s.dailyStatus === "on_shift" ? "success" : s.dailyStatus === "late" ? "warning" : "info"}
                >
                  {s.dailyStatus.replace("_", " ")}
                </StatusBadge>
              ),
            },
          ]}
        />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
        <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Buckle Attendance Intervals</h2>
        <ResponsiveTable
          caption="Attendance buckle intervals"
          rows={attendanceIntervals}
          rowKey={(iv) => iv.intervalId}
          columns={[
            { key: "worker", header: "Worker", isRowHeader: true, render: (iv) => workerName(iv.workerId) },
            { key: "start", header: "Time In", render: (iv) => <span className="hg-tabular">{formatLocalTime(iv.startedAt, tz)}</span> },
            { key: "end", header: "Time Out", render: (iv) => <span className="hg-tabular">{iv.endedAt ? formatLocalTime(iv.endedAt, tz) : "Active Shift"}</span> },
            { key: "duration", header: "Duration", render: (iv) => <span className="hg-tabular">{formatMinutes(iv.durationMinutes)}</span> },
            {
              key: "endClass",
              header: "Unbuckle Context",
              render: (iv) =>
                iv.endClassification ? (
                  <StatusBadge tone={iv.endClassification === "work" ? "warning" : "neutral"}>
                    {iv.endClassification.replace("_", " ")}
                  </StatusBadge>
                ) : (
                  <StatusBadge dot tone="success">buckled</StatusBadge>
                ),
            },
            {
              key: "status",
              header: "State",
              render: (iv) => (
                <StatusBadge tone={iv.status === "corrected" ? "info" : iv.status === "open" ? "success" : "neutral"}>
                  {iv.status}
                </StatusBadge>
              ),
            },
            ...(isAdmin
              ? [
                  {
                    key: "actions",
                    header: "Audit",
                    render: (iv: AttendanceIntervalDoc) => (
                      <button type="button" className="hg-btn hg-btn-secondary" onClick={() => openCorrection(iv)}>
                        <EditIcon size={18} animate="hover" motion="playful-elastic" sound />
                        <span>Correct</span>
                      </button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </section>

      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Audited Attendance Correction"
        description="Requires a reason and writes an immutable site audit record."
        headerBadge={<EditIcon size={28} animate="hover" motion="playful-elastic" />}
      >
        <form onSubmit={handleSaveCorrection} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          {formError && (
            <div
              role="alert"
              style={{
                padding: "0.65rem 0.85rem",
                borderRadius: "var(--hg-radius-sm)",
                background: "var(--hg-danger-soft)",
                color: "var(--hg-danger)",
                fontSize: "var(--hg-text-xs)",
                fontWeight: 600,
              }}
            >
              {formError}
            </div>
          )}
          <div>
            <label htmlFor="corr-start" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600, marginBottom: "0.3rem" }}>
              Started At
            </label>
            <input id="corr-start" type="datetime-local" className="hg-input" value={startVal} onChange={(e) => setStartVal(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="corr-end" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600, marginBottom: "0.3rem" }}>
              Ended At (optional)
            </label>
            <input id="corr-end" type="datetime-local" className="hg-input" value={endVal} onChange={(e) => setEndVal(e.target.value)} />
          </div>
          <div>
            <label htmlFor="corr-reason" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600, marginBottom: "0.3rem" }}>
              Mandatory Audit Reason
            </label>
            <textarea
              id="corr-reason"
              className="hg-textarea"
              placeholder="Explain why this attendance interval is being adjusted (min 8 chars)…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <button type="button" className="hg-btn hg-btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
            <button type="submit" className="hg-btn hg-btn-primary">
              <CheckCircleIcon size={19} animate="hover" motion="playful-elastic" sound />
              <span>Save Correction</span>
            </button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}

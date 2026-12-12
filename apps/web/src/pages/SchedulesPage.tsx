import React, { useState } from "react";
import { ResponsiveTable, SectionHeader, StatusBadge } from "@helmguard/ui";
import { AzzetEmoji, CheckCircleIcon, PlusCircleIcon, TrashIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useSiteData } from "@/lib/site-data-context";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function SchedulesPage() {
  const { site, schedule, exceptions, saveSchedule, addScheduleException } = useSiteData();

  const [name, setName] = useState(schedule?.name ?? "Standard Construction Shift");
  const [timezone, setTimezone] = useState(schedule?.timezone ?? site?.timezone ?? "Asia/Manila");
  const [shiftStart, setShiftStart] = useState(schedule?.shiftStart ?? "08:00");
  const [shiftEnd, setShiftEnd] = useState(schedule?.shiftEnd ?? "17:00");
  const [workingDays, setWorkingDays] = useState<number[]>(schedule?.workingDays ?? [1, 2, 3, 4, 5, 6]);
  const [breaks, setBreaks] = useState(
    schedule?.breaks ?? [{ id: "brk-lunch", label: "Lunch Break", start: "12:00", end: "13:00" }]
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [excDate, setExcDate] = useState("");
  const [excType, setExcType] = useState<"holiday" | "non_working" | "custom_shift">("holiday");
  const [excLabel, setExcLabel] = useState("");

  const toggleDay = (d: number) => {
    setWorkingDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSchedule({
      scheduleId: schedule?.scheduleId ?? `sched-${site?.siteId ?? "site"}`,
      name,
      timezone,
      workingDays: workingDays.length > 0 ? workingDays : [1, 2, 3, 4, 5],
      shiftStart,
      shiftEnd,
      graceMinutes: schedule?.graceMinutes ?? 15,
      breaks,
      holidays: schedule?.holidays ?? [],
      active: true,
    });
    setSavedMsg("Site work schedule and break windows saved.");
    setTimeout(() => setSavedMsg(null), 3500);
  };

  const handleAddException = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!excDate || !excLabel.trim()) return;
    await addScheduleException({
      exceptionId: `exc_${Date.now()}`,
      date: excDate,
      type: excType,
      label: excLabel.trim(),
    });
    setExcDate("");
    setExcLabel("");
  };

  return (
    <AppShell allowedRoles={["admin"]} breadcrumb="Schedules">
      <SectionHeader
        title="Site Schedule & Break Windows"
        subtitle="Determines whether helmet unbuckling triggers a work-hour alert or silent break/outside-shift time-out."
      />

      {savedMsg && (
        <div role="status" className="hg-card" style={{ background: "var(--hg-success-soft)", color: "var(--hg-success)", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.55rem" }}>
          <AzzetEmoji name="ship-it" size={24} trigger="mount" sound />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="hg-grid-panels">
        <form className="hg-card" onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Active Site Shift</h2>
          <div>
            <label htmlFor="s-name" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Schedule Name</label>
            <input id="s-name" className="hg-input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="s-tz" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Site Timezone</label>
            <input id="s-tz" className="hg-input" value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.65rem" }}>
            <div>
              <label htmlFor="s-start" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Shift Start</label>
              <input id="s-start" type="time" className="hg-input" value={shiftStart} onChange={(e) => setShiftStart(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="s-end" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Shift End</label>
              <input id="s-end" type="time" className="hg-input" value={shiftEnd} onChange={(e) => setShiftEnd(e.target.value)} required />
            </div>
          </div>

          <div>
            <div style={{ fontSize: "var(--hg-text-xs)", fontWeight: 600, marginBottom: "0.4rem" }}>Working Days</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
              {DAY_NAMES.map((label, idx) => {
                const active = workingDays.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`hg-btn ${active ? "hg-btn-primary" : "hg-btn-secondary"}`}
                    style={{ paddingInline: "0.75rem" }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.45rem" }}>
              <span style={{ fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Scheduled Breaks (No Unbuckle Alerts)</span>
              <button
                type="button"
                className="hg-btn hg-btn-ghost"
                onClick={() =>
                  setBreaks((prev) => [
                    ...prev,
                    { id: `brk-${Date.now()}`, label: "Break Window", start: "15:00", end: "15:15" },
                  ])
                }
              >
                <PlusCircleIcon size={18} animate="hover" motion="playful-elastic" />
                <span>Add Break</span>
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {breaks.map((b, idx) => (
                <div key={b.id} style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto", gap: "0.4rem", alignItems: "center" }}>
                  <input
                    className="hg-input"
                    aria-label="Break label"
                    value={b.label}
                    onChange={(e) => setBreaks((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))}
                  />
                  <input
                    type="time"
                    className="hg-input"
                    aria-label="Break start"
                    value={b.start}
                    onChange={(e) => setBreaks((prev) => prev.map((x, i) => (i === idx ? { ...x, start: e.target.value } : x)))}
                  />
                  <input
                    type="time"
                    className="hg-input"
                    aria-label="Break end"
                    value={b.end}
                    onChange={(e) => setBreaks((prev) => prev.map((x, i) => (i === idx ? { ...x, end: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    className="hg-btn hg-btn-ghost"
                    aria-label={`Remove ${b.label}`}
                    onClick={() => setBreaks((prev) => prev.filter((_, i) => i !== idx))}
                    style={{ paddingInline: "0.5rem" }}
                  >
                    <TrashIcon size={18} animate="hover" motion="playful-elastic" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="hg-btn hg-btn-primary">
            <CheckCircleIcon size={20} animate="hover" motion="playful-elastic" sound />
            <span>Save Site Schedule</span>
          </button>
        </form>

        <section className="hg-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Holidays &amp; Date Exceptions</h2>
          <form onSubmit={handleAddException} style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
              <input type="date" className="hg-input" aria-label="Exception date" value={excDate} onChange={(e) => setExcDate(e.target.value)} required />
              <select className="hg-select" aria-label="Exception type" value={excType} onChange={(e) => setExcType(e.target.value as typeof excType)}>
                <option value="holiday">Holiday</option>
                <option value="non_working">Non-Working Day</option>
                <option value="custom_shift">Custom Shift</option>
              </select>
            </div>
            <input className="hg-input" placeholder="Exception label (e.g., Typhoon Suspension)" value={excLabel} onChange={(e) => setExcLabel(e.target.value)} required />
            <button type="submit" className="hg-btn hg-btn-secondary">
              <PlusCircleIcon size={18} animate="hover" motion="playful-elastic" />
              <span>Add Date Exception</span>
            </button>
          </form>

          <ResponsiveTable
            caption="Site schedule exceptions"
            rows={exceptions}
            rowKey={(ex) => ex.exceptionId}
            emptyMessage="No date-specific exceptions configured."
            columns={[
              { key: "date", header: "Date", isRowHeader: true, render: (ex) => <span className="hg-tabular">{ex.date}</span> },
              { key: "type", header: "Type", render: (ex) => <StatusBadge tone="info">{ex.type}</StatusBadge> },
              { key: "label", header: "Description", render: (ex) => ex.label },
            ]}
          />
        </section>
      </div>
    </AppShell>
  );
}

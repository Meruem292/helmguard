import React, { useState } from "react";
import { SectionHeader, StatusBadge, ThemeSegmentedControl } from "@helmguard/ui";
import { AzzetEmoji, CheckCircleIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { useSiteData } from "@/lib/site-data-context";

export function SettingsPage() {
  const { site, updateSiteSettings } = useSiteData();
  const [timezone, setTimezone] = useState(site?.timezone ?? "Asia/Manila");
  const [staleSec, setStaleSec] = useState(site?.settings.staleAfterSeconds ?? 120);
  const [offlineSec, setOfflineSec] = useState(site?.settings.offlineAfterSeconds ?? 300);
  const [debounceMs, setDebounceMs] = useState(site?.settings.buckleDebounceMs ?? 1500);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSiteSettings(
      {
        staleAfterSeconds: Number(staleSec),
        offlineAfterSeconds: Number(offlineSec),
        buckleDebounceMs: Number(debounceMs),
        smsEnabledForFallsOnly: true,
      },
      timezone.trim() || "Asia/Manila"
    );
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <AppShell allowedRoles={["admin"]} breadcrumb="Settings">
      <SectionHeader
        title="Site Settings & Appearance"
        subtitle={`Operational thresholds for ${site?.name ?? ""} (${site?.siteId ?? ""})`}
      />

      {saved && (
        <div role="status" className="hg-card" style={{ background: "var(--hg-success-soft)", color: "var(--hg-success)", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.55rem" }}>
          <AzzetEmoji name="ship-it" size={24} trigger="mount" sound />
          <span>Site settings saved.</span>
        </div>
      )}

      <div className="hg-grid-panels">
        <form className="hg-card" onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Telemetry &amp; Safety Thresholds</h2>
          <div>
            <label htmlFor="st-tz" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Site Timezone</label>
            <input id="st-tz" className="hg-input" value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="st-stale" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Mark Device Stale After (seconds)</label>
            <input id="st-stale" type="number" min={30} max={3600} className="hg-input" value={staleSec} onChange={(e) => setStaleSec(Number(e.target.value))} />
          </div>
          <div>
            <label htmlFor="st-off" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Mark Device Offline After (seconds)</label>
            <input id="st-off" type="number" min={60} max={7200} className="hg-input" value={offlineSec} onChange={(e) => setOfflineSec(Number(e.target.value))} />
          </div>
          <div>
            <label htmlFor="st-deb" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Helmet Buckle Debounce (ms)</label>
            <input id="st-deb" type="number" min={200} max={10000} className="hg-input" value={debounceMs} onChange={(e) => setDebounceMs(Number(e.target.value))} />
          </div>
          <div style={{ padding: "0.8rem", borderRadius: "var(--hg-radius-md)", background: "var(--hg-surface-2)", border: "1px solid var(--hg-border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
              <span style={{ fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>SMS Notification Policy</span>
              <StatusBadge tone="danger">Fall-Only Locked</StatusBadge>
            </div>
            <p style={{ margin: "0.3rem 0 0", fontSize: "var(--hg-text-xs)", color: "var(--hg-text-muted)" }}>
              Server-enforced invariant: non-fall alerts cannot generate SIM800L SMS jobs.
            </p>
          </div>
          <button type="submit" className="hg-btn hg-btn-primary">
            <CheckCircleIcon size={20} animate="hover" motion="playful-elastic" sound />
            <span>Save Settings</span>
          </button>
        </form>

        <section className="hg-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Interface Appearance</h2>
          <p style={{ margin: 0, fontSize: "var(--hg-text-sm)", color: "var(--hg-text-muted)" }}>
            Choose System (automatic OS tracking), Light (Duotone Ceramic white &amp; warm surface), or Dark (layered charcoal) with flash-free startup rendering.
          </p>
          <ThemeSegmentedControl />
        </section>
      </div>
    </AppShell>
  );
}

import React, { useState } from "react";
import { SectionHeader, StatusBadge } from "@helmguard/ui";
import { AzzetEmoji, CheckCircleIcon, ShieldIcon } from "@/azzet-kit";
import { AppShell } from "@/components/AppShell";
import { SiteMap } from "@/components/SiteMap";
import { useSiteData } from "@/lib/site-data-context";

export function GeofencesPage() {
  const { site, latestLocations, saveGeofence } = useSiteData();
  const [name, setName] = useState(site?.geofence.name ?? "Main Perimeter");
  const [type, setType] = useState<"polygon" | "circle">(site?.geofence.type ?? "polygon");
  const [radiusMeters, setRadiusMeters] = useState(site?.geofence.radiusMeters ?? 180);
  const [active, setActive] = useState(site?.geofence.active ?? true);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!site) return;
    await saveGeofence({
      ...site.geofence,
      name: name.trim(),
      type,
      radiusMeters: Number(radiusMeters),
      active,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <AppShell allowedRoles={["admin"]} breadcrumb="Geofences">
      <SectionHeader
        title="Site Geofence Configuration"
        subtitle="Breaches generate site-scoped web and browser-push alerts (no SMS)."
      />

      {saved && (
        <div role="status" className="hg-card" style={{ background: "var(--hg-success-soft)", color: "var(--hg-success)", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.55rem" }}>
          <AzzetEmoji name="ship-it" size={24} trigger="mount" sound />
          <span>Site geofence updated for {site?.siteId}.</span>
        </div>
      )}

      <div className="hg-grid-command">
        <section className="hg-card-flush">
          <div className="hg-card-header">
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <ShieldIcon size={22} animate="hover" motion="playful-elastic" />
              <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>{name}</h2>
            </div>
            <StatusBadge dot tone={active ? "success" : "warning"}>{active ? "Active" : "Paused"}</StatusBadge>
          </div>
          {site && (
            <SiteMap
              geofence={{ ...site.geofence, name, type, radiusMeters, active }}
              locations={latestLocations}
              height="clamp(20rem, 46dvh, 30rem)"
            />
          )}
        </section>

        <form className="hg-card" onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          <h2 style={{ margin: 0, fontSize: "var(--hg-text-base)", fontWeight: 700 }}>Perimeter Settings</h2>
          <div>
            <label htmlFor="g-name" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Geofence Name</label>
            <input id="g-name" className="hg-input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="g-type" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Boundary Mode</label>
            <select id="g-type" className="hg-select" value={type} onChange={(e) => setType(e.target.value as "polygon" | "circle")}>
              <option value="polygon">Polygon Lot Vertices</option>
              <option value="circle">Circular Radius</option>
            </select>
          </div>
          <div>
            <label htmlFor="g-rad" style={{ display: "block", fontSize: "var(--hg-text-xs)", fontWeight: 600 }}>Circle Radius (meters)</label>
            <input id="g-rad" type="number" min={30} max={5000} className="hg-input" value={radiusMeters} onChange={(e) => setRadiusMeters(Number(e.target.value))} />
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: "0.55rem", minHeight: "44px", fontSize: "var(--hg-text-sm)", fontWeight: 500 }}>
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Enforce geofence breach alerts on incoming telemetry
          </label>
          <button type="submit" className="hg-btn hg-btn-primary">
            <CheckCircleIcon size={20} animate="hover" motion="playful-elastic" sound />
            <span>Update Site Geofence</span>
          </button>
        </form>
      </div>
    </AppShell>
  );
}

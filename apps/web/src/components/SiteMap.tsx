import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { useTheme } from "@helmguard/ui";
import type { EmergencyDoc, GeofenceConfig, LatestLocationDoc } from "@helmguard/contracts";

export interface SiteMapProps {
  geofence: GeofenceConfig;
  locations: LatestLocationDoc[];
  emergencies?: EmergencyDoc[];
  height?: string;
  showLegend?: boolean;
}

const HELMET_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5"/><path d="M14 6a6 6 0 0 1 6 6v3"/><path d="M4 15v-3a6 6 0 0 1 6-6"/><rect x="2" y="15" width="20" height="4" rx="1"/></svg>`;

export function SiteMap({
  geofence,
  locations,
  emergencies = [],
  height,
  showLegend = true,
}: SiteMapProps) {
  const { resolved } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [geofence.center.lat, geofence.center.lng],
      zoom: 16,
      zoomControl: true,
    });

    mapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
    });
    resizeObserver.observe(containerRef.current);
    const settleTimer = window.setTimeout(() => map.invalidateSize({ pan: false }), 350);

    return () => {
      window.clearTimeout(settleTimer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
    };
  }, [geofence.center.lat, geofence.center.lng]);

  // Standard free OpenStreetMap tiles (styled cleanly per light/dark theme via CSS on .leaflet-tile-pane)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    tileLayerRef.current = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }
    ).addTo(map);
  }, [resolved]);

  // Draw geofence polygon/circle and custom helmet markers, fitting both geofence & all markers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds = L.latLngBounds([]);

    if (geofence.type === "polygon" && geofence.polygon && geofence.polygon.length >= 3) {
      const latlngs = geofence.polygon.map((p) => [p.lat, p.lng] as [number, number]);
      const poly = L.polygon(latlngs, {
        color: "#ea580c",
        weight: 2.5,
        dashArray: "6 5",
        fillColor: "#f97316",
        fillOpacity: 0.16,
      }).bindPopup(`<strong>${geofence.name}</strong><br/>Authorized Site Geofence`);
      poly.addTo(group);
      bounds.extend(poly.getBounds());
    } else {
      const circle = L.circle([geofence.center.lat, geofence.center.lng], {
        radius: geofence.radiusMeters ?? 150,
        color: "#ea580c",
        weight: 2.5,
        dashArray: "6 5",
        fillColor: "#f97316",
        fillOpacity: 0.16,
      }).bindPopup(
        `<strong>${geofence.name}</strong><br/>Radius: ${geofence.radiusMeters ?? 150}m`
      );
      circle.addTo(group);
      bounds.extend([geofence.center.lat, geofence.center.lng]);
    }

    for (const loc of locations) {
      bounds.extend([loc.location.lat, loc.location.lng]);
      const hasActiveEmergency = emergencies.some(
        (e) => e.workerId === loc.workerId && e.status === "active"
      );
      const isStale = loc.healthStatus !== "online";
      const bg = hasActiveEmergency || !loc.insideGeofence
        ? "#dc2626"
        : isStale
          ? "#d97706"
          : "#16a34a";

      const shortName = (loc.workerName ?? loc.workerId).split(" ")[0];
      const badgeLabel = hasActiveEmergency
        ? shortName
        : isStale
          ? `${shortName} · Stale`
          : shortName;

      const icon = L.divIcon({
        className: "hg-leaflet-pin",
        html: `<div class="hg-pin-wrap">
          <div class="hg-pin-circle" style="background:${bg}">${HELMET_SVG}</div>
          <span class="hg-pin-label" style="${hasActiveEmergency ? "color:#dc2626;" : ""}">${badgeLabel}</span>
        </div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([loc.location.lat, loc.location.lng], { icon });
      marker.bindPopup(
        `<div style="font-family:system-ui;min-width:175px;line-height:1.45;">
          <strong>${loc.workerName ?? loc.workerId}</strong><br/>
          Helmet: <code>${loc.deviceId}</code><br/>
          Status: <strong>${loc.healthStatus.toUpperCase()}</strong><br/>
          Buckle: ${loc.buckleState.toUpperCase()} · Bat: ${loc.batteryPercent}%<br/>
          Geofence: ${loc.insideGeofence ? "Inside perimeter" : `BREACH (+${loc.distanceOutsideMeters}m)`}
        </div>`
      );
      marker.addTo(group);
    }

    if (bounds.isValid()) {
      map.fitBounds(bounds.pad(0.28), { maxZoom: 17 });
    }
  }, [geofence, locations, emergencies]);

  return (
    <div style={{ position: "relative", width: "100%" }}>
      <div
        ref={containerRef}
        className="hg-map-container"
        style={height ? { height } : undefined}
        aria-label={`Interactive site geofence and helmet map for ${geofence.name}`}
      />
      {showLegend && (
        <div className="hg-map-legend" aria-label="Map legend">
          <span className="hg-map-legend-item">
            <span className="hg-dot" style={{ background: "#dc2626" }} />
            Fall / Breach
          </span>
          <span className="hg-map-legend-item">
            <span className="hg-dot" style={{ background: "#16a34a" }} />
            Online
          </span>
          <span className="hg-map-legend-item">
            <span className="hg-dot" style={{ background: "#d97706" }} />
            Stale
          </span>
          <span className="hg-map-legend-item">
            <span
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "3px",
                border: "1.8px solid #ea580c",
                background: "rgba(249,115,22,0.18)",
                display: "inline-block",
              }}
            />
            Geofence
          </span>
        </div>
      )}
    </div>
  );
}

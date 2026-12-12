import type { GeofenceConfig, GeoPoint } from "./schemas.js";

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Ray-casting algorithm for point-in-polygon check on lat/lng coordinates.
 */
export function isPointInPolygon(
  point: { lat: number; lng: number },
  polygon: Array<{ lat: number; lng: number }>
): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;

    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegmentMeters(
  p: { lat: number; lng: number },
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  // Approximate local planar projection around point p for small construction sites
  const cosLat = Math.cos(toRadians(p.lat));
  const scaleLat = 111_320;
  const scaleLng = 111_320 * cosLat;

  const px = 0;
  const py = 0;
  const ax = (a.lng - p.lng) * scaleLng;
  const ay = (a.lat - p.lat) * scaleLat;
  const bx = (b.lng - p.lng) * scaleLng;
  const by = (b.lat - p.lat) * scaleLat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t =
    lenSq === 0
      ? 0
      : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export interface GeofenceEvaluation {
  inside: boolean;
  distanceOutsideMeters: number;
  distanceFromCenterMeters: number;
}

export function evaluateGeofence(
  point: GeoPoint,
  geofence: GeofenceConfig
): GeofenceEvaluation {
  const distanceFromCenterMeters = Math.round(
    haversineMeters(point, geofence.center)
  );

  if (!geofence.active) {
    return {
      inside: true,
      distanceOutsideMeters: 0,
      distanceFromCenterMeters,
    };
  }

  if (geofence.type === "polygon" && geofence.polygon && geofence.polygon.length >= 3) {
    const inside = isPointInPolygon(point, geofence.polygon);
    if (inside) {
      return {
        inside: true,
        distanceOutsideMeters: 0,
        distanceFromCenterMeters,
      };
    }
    let minEdgeDist = Infinity;
    const pts = geofence.polygon;
    for (let i = 0; i < pts.length; i++) {
      const next = (i + 1) % pts.length;
      const d = pointToSegmentMeters(point, pts[i], pts[next]);
      if (d < minEdgeDist) minEdgeDist = d;
    }
    return {
      inside: false,
      distanceOutsideMeters: Math.round(minEdgeDist),
      distanceFromCenterMeters,
    };
  }

  const radius = geofence.radiusMeters ?? 150;
  const inside = distanceFromCenterMeters <= radius;
  return {
    inside,
    distanceOutsideMeters: inside ? 0 : Math.round(distanceFromCenterMeters - radius),
    distanceFromCenterMeters,
  };
}

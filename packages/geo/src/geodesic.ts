import {
  EARTH_MEAN_RADIUS_METERS,
  normalizeLongitude,
  validateGeoPosition,
} from './coordinates.js';
import type { GeoPosition } from './types.js';

interface Vector3 {
  x: number;
  y: number;
  z: number;
}

function toUnitVector(position: GeoPosition): Vector3 {
  validateGeoPosition(position);
  const lat = (position.lat * Math.PI) / 180;
  const lng = (position.lng * Math.PI) / 180;
  return { x: Math.cos(lat) * Math.sin(lng), y: Math.sin(lat), z: Math.cos(lat) * Math.cos(lng) };
}

function toPosition(vector: Vector3): GeoPosition {
  const length = Math.hypot(vector.x, vector.y, vector.z);
  return {
    lat: (Math.asin(Math.min(1, Math.max(-1, vector.y / length))) * 180) / Math.PI,
    lng: normalizeLongitude((Math.atan2(vector.x, vector.z) * 180) / Math.PI),
  };
}

export function haversineDistance(
  a: GeoPosition,
  b: GeoPosition,
  radiusMeters = EARTH_MEAN_RADIUS_METERS,
): number {
  validateGeoPosition(a);
  validateGeoPosition(b);
  if (!Number.isFinite(radiusMeters) || radiusMeters <= 0)
    throw new RangeError('Radius must be positive and finite.');
  const rad = Math.PI / 180;
  const lat1 = a.lat * rad;
  const lat2 = b.lat * rad;
  const deltaLat = (b.lat - a.lat) * rad;
  const deltaLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
  return 2 * radiusMeters * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Spherical linear interpolation. Uses a deterministic fallback for near-antipodal points. */
export function interpolateGreatCircle(
  a: GeoPosition,
  b: GeoPosition,
  segments = 64,
): GeoPosition[] {
  validateGeoPosition(a);
  validateGeoPosition(b);
  if (!Number.isInteger(segments) || segments < 1 || segments > 100_000)
    throw new RangeError('segments must be an integer from 1 to 100000.');
  const start = toUnitVector(a);
  const end = toUnitVector(b);
  const dot = Math.min(1, Math.max(-1, start.x * end.x + start.y * end.y + start.z * end.z));
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);
  const points: GeoPosition[] = [];

  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments;
    if (omega < 1e-8) {
      points.push(
        toPosition({
          x: start.x + (end.x - start.x) * t,
          y: start.y + (end.y - start.y) * t,
          z: start.z + (end.z - start.z) * t,
        }),
      );
      continue;
    }
    if (Math.abs(sinOmega) < 1e-8) {
      // Antipodal points have infinitely many shortest paths; choose a stable orthogonal axis.
      const axis = Math.abs(start.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
      const cross = {
        x: start.y * axis.z - start.z * axis.y,
        y: start.z * axis.x - start.x * axis.z,
        z: start.x * axis.y - start.y * axis.x,
      };
      const norm = Math.hypot(cross.x, cross.y, cross.z);
      const unit = { x: cross.x / norm, y: cross.y / norm, z: cross.z / norm };
      const angle = Math.PI * t;
      points.push(
        toPosition({
          x: start.x * Math.cos(angle) + unit.x * Math.sin(angle),
          y: start.y * Math.cos(angle) + unit.y * Math.sin(angle),
          z: start.z * Math.cos(angle) + unit.z * Math.sin(angle),
        }),
      );
      continue;
    }
    const left = Math.sin((1 - t) * omega) / sinOmega;
    const right = Math.sin(t * omega) / sinOmega;
    points.push(
      toPosition({
        x: left * start.x + right * end.x,
        y: left * start.y + right * end.y,
        z: left * start.z + right * end.z,
      }),
    );
  }
  points[0] = { lat: a.lat, lng: a.lng };
  points[points.length - 1] = { lat: b.lat, lng: b.lng };
  return points;
}

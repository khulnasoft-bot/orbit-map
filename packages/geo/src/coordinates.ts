import type { Cartesian3, GeoPosition } from './types.js';

export const EARTH_MEAN_RADIUS_METERS = 6_371_008.8;

export function validateGeoPosition(position: GeoPosition): void {
  if (!Number.isFinite(position.lat) || position.lat < -90 || position.lat > 90) {
    throw new RangeError(
      `Latitude must be finite and between -90 and 90 degrees; received ${position.lat}.`,
    );
  }
  if (!Number.isFinite(position.lng) || position.lng < -180 || position.lng > 180) {
    throw new RangeError(
      `Longitude must be finite and between -180 and 180 degrees; received ${position.lng}.`,
    );
  }
  if (position.altitude !== undefined && !Number.isFinite(position.altitude)) {
    throw new RangeError('Altitude must be a finite number when provided.');
  }
}

export function normalizeLongitude(longitude: number): number {
  if (!Number.isFinite(longitude)) throw new RangeError('Longitude must be finite.');
  const normalized = ((((longitude + 180) % 360) + 360) % 360) - 180;
  return Object.is(normalized, -0) ? 0 : normalized;
}

/** Converts geographic degrees to a Cartesian vector on a sphere. Radius is in the caller's units. */
export function geoToCartesian(position: GeoPosition, radius = 1): Cartesian3 {
  validateGeoPosition(position);
  if (!Number.isFinite(radius) || radius <= 0)
    throw new RangeError('Radius must be a positive finite number.');
  const lat = (position.lat * Math.PI) / 180;
  const lng = (position.lng * Math.PI) / 180;
  const r = radius + ((position.altitude ?? 0) / EARTH_MEAN_RADIUS_METERS) * radius;
  return {
    x: r * Math.cos(lat) * Math.sin(lng),
    y: r * Math.sin(lat),
    z: r * Math.cos(lat) * Math.cos(lng),
  };
}

export function cartesianToGeo(vector: Cartesian3): GeoPosition {
  const radius = Math.hypot(vector.x, vector.y, vector.z);
  if (!Number.isFinite(radius) || radius === 0)
    throw new RangeError('Cannot convert a zero or invalid Cartesian vector.');
  const lat = (Math.asin(Math.min(1, Math.max(-1, vector.y / radius))) * 180) / Math.PI;
  const lng = (Math.atan2(vector.x, vector.z) * 180) / Math.PI;
  return { lat, lng: normalizeLongitude(lng) };
}

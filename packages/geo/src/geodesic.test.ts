import { describe, expect, it } from 'vitest';
import { EARTH_MEAN_RADIUS_METERS, haversineDistance, interpolateGreatCircle } from './index.js';

describe('spherical geodesics', () => {
  it('returns a zero distance for identical positions', () => {
    expect(haversineDistance({ lat: 0, lng: 0 }, { lat: 0, lng: 0 })).toBe(0);
  });

  it('computes half-circumference distance for antipodal points', () => {
    const dist = haversineDistance({ lat: 0, lng: 0 }, { lat: 0, lng: 180 });
    expect(dist).toBeCloseTo(Math.PI * EARTH_MEAN_RADIUS_METERS, 3);
  });

  it('samples a route with both endpoints', () => {
    const points = interpolateGreatCircle({ lat: 0, lng: 0 }, { lat: 0, lng: 90 }, 8);
    expect(points).toHaveLength(9);
    expect(points[0]).toEqual({ lat: 0, lng: 0 });
    expect(points.at(-1)).toEqual({ lat: 0, lng: 90 });
  });

  it('crosses the dateline via the shortest path', () => {
    const points = interpolateGreatCircle({ lat: 0, lng: 175 }, { lat: 0, lng: -175 }, 4);
    expect(points).toHaveLength(5);
    const midpoint = points[2];
    expect(midpoint).toBeDefined();
    expect(Math.abs(midpoint?.lng ?? 0)).toBeCloseTo(180, 6);
  });

  it('handles coincident, near-equal, and antipodal points deterministically', () => {
    const coincident = interpolateGreatCircle(
      { lat: 23.8, lng: 90.4 },
      { lat: 23.8, lng: 90.4 },
      4,
    );
    expect(coincident).toHaveLength(5);
    expect(coincident.every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))).toBe(true);

    const nearEqual = interpolateGreatCircle({ lat: 10, lng: 20 }, { lat: 10 + 1e-10, lng: 20 }, 4);
    expect(nearEqual).toHaveLength(5);
    expect(nearEqual[2]?.lat).toBeCloseTo(10, 6);

    const antipodalEq = interpolateGreatCircle({ lat: 0, lng: 0 }, { lat: 0, lng: 180 }, 8);
    expect(antipodalEq).toHaveLength(9);
    expect(antipodalEq.every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))).toBe(true);

    const antipodalPoles = interpolateGreatCircle({ lat: 90, lng: 0 }, { lat: -90, lng: 0 }, 8);
    expect(antipodalPoles).toHaveLength(9);
    expect(antipodalPoles[4]?.lat).toBeCloseTo(0, 6);
  });

  it('rejects a non-positive segment count or invalid radius', () => {
    expect(() => interpolateGreatCircle({ lat: 0, lng: 0 }, { lat: 1, lng: 1 }, 0)).toThrow(
      RangeError,
    );
    expect(() => haversineDistance({ lat: 0, lng: 0 }, { lat: 1, lng: 1 }, -10)).toThrow(
      RangeError,
    );
  });
});

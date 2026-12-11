import { describe, expect, it } from 'vitest';
import { haversineDistance, interpolateGreatCircle } from './index.js';

describe('spherical geodesics', () => {
  it('returns a zero distance for identical positions', () => {
    expect(haversineDistance({ lat: 0, lng: 0 }, { lat: 0, lng: 0 })).toBe(0);
  });
  it('samples a route with both endpoints', () => {
    const points = interpolateGreatCircle({ lat: 0, lng: 0 }, { lat: 0, lng: 90 }, 8);
    expect(points).toHaveLength(9);
    expect(points[0]).toEqual({ lat: 0, lng: 0 });
    expect(points.at(-1)).toEqual({ lat: 0, lng: 90 });
  });
  it('rejects a non-positive segment count', () => {
    expect(() => interpolateGreatCircle({ lat: 0, lng: 0 }, { lat: 1, lng: 1 }, 0)).toThrow(RangeError);
  });
});

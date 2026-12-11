import { describe, expect, it } from 'vitest';
import { cartesianToGeo, geoToCartesian, normalizeLongitude, validateGeoPosition } from './index.js';

describe('geographic coordinate conversion', () => {
  it('maps the origin to the positive z axis', () => {
    expect(geoToCartesian({ lat: 0, lng: 0 })).toEqual({ x: 0, y: 0, z: 1 });
  });
  it('round trips a non-trivial coordinate', () => {
    const input = { lat: 23.685, lng: 90.3563 };
    const result = cartesianToGeo(geoToCartesian(input));
    expect(result.lat).toBeCloseTo(input.lat, 8);
    expect(result.lng).toBeCloseTo(input.lng, 8);
  });
  it('normalizes longitude across the dateline', () => {
    expect(normalizeLongitude(181)).toBe(-179);
    expect(normalizeLongitude(-181)).toBe(179);
  });
  it('rejects invalid latitude', () => {
    expect(() => validateGeoPosition({ lat: 91, lng: 0 })).toThrow(RangeError);
  });
});

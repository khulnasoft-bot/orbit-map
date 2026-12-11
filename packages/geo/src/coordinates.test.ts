import { describe, expect, it } from 'vitest';
import {
  EARTH_MEAN_RADIUS_METERS,
  cartesianToGeo,
  geoToCartesian,
  normalizeLongitude,
  validateGeoPosition,
} from './index.js';

describe('geographic coordinate conversion', () => {
  it('maps the origin to the positive z axis', () => {
    expect(geoToCartesian({ lat: 0, lng: 0 })).toEqual({ x: 0, y: 0, z: 1 });
  });

  it('maps poles accurately and round-trips polar coordinates', () => {
    const north = geoToCartesian({ lat: 90, lng: 0 });
    expect(north.x).toBeCloseTo(0, 12);
    expect(north.y).toBeCloseTo(1, 12);
    expect(north.z).toBeCloseTo(0, 12);
    expect(cartesianToGeo(north).lat).toBeCloseTo(90, 8);

    const south = geoToCartesian({ lat: -90, lng: 0 });
    expect(south.y).toBeCloseTo(-1, 12);
    expect(cartesianToGeo(south).lat).toBeCloseTo(-90, 8);
  });

  it('scales altitude relative to EARTH_MEAN_RADIUS_METERS', () => {
    const elevated = geoToCartesian({ lat: 0, lng: 0, altitude: EARTH_MEAN_RADIUS_METERS }, 1);
    expect(elevated.z).toBeCloseTo(2, 10);
  });

  it('round trips a non-trivial coordinate', () => {
    const input = { lat: 23.685, lng: 90.3563 };
    const result = cartesianToGeo(geoToCartesian(input));
    expect(result.lat).toBeCloseTo(input.lat, 8);
    expect(result.lng).toBeCloseTo(input.lng, 8);
  });

  it('normalizes longitude across the dateline and -0', () => {
    expect(normalizeLongitude(181)).toBe(-179);
    expect(normalizeLongitude(-181)).toBe(179);
    expect(normalizeLongitude(180)).toBe(-180);
    expect(normalizeLongitude(-180)).toBe(-180);
    expect(Object.is(normalizeLongitude(-0), 0)).toBe(true);
  });

  it('rejects invalid coordinates, altitudes, and radii', () => {
    expect(() => validateGeoPosition({ lat: 91, lng: 0 })).toThrow(RangeError);
    expect(() => validateGeoPosition({ lat: Number.NaN, lng: 0 })).toThrow(RangeError);
    expect(() => validateGeoPosition({ lat: 0, lng: -181 })).toThrow(RangeError);
    expect(() =>
      validateGeoPosition({ lat: 0, lng: 0, altitude: Number.POSITIVE_INFINITY }),
    ).toThrow(RangeError);
    expect(() => geoToCartesian({ lat: 0, lng: 0 }, 0)).toThrow(RangeError);
    expect(() => cartesianToGeo({ x: 0, y: 0, z: 0 })).toThrow(RangeError);
  });
});

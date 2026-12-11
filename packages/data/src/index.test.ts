import { describe, expect, it } from 'vitest';
import { parseGeoJSON, validateDatasetManifest } from './index.js';

describe('GeoJSON parsing', () => {
  it('accepts a valid point collection', () => {
    const parsed = parseGeoJSON({ type: 'FeatureCollection', features: [
      { type: 'Feature', id: 'one', geometry: { type: 'Point', coordinates: [90, 23] }, properties: { name: 'Fixture' } },
    ] });
    expect(parsed.features).toHaveLength(1);
  });
  it('rejects invalid coordinate bounds', () => {
    expect(() => parseGeoJSON({ type: 'FeatureCollection', features: [
      { type: 'Feature', geometry: { type: 'Point', coordinates: [200, 0] }, properties: null },
    ] })).toThrow(/invalid or unsupported geometry/);
  });
});

describe('dataset manifest', () => {
  it('rejects manifests without attribution', () => {
    expect(() => validateDatasetManifest({ id: 'x', version: '1', schemaVersion: '1', generatedAt: '2026-01-01', sourceUrls: [], license: 'MIT', dataKind: 'synthetic' })).toThrow(/attribution/);
  });
});

import { describe, expect, it } from 'vitest';
import { parseGeoJSON, validateDatasetManifest } from './index.js';

describe('GeoJSON parsing', () => {
  it('accepts all supported GeoJSON geometry types and null geometry', () => {
    const parsed = parseGeoJSON({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'pt',
          geometry: { type: 'Point', coordinates: [90, 23] },
          properties: { name: 'Point' },
        },
        {
          type: 'Feature',
          id: 'mpt',
          geometry: {
            type: 'MultiPoint',
            coordinates: [
              [0, 0],
              [1, 1],
            ],
          },
          properties: null,
        },
        {
          type: 'Feature',
          id: 'ls',
          geometry: {
            type: 'LineString',
            coordinates: [
              [0, 0],
              [10, 10],
            ],
          },
          properties: {},
        },
        {
          type: 'Feature',
          id: 'mls',
          geometry: {
            type: 'MultiLineString',
            coordinates: [
              [
                [0, 0],
                [1, 1],
              ],
            ],
          },
          properties: {},
        },
        {
          type: 'Feature',
          id: 'pg',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [0, 0],
                [0, 1],
                [1, 1],
                [0, 0],
              ],
            ],
          },
          properties: {},
        },
        {
          type: 'Feature',
          id: 'mpg',
          geometry: {
            type: 'MultiPolygon',
            coordinates: [
              [
                [
                  [0, 0],
                  [0, 1],
                  [1, 1],
                  [0, 0],
                ],
              ],
            ],
          },
          properties: {},
        },
        {
          type: 'Feature',
          id: 'gc',
          geometry: {
            type: 'GeometryCollection',
            geometries: [{ type: 'Point', coordinates: [5, 5] }],
          },
          properties: {},
        },
        { type: 'Feature', id: 'empty', geometry: null, properties: null },
      ],
    });
    expect(parsed.features).toHaveLength(8);
  });

  it('rejects invalid coordinate bounds and oversized inputs', () => {
    expect(() =>
      parseGeoJSON({
        type: 'FeatureCollection',
        features: [
          { type: 'Feature', geometry: { type: 'Point', coordinates: [200, 0] }, properties: null },
        ],
      }),
    ).toThrow(/invalid or unsupported geometry/);

    expect(() =>
      parseGeoJSON('{"type":"FeatureCollection","features":[]}', { maxBytes: 10 }),
    ).toThrow(/exceeds maximum/);
  });

  it('aborts cleanly when signal is already aborted', () => {
    const controller = new AbortController();
    controller.abort(new Error('Cancelled by user'));
    expect(() =>
      parseGeoJSON('{"type":"FeatureCollection","features":[]}', { signal: controller.signal }),
    ).toThrow('Cancelled by user');
  });
});

describe('dataset manifest', () => {
  it('accepts valid synthetic manifests and rejects missing attribution or unsafe URLs', () => {
    expect(() =>
      validateDatasetManifest({
        id: 'orbit-map.synthetic-network',
        version: '0.1.0',
        schemaVersion: '1.0.0',
        generatedAt: '2026-12-11T00:00:00.000Z',
        sourceUrls: ['https://example.org/dataset.json'],
        license: 'CC0-1.0',
        attribution: 'Synthetic demo fixture.',
        dataKind: 'synthetic',
      }),
    ).not.toThrow();

    expect(() =>
      validateDatasetManifest({
        id: 'x',
        version: '1',
        schemaVersion: '1',
        generatedAt: '2026-01-01',
        sourceUrls: [],
        license: 'MIT',
        dataKind: 'synthetic',
      }),
    ).toThrow(/attribution/);

    expect(() =>
      validateDatasetManifest({
        id: 'x',
        version: '1',
        schemaVersion: '1',
        generatedAt: '2026-01-01',
        sourceUrls: ['javascript:alert(1)'],
        license: 'MIT',
        attribution: 'Fixture',
        dataKind: 'synthetic',
      }),
    ).toThrow(/sourceUrls/);
  });
});

import { describe, expect, it } from 'vitest';
import { handleDataWorkerMessage, parseGeoJSONAsync } from './index.js';

describe('cancellable & worker-compatible data parsing', () => {
  it('parses large collections across async chunks without blocking', async () => {
    const features = Array.from({ length: 12 }, (_, idx) => ({
      type: 'Feature',
      id: `pt-${idx}`,
      geometry: { type: 'Point', coordinates: [idx * 5, idx] },
      properties: { idx },
    }));
    const result = await parseGeoJSONAsync(
      JSON.stringify({ type: 'FeatureCollection', features }),
      { chunkSize: 4 },
    );
    expect(result.features).toHaveLength(12);
    expect(result.features[11]?.id).toBe('pt-11');
  });

  it('aborts cleanly mid-stream when AbortController signals cancellation', async () => {
    const features = Array.from({ length: 20 }, (_, idx) => ({
      type: 'Feature',
      id: `pt-${idx}`,
      geometry: { type: 'Point', coordinates: [0, 0] },
      properties: null,
    }));
    const controller = new AbortController();
    const promise = parseGeoJSONAsync(
      { type: 'FeatureCollection', features },
      { chunkSize: 5, signal: controller.signal },
    );
    controller.abort(new Error('Cancelled by user'));
    await expect(promise).rejects.toThrow(/Cancelled by user/);
  });

  it('enforces maxBytes and handles worker request/response messages cleanly', async () => {
    await expect(
      parseGeoJSONAsync('{"type":"FeatureCollection","features":[]}', { maxBytes: 10 }),
    ).rejects.toThrow(/exceeds maximum allowed limit/);

    const okRes = handleDataWorkerMessage({
      id: 'req-1',
      kind: 'parseGeoJSON',
      payload: {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            id: 'f1',
            geometry: { type: 'Point', coordinates: [90, 23] },
            properties: null,
          },
        ],
      },
    });
    expect(okRes.ok).toBe(true);

    const errRes = handleDataWorkerMessage({
      id: 'req-2',
      kind: 'validateManifest',
      payload: { id: '' },
    });
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) {
      expect(errRes.error).toMatch(/required/);
    }
  });
});

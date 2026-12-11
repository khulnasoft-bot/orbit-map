import { describe, expect, it } from 'vitest';
import { createDatasetSnapshot, diffDatasetSnapshots, type DatasetManifest } from './index.js';

const manifest: DatasetManifest = {
  id: 'orbit-map.synthetic-network',
  version: '0.1.0',
  schemaVersion: '1.0.0',
  generatedAt: '2026-12-11T00:00:00.000Z',
  sourceUrls: [],
  license: 'CC0-1.0',
  attribution: 'Synthetic test fixture.',
  dataKind: 'synthetic',
};

describe('dataset snapshot and diff', () => {
  it('produces identical digests regardless of input record ordering', () => {
    const snapA = createDatasetSnapshot(manifest, [
      { id: 'b', lat: 1, lng: 2 },
      { id: 'a', lng: 4, lat: 3 },
    ]);
    const snapB = createDatasetSnapshot(manifest, [
      { id: 'a', lat: 3, lng: 4 },
      { id: 'b', lat: 1, lng: 2 },
    ]);
    expect(snapA.digest).toBe(snapB.digest);
    expect(diffDatasetSnapshots(snapA, snapB).digestChanged).toBe(false);
  });

  it('computes added, removed, modified, and unchanged record diffs', () => {
    const v1 = createDatasetSnapshot(manifest, [
      { id: 'keep', value: 1 },
      { id: 'edit', value: 'old' },
      { id: 'drop', value: true },
    ]);
    const v2 = createDatasetSnapshot({ ...manifest, version: '0.2.0' }, [
      { id: 'keep', value: 1 },
      { id: 'edit', value: 'new' },
      { id: 'add', value: 42 },
    ]);
    expect(diffDatasetSnapshots(v1, v2)).toEqual({
      addedIds: ['add'],
      removedIds: ['drop'],
      modifiedIds: ['edit'],
      unchangedCount: 1,
      digestChanged: true,
    });
  });

  it('rejects duplicate record ids', () => {
    expect(() => createDatasetSnapshot(manifest, [{ id: 'dup' }, { id: 'dup' }])).toThrow(
      /Duplicate/,
    );
  });
});

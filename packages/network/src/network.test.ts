import { describe, expect, it } from 'vitest';
import { getConnectedNodeIds, validateNetworkDataset } from './index.js';
import type { NetworkDataset } from './model.js';

const dataset: NetworkDataset = {
  nodes: [
    { id: 'a', type: 'pop', name: 'Alpha', position: { lat: 0, lng: 0 } },
    { id: 'b', type: 'data-center', name: 'Beta', position: { lat: 1, lng: 1 } },
  ],
  connections: [{ id: 'ab', type: 'backbone', source: 'a', target: 'b' }],
};

describe('network topology', () => {
  it('validates and traverses a simple graph', () => {
    expect(() => validateNetworkDataset(dataset)).not.toThrow();
    expect(getConnectedNodeIds(dataset, 'a')).toEqual(['b']);
  });
  it('requires route geometry for submarine cables', () => {
    const invalid = { ...dataset, connections: [{ id: 'cable', type: 'submarine' as const, source: 'a', target: 'b' }] };
    expect(() => validateNetworkDataset(invalid)).toThrow(/requires supplied route geometry/);
  });
  it('rejects references to missing nodes', () => {
    const invalid = { ...dataset, connections: [{ id: 'bad', type: 'backbone' as const, source: 'a', target: 'missing' }] };
    expect(() => validateNetworkDataset(invalid)).toThrow(/missing target node/);
  });
});

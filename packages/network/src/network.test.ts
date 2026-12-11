import { describe, expect, it } from 'vitest';
import {
  getConnectedNodeIds,
  getConnectedSubgraph,
  getNodeConnections,
  NetworkLayer,
  searchNetworkFeatures,
  validateNetworkDataset,
} from './index.js';
import type { NetworkDataset } from './model.js';

const dataset: NetworkDataset = {
  nodes: [
    { id: 'a', type: 'pop', name: 'Alpha POP', countryCode: 'BD', position: { lat: 0, lng: 0 } },
    {
      id: 'b',
      type: 'data-center',
      name: 'Beta Facility',
      countryCode: 'SG',
      position: { lat: 1, lng: 1 },
    },
    {
      id: 'c',
      type: 'landing-point',
      name: 'Gamma Landing',
      countryCode: 'DE',
      position: { lat: 2, lng: 2 },
    },
  ],
  connections: [
    { id: 'ab', type: 'backbone', source: 'a', target: 'b' },
    {
      id: 'bc',
      type: 'submarine',
      source: 'b',
      target: 'c',
      geometry: [
        { lat: 1, lng: 1 },
        { lat: 2, lng: 2 },
      ],
    },
  ],
};

describe('network topology', () => {
  it('validates and traverses 1-hop and multi-hop subgraphs', () => {
    expect(() => validateNetworkDataset(dataset)).not.toThrow();
    expect(getConnectedNodeIds(dataset, 'a')).toEqual(['b']);
    expect(getNodeConnections(dataset, 'b').map((e) => e.id)).toEqual(['ab', 'bc']);

    const oneHop = getConnectedSubgraph(dataset, 'a', 1);
    expect([...oneHop.nodeIds]).toEqual(['a', 'b']);
    expect([...oneHop.connectionIds]).toEqual(['ab']);

    const twoHop = getConnectedSubgraph(dataset, 'a', 2);
    expect([...twoHop.nodeIds]).toEqual(['a', 'b', 'c']);
    expect([...twoHop.connectionIds]).toEqual(['ab', 'bc']);
  });

  it('searches nodes and connections across ids, names, and metadata', () => {
    expect(searchNetworkFeatures(dataset, 'gamma').nodes.map((n) => n.id)).toEqual(['c']);
    expect(searchNetworkFeatures(dataset, 'submarine').connections.map((c) => c.id)).toEqual([
      'bc',
    ]);
  });

  it('requires route geometry for submarine cables and rejects missing nodes', () => {
    const invalidCable = {
      ...dataset,
      connections: [{ id: 'cable', type: 'submarine' as const, source: 'a', target: 'b' }],
    };
    expect(() => validateNetworkDataset(invalidCable)).toThrow(/requires supplied route geometry/);

    const missingNode = {
      ...dataset,
      connections: [{ id: 'bad', type: 'backbone' as const, source: 'a', target: 'missing' }],
    };
    expect(() => validateNetworkDataset(missingNode)).toThrow(/missing target node/);
  });

  it('mounts, toggles all sublayers, highlights selected features, and unmounts cleanly', () => {
    const objects: Array<{ visible: boolean }> = [];
    const context = {
      addObject: (obj: unknown) => {
        objects.push(obj as { visible: boolean });
      },
      removeObject: (obj: unknown) => {
        const index = objects.indexOf(obj as { visible: boolean });
        if (index >= 0) objects.splice(index, 1);
      },
    };
    const layer = new NetworkLayer({ id: 'net', data: dataset });
    layer.mount(context);
    expect(objects).toHaveLength(3);

    layer.setVisible(false);
    expect(objects.every((obj) => obj.visible === false)).toBe(true);
    layer.setVisible(true);
    expect(objects.every((obj) => obj.visible === true)).toBe(true);

    layer.setSelectedFeature('a');
    expect(layer.getSelectedFeatureId()).toBe('a');
    layer.setSelectedFeature(null);
    expect(layer.getSelectedFeatureId()).toBeNull();

    const farLod = layer.applyLodForDistance(5.5);
    expect(layer.getCurrentLod()).toEqual(farLod);
    expect(layer.applyLodForDistance(5.0)).toBe(farLod);
    const closeLod = layer.applyLodForDistance(1.6);
    expect(closeLod.arcSegments).toBeGreaterThan(farLod.arcSegments);

    layer.unmount(context);
    layer.dispose();
    expect(objects).toHaveLength(0);
  });
});

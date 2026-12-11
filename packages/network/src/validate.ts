import { validateGeoPosition } from '@orbit-map/geo';
import type { NetworkDataset } from './model.js';

export function validateNetworkDataset(dataset: NetworkDataset): void {
  const nodeIds = new Set<string>();
  for (const node of dataset.nodes) {
    if (!node.id.trim()) throw new TypeError('Network node id must not be empty.');
    if (nodeIds.has(node.id)) throw new TypeError(`Duplicate network node id: ${node.id}`);
    nodeIds.add(node.id);
    validateGeoPosition(node.position);
  }
  const edgeIds = new Set<string>();
  for (const edge of dataset.connections) {
    if (!edge.id.trim()) throw new TypeError('Network connection id must not be empty.');
    if (edgeIds.has(edge.id)) throw new TypeError(`Duplicate network connection id: ${edge.id}`);
    edgeIds.add(edge.id);
    if (!nodeIds.has(edge.source)) throw new TypeError(`Connection '${edge.id}' references missing source node '${edge.source}'.`);
    if (!nodeIds.has(edge.target)) throw new TypeError(`Connection '${edge.id}' references missing target node '${edge.target}'.`);
    edge.geometry?.forEach(validateGeoPosition);
    if (edge.type === 'submarine' && (!edge.geometry || edge.geometry.length < 2)) {
      throw new TypeError(`Submarine connection '${edge.id}' requires supplied route geometry; endpoint-only arcs are not physical cable paths.`);
    }
    if (edge.capacityMbps !== undefined && (!Number.isFinite(edge.capacityMbps) || edge.capacityMbps < 0)) {
      throw new RangeError(`Connection '${edge.id}' capacityMbps must be a non-negative finite number.`);
    }
  }
}

export function getConnectedNodeIds(dataset: NetworkDataset, nodeId: string): string[] {
  if (!dataset.nodes.some((node) => node.id === nodeId)) throw new Error(`Unknown network node: ${nodeId}`);
  const result = new Set<string>();
  for (const edge of dataset.connections) {
    if (edge.source === nodeId) result.add(edge.target);
    if (edge.target === nodeId) result.add(edge.source);
  }
  return [...result];
}

import { validateGeoPosition } from '@orbit-map/geo';
import type { NetworkConnection, NetworkDataset, NetworkNode } from './model.js';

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
    if (!nodeIds.has(edge.source))
      throw new TypeError(
        `Connection '${edge.id}' references missing source node '${edge.source}'.`,
      );
    if (!nodeIds.has(edge.target))
      throw new TypeError(
        `Connection '${edge.id}' references missing target node '${edge.target}'.`,
      );
    edge.geometry?.forEach(validateGeoPosition);
    if (edge.type === 'submarine' && (!edge.geometry || edge.geometry.length < 2)) {
      throw new TypeError(
        `Submarine connection '${edge.id}' requires supplied route geometry; endpoint-only arcs are not physical cable paths.`,
      );
    }
    if (
      edge.capacityMbps !== undefined &&
      (!Number.isFinite(edge.capacityMbps) || edge.capacityMbps < 0)
    ) {
      throw new RangeError(
        `Connection '${edge.id}' capacityMbps must be a non-negative finite number.`,
      );
    }
  }
}

export function getConnectedNodeIds(dataset: NetworkDataset, nodeId: string): string[] {
  if (!dataset.nodes.some((node) => node.id === nodeId))
    throw new Error(`Unknown network node: ${nodeId}`);
  const result = new Set<string>();
  for (const edge of dataset.connections) {
    if (edge.source === nodeId) result.add(edge.target);
    if (edge.target === nodeId) result.add(edge.source);
  }
  return [...result];
}

export function getNodeConnections(dataset: NetworkDataset, nodeId: string): NetworkConnection[] {
  if (!dataset.nodes.some((node) => node.id === nodeId))
    throw new Error(`Unknown network node: ${nodeId}`);
  return dataset.connections.filter((edge) => edge.source === nodeId || edge.target === nodeId);
}

export interface ConnectedSubgraph {
  readonly nodeIds: ReadonlySet<string>;
  readonly connectionIds: ReadonlySet<string>;
}

export function getConnectedSubgraph(
  dataset: NetworkDataset,
  nodeId: string,
  maxHops = 1,
): ConnectedSubgraph {
  if (!dataset.nodes.some((node) => node.id === nodeId))
    throw new Error(`Unknown network node: ${nodeId}`);
  if (!Number.isInteger(maxHops) || maxHops < 0) {
    throw new RangeError('maxHops must be a non-negative integer.');
  }

  const visitedNodes = new Set<string>([nodeId]);
  const visitedConnections = new Set<string>();
  let frontier = [nodeId];

  for (let hop = 0; hop < maxHops && frontier.length > 0; hop += 1) {
    const nextFrontier: string[] = [];
    for (const current of frontier) {
      for (const edge of dataset.connections) {
        if (edge.source !== current && edge.target !== current) continue;
        visitedConnections.add(edge.id);
        const neighbor = edge.source === current ? edge.target : edge.source;
        if (!visitedNodes.has(neighbor)) {
          visitedNodes.add(neighbor);
          nextFrontier.push(neighbor);
        }
      }
    }
    frontier = nextFrontier;
  }

  return { nodeIds: visitedNodes, connectionIds: visitedConnections };
}

export function searchNetworkFeatures(
  dataset: NetworkDataset,
  query: string,
): { readonly nodes: readonly NetworkNode[]; readonly connections: readonly NetworkConnection[] } {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return { nodes: dataset.nodes, connections: dataset.connections };
  }
  const nodes = dataset.nodes.filter(
    (node) =>
      node.id.toLowerCase().includes(normalized) ||
      node.name.toLowerCase().includes(normalized) ||
      node.type.toLowerCase().includes(normalized) ||
      (node.countryCode?.toLowerCase().includes(normalized) ?? false) ||
      (node.operator?.toLowerCase().includes(normalized) ?? false),
  );
  const connections = dataset.connections.filter(
    (edge) =>
      edge.id.toLowerCase().includes(normalized) ||
      edge.type.toLowerCase().includes(normalized) ||
      edge.source.toLowerCase().includes(normalized) ||
      edge.target.toLowerCase().includes(normalized),
  );
  return { nodes, connections };
}

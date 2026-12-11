import { haversineDistance } from '@orbit-map/geo';
import {
  CONNECTION_TYPE_COLORS,
  getNodeConnections,
  type NetworkConnection,
  type NetworkConnectionType,
  type NetworkDataset,
  type NetworkNode,
} from '@orbit-map/network';

/** Approximate speed of light in single-mode optical fiber (~200,000 km/s = 200 km/ms). */
const FIBER_SPEED_KM_PER_MS = 200;

const LINK_OVERHEAD_MS: Readonly<Record<NetworkConnectionType, number>> = {
  peering: 0.8,
  terrestrial: 1.5,
  backbone: 2.2,
  submarine: 3.0,
};

export interface LinkLatencyMetric {
  readonly connectionId: string;
  readonly connectionType: NetworkConnectionType;
  readonly peerId: string;
  readonly peerName: string;
  readonly peerLabel: string;
  readonly distanceKm: number;
  readonly propagationRttMs: number;
  readonly overheadMs: number;
  readonly estimatedRttMs: number;
  readonly oneWayMs: number;
  readonly status: NonNullable<NetworkConnection['status']>;
  readonly source: 'metadata' | 'estimated';
  readonly color: string;
}

export interface LatencySummary {
  readonly count: number;
  readonly minMs: number;
  readonly avgMs: number;
  readonly maxMs: number;
  readonly allEstimated: boolean;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatPeerLabel(name: string, maxLength = 15): string {
  const cleaned = name.replace(/\s*\((synthetic|illustrative)\)\s*/gi, '').trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

function readMetadataLatencyMs(edge: NetworkConnection): number | null {
  const raw = edge.metadata?.latencyMs ?? edge.metadata?.rttMs;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return round1(raw);
  }
  return null;
}

export function computeConnectionDistanceKm(
  edge: NetworkConnection,
  sourceNode: NetworkNode,
  targetNode: NetworkNode,
): number {
  const path =
    edge.geometry && edge.geometry.length >= 2
      ? edge.geometry
      : [sourceNode.position, targetNode.position];
  let meters = 0;
  for (let index = 1; index < path.length; index += 1) {
    const prev = path[index - 1]!;
    const next = path[index]!;
    meters += haversineDistance(prev, next);
  }
  return round1(meters / 1000);
}

export function computeNodeLatencyMetrics(
  dataset: NetworkDataset,
  nodeId: string,
): LinkLatencyMetric[] {
  const nodeMap = new Map<string, NetworkNode>(dataset.nodes.map((node) => [node.id, node]));
  const connections = getNodeConnections(dataset, nodeId);

  const metrics: LinkLatencyMetric[] = [];
  for (const edge of connections) {
    const sourceNode = nodeMap.get(edge.source);
    const targetNode = nodeMap.get(edge.target);
    if (!sourceNode || !targetNode) continue;

    const peerId = edge.source === nodeId ? edge.target : edge.source;
    const peerNode = nodeMap.get(peerId) ?? targetNode;
    const distanceKm = computeConnectionDistanceKm(edge, sourceNode, targetNode);

    const metadataLatency = readMetadataLatencyMs(edge);
    const rawPropagation = (distanceKm / FIBER_SPEED_KM_PER_MS) * 2;
    const overhead = LINK_OVERHEAD_MS[edge.type];
    const estimatedRttMs =
      metadataLatency !== null ? metadataLatency : round1(rawPropagation + overhead);
    const propagationRttMs =
      metadataLatency !== null
        ? round1(Math.min(metadataLatency, rawPropagation))
        : round1(rawPropagation);
    const overheadMs =
      metadataLatency !== null
        ? round1(Math.max(0, metadataLatency - propagationRttMs))
        : round1(overhead);

    metrics.push({
      connectionId: edge.id,
      connectionType: edge.type,
      peerId,
      peerName: peerNode.name,
      peerLabel: formatPeerLabel(peerNode.name),
      distanceKm,
      propagationRttMs,
      overheadMs,
      estimatedRttMs,
      oneWayMs: round1(estimatedRttMs / 2),
      status: edge.status ?? 'unknown',
      source: metadataLatency !== null ? 'metadata' : 'estimated',
      color: CONNECTION_TYPE_COLORS[edge.type],
    });
  }

  return metrics.sort(
    (a, b) => a.estimatedRttMs - b.estimatedRttMs || a.peerName.localeCompare(b.peerName),
  );
}

export function summarizeLatencyMetrics(metrics: readonly LinkLatencyMetric[]): LatencySummary {
  if (metrics.length === 0) {
    return { count: 0, minMs: 0, avgMs: 0, maxMs: 0, allEstimated: true };
  }
  let minMs = Infinity;
  let maxMs = -Infinity;
  let total = 0;
  let allEstimated = true;
  for (const metric of metrics) {
    if (metric.estimatedRttMs < minMs) minMs = metric.estimatedRttMs;
    if (metric.estimatedRttMs > maxMs) maxMs = metric.estimatedRttMs;
    total += metric.estimatedRttMs;
    if (metric.source === 'metadata') allEstimated = false;
  }
  return {
    count: metrics.length,
    minMs: round1(minMs),
    avgMs: round1(total / metrics.length),
    maxMs: round1(maxMs),
    allEstimated,
  };
}

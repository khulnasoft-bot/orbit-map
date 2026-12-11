import { describe, expect, it } from 'vitest';
import { demoNetwork } from './data.js';
import { computeNodeLatencyMetrics, summarizeLatencyMetrics } from './latency.js';

describe('node link latency metrics', () => {
  it('computes sorted distance-derived fiber RTT metrics for connected peers', () => {
    const metrics = computeNodeLatencyMetrics(demoNetwork, 'pop-sin');
    expect(metrics).toHaveLength(3);
    expect(metrics.map((m) => m.peerId)).toEqual(['landing-cxb', 'pop-dac', 'pop-fra']);
    expect(metrics[0]!.estimatedRttMs).toBeLessThan(metrics[1]!.estimatedRttMs);
    expect(metrics[1]!.estimatedRttMs).toBeLessThan(metrics[2]!.estimatedRttMs);
    expect(metrics[0]!.source).toBe('estimated');
    expect(metrics[2]!.distanceKm).toBeGreaterThan(9500);
  });

  it('uses explicit metadata.latencyMs when provided and summarizes min/avg/max', () => {
    const custom = {
      nodes: demoNetwork.nodes.slice(0, 3),
      connections: [
        {
          ...demoNetwork.connections[0]!,
          metadata: { latencyMs: 42.5 },
        },
        demoNetwork.connections[1]!,
      ],
    };
    const metrics = computeNodeLatencyMetrics(custom, 'pop-sin');
    const override = metrics.find((m) => m.peerId === 'pop-dac');
    expect(override?.source).toBe('metadata');
    expect(override?.estimatedRttMs).toBe(42.5);
    expect(override?.oneWayMs).toBe(21.3);

    const summary = summarizeLatencyMetrics(metrics);
    expect(summary.count).toBe(2);
    expect(summary.minMs).toBe(42.5);
    expect(summary.maxMs).toBeGreaterThan(summary.minMs);
    expect(summary.allEstimated).toBe(false);
  });

  it('returns an empty summary when a node has no connected links', () => {
    const isolated = {
      nodes: [demoNetwork.nodes[0]!],
      connections: [],
    };
    const metrics = computeNodeLatencyMetrics(isolated, 'pop-dac');
    expect(metrics).toEqual([]);
    expect(summarizeLatencyMetrics(metrics)).toEqual({
      count: 0,
      minMs: 0,
      avgMs: 0,
      maxMs: 0,
      allEstimated: true,
    });
  });
});

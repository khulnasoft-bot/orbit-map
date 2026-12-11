import { describe, expect, it } from 'vitest';
import type { Points, LineSegments } from 'three';
import {
  ArcsLayer,
  generateSyntheticArcFeatures,
  generateSyntheticPointFeatures,
  PointsLayer,
} from './index.js';

describe('synthetic benchmark fixtures', () => {
  it('generates deterministic 1k/10k fixtures and builds single batched scene objects', () => {
    const pts1kA = generateSyntheticPointFeatures(1000, 42);
    const pts1kB = generateSyntheticPointFeatures(1000, 42);
    expect(pts1kA[0]).toEqual(pts1kB[0]);
    expect(pts1kA).toHaveLength(1000);

    const arcs1k = generateSyntheticArcFeatures(1000, 42);
    expect(arcs1k).toHaveLength(1000);

    const added: unknown[] = [];
    const context = {
      addObject: (obj: unknown) => {
        added.push(obj);
      },
      removeObject: (obj: unknown) => {
        const idx = added.indexOf(obj);
        if (idx >= 0) added.splice(idx, 1);
      },
    };

    const pointsLayer = new PointsLayer({
      id: 'bench-pts',
      data: generateSyntheticPointFeatures(10_000, 7),
    });
    const arcsLayer = new ArcsLayer({ id: 'bench-arcs', data: arcs1k, style: { segments: 16 } });
    pointsLayer.mount(context);
    arcsLayer.mount(context);

    expect(added).toHaveLength(2);
    expect((added[0] as Points).geometry.getAttribute('position').count).toBe(10_000);
    expect((added[1] as LineSegments).geometry.getAttribute('position').count).toBe(1000 * 16 * 2);

    pointsLayer.unmount(context);
    arcsLayer.unmount(context);
    pointsLayer.dispose();
    arcsLayer.dispose();
    expect(added).toHaveLength(0);
  });
});

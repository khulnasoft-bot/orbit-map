import { describe, expect, it } from 'vitest';
import { computeGeoBounds, filterVisiblePositions, simplifyPositions } from './index.js';

describe('geographic simplification and spatial filtering', () => {
  it('simplifies collinear points while preserving significant vertices', () => {
    const line = [
      { lat: 0, lng: 0 },
      { lat: 0, lng: 2 },
      { lat: 0.01, lng: 4 },
      { lat: 0, lng: 6 },
    ];
    expect(simplifyPositions(line, 0.1)).toEqual([
      { lat: 0, lng: 0 },
      { lat: 0, lng: 6 },
    ]);

    const corner = [
      { lat: 0, lng: 0 },
      { lat: 5, lng: 3 },
      { lat: 0, lng: 6 },
    ];
    expect(simplifyPositions(corner, 0.5)).toHaveLength(3);
  });

  it('filters positions within the visible hemisphere', () => {
    const points = [
      { id: 'front', pos: { lat: 0, lng: 5 } },
      { id: 'limb', pos: { lat: 0, lng: 89 } },
      { id: 'back', pos: { lat: 0, lng: -175 } },
    ];
    const visible = filterVisiblePositions(points, (p) => p.pos, { lat: 0, lng: 0 });
    expect(visible.map((p) => p.id)).toEqual(['front', 'limb']);
  });

  it('computes bounds and rejects invalid tolerances or empty lists', () => {
    expect(
      computeGeoBounds([
        { lat: -10, lng: 20 },
        { lat: 30, lng: -5 },
      ]),
    ).toEqual({
      south: -10,
      west: -5,
      north: 30,
      east: 20,
    });
    expect(() => simplifyPositions([{ lat: 0, lng: 0 }], -1)).toThrow(RangeError);
    expect(() => computeGeoBounds([])).toThrow(RangeError);
  });
});

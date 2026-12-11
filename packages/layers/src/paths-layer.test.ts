import { describe, expect, it, vi } from 'vitest';
import type { BufferGeometry, LineBasicMaterial, LineSegments } from 'three';
import { PathsLayer } from './paths-layer.js';

function context() {
  const objects: unknown[] = [];
  return {
    objects,
    value: {
      addObject: (object: unknown) => {
        objects.push(object);
      },
      removeObject: (object: unknown) => {
        const index = objects.indexOf(object);
        if (index >= 0) objects.splice(index, 1);
      },
    },
  };
}

describe('PathsLayer', () => {
  it('requires at least two supplied route positions before mounting', () => {
    const layer = new PathsLayer({
      id: 'invalid-path',
      data: [{ id: 'cable', points: [{ lat: 0, lng: 0 }] }],
    });
    const state = context();
    expect(() => layer.mount(state.value)).toThrow(/at least two positions/);
    expect(state.objects).toHaveLength(0);
  });

  it('batches supplied routes, toggles visibility, updates cleanly, and disposes resources', () => {
    const layer = new PathsLayer({
      id: 'cable-path',
      data: [
        {
          id: 'cable-a',
          points: [
            { lat: 0, lng: 0 },
            { lat: 1, lng: 1 },
            { lat: 2, lng: 2 },
          ],
        },
        {
          id: 'cable-b',
          points: [
            { lat: 5, lng: 5 },
            { lat: 6, lng: 6 },
          ],
        },
      ],
    });
    const state = context();
    layer.mount(state.value);
    expect(state.objects).toHaveLength(1);
    const object = state.objects[0] as LineSegments<BufferGeometry, LineBasicMaterial>;
    expect(object.geometry.getAttribute('position').count).toBe(6);
    expect(object.userData.orbitMapFeatureIds).toEqual([
      'cable-a',
      'cable-a',
      'cable-a',
      'cable-a',
      'cable-b',
      'cable-b',
    ]);

    layer.setVisible(false);
    expect(object.visible).toBe(false);

    const geoDispose = vi.spyOn(object.geometry, 'dispose');
    layer.updateData([
      {
        id: 'cable-c',
        points: [
          { lat: 0, lng: 0 },
          { lat: 3, lng: 3 },
        ],
      },
    ]);
    expect(geoDispose).toHaveBeenCalledTimes(1);

    layer.unmount(state.value);
    layer.dispose();
    expect(state.objects).toHaveLength(0);
  });

  it('simplifies render geometry when simplifyToleranceDegrees > 0 while preserving original route geometry', () => {
    const rawPoints = [
      { lat: 0, lng: 0 },
      { lat: 0.02, lng: 2 },
      { lat: 0.01, lng: 4 },
      { lat: 0, lng: 6 },
    ] as const;

    const layer = new PathsLayer({
      id: 'lod-path',
      data: [{ id: 'cable-lod', points: rawPoints }],
      style: { simplifyToleranceDegrees: 0.1 },
    });
    const state = context();
    layer.mount(state.value);

    const object = state.objects[0] as LineSegments<BufferGeometry, LineBasicMaterial>;
    // Simplified straight chord produces 1 segment (2 vertices) instead of 3 segments (6 vertices).
    expect(object.geometry.getAttribute('position').count).toBe(2);
    // Original un-simplified route points remain intact.
    expect(layer.getOriginalData()[0]?.points).toHaveLength(4);

    // Restoring tolerance to 0 rebuilds full detail from original geometry.
    layer.setStyle({ simplifyToleranceDegrees: 0 });
    expect(object.geometry.getAttribute('position').count).toBe(6);

    // Spatial culling excludes opposite-hemisphere paths while retaining getOriginalData().
    layer.setStyle({ visibleFromPosition: { lat: 0, lng: 180 }, maxAngularDistanceDegrees: 90 });
    expect(object.geometry.getAttribute('position').count).toBe(0);
    expect(layer.getOriginalData()).toHaveLength(1);

    layer.unmount(state.value);
    layer.dispose();
  });
});

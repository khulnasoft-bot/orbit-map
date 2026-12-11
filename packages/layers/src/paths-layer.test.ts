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
});

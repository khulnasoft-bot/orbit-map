import { describe, expect, it, vi } from 'vitest';
import type {
  BufferGeometry,
  Points,
  PointsMaterial,
  LineSegments,
  LineBasicMaterial,
} from 'three';
import { PointsLayer } from './points-layer.js';
import { ArcsLayer } from './arcs-layer.js';

function createContext() {
  const added: unknown[] = [];
  return {
    added,
    context: {
      addObject: (value: unknown) => {
        added.push(value);
      },
      removeObject: (value: unknown) => {
        const index = added.indexOf(value);
        if (index >= 0) added.splice(index, 1);
      },
    },
  };
}

describe('PointsLayer', () => {
  it('mounts, exposes feature-index mapping, updates data/style cleanly, and disposes resources', () => {
    const { added, context } = createContext();
    const layer = new PointsLayer({
      id: 'nodes',
      data: [
        { id: 'a', position: { lat: 0, lng: 0 }, color: '#70e1ff' },
        { id: 'b', position: { lat: 10, lng: 20 }, color: '#a78bfa' },
      ],
    });
    layer.mount(context);
    expect(added).toHaveLength(1);
    const mesh = added[0] as Points<BufferGeometry, PointsMaterial>;
    expect(layer.getFeatureIdAt(1)).toBe('b');
    expect(mesh.userData.orbitMapFeatureIds).toEqual(['a', 'b']);

    const firstGeoDispose = vi.spyOn(mesh.geometry, 'dispose');
    layer.updateData([{ id: 'c', position: { lat: 5, lng: 5 } }]);
    expect(firstGeoDispose).toHaveBeenCalledTimes(1);
    expect(mesh.userData.orbitMapFeatureIds).toEqual(['c']);

    const secondGeoDispose = vi.spyOn(mesh.geometry, 'dispose');
    const firstMatDispose = vi.spyOn(mesh.material, 'dispose');
    layer.setStyle({ size: 0.05, opacity: 0.8 });
    expect(secondGeoDispose).toHaveBeenCalledTimes(1);
    expect(firstMatDispose).toHaveBeenCalledTimes(1);

    layer.setVisible(false);
    expect(mesh.visible).toBe(false);
    layer.unmount(context);
    expect(added).toHaveLength(0);
    layer.dispose();
  });

  it('culls back-hemisphere points via visibleFromPosition while preserving getOriginalData and picking indices', () => {
    const { added, context } = createContext();
    const layer = new PointsLayer({
      id: 'filtered-nodes',
      data: [
        { id: 'front', position: { lat: 0, lng: 0 } },
        { id: 'back', position: { lat: 0, lng: 180 } },
      ],
      style: { visibleFromPosition: { lat: 0, lng: 0 }, maxAngularDistanceDegrees: 95 },
    });
    layer.mount(context);
    const mesh = added[0] as Points<BufferGeometry, PointsMaterial>;
    expect(mesh.geometry.getAttribute('position').count).toBe(1);
    expect(mesh.userData.orbitMapFeatureIds).toEqual(['front']);
    expect(layer.getFeatureIdAt(0)).toBe('front');
    expect(layer.getOriginalData()).toHaveLength(2);

    layer.setStyle({ visibleFromPosition: { lat: 0, lng: 180 } });
    expect(mesh.userData.orbitMapFeatureIds).toEqual(['back']);
    expect(layer.getFeatureIdAt(0)).toBe('back');

    layer.unmount(context);
    layer.dispose();
  });
});

describe('ArcsLayer', () => {
  it('batches multiple arcs into a single LineSegments object and cleans up on update/unmount', () => {
    const { added, context } = createContext();
    const layer = new ArcsLayer({
      id: 'arcs',
      data: [
        { id: 'arc-1', source: { lat: 0, lng: 0 }, target: { lat: 10, lng: 20 } },
        { id: 'arc-2', source: { lat: 10, lng: 20 }, target: { lat: 20, lng: 40 } },
      ],
      style: { segments: 4 },
    });
    layer.mount(context);
    expect(added).toHaveLength(1);
    const object = added[0] as LineSegments<BufferGeometry, LineBasicMaterial>;
    // 2 arcs * 4 segments * 2 vertices per segment = 16 vertices
    expect(object.geometry.getAttribute('position').count).toBe(16);
    expect((object.userData.orbitMapFeatureIds as string[])[0]).toBe('arc-1');
    expect((object.userData.orbitMapFeatureIds as string[])[8]).toBe('arc-2');

    const geoDispose = vi.spyOn(object.geometry, 'dispose');
    layer.updateData([{ id: 'arc-3', source: { lat: 0, lng: 0 }, target: { lat: 0, lng: 10 } }]);
    expect(geoDispose).toHaveBeenCalledTimes(1);

    layer.unmount(context);
    expect(added).toHaveLength(0);
    layer.dispose();
  });
});

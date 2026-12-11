import { describe, expect, it, vi } from 'vitest';
import type { Group, LineSegments, Mesh, Points } from 'three';
import {
  declutterLabels,
  HeatmapLayer,
  LabelsLayer,
  ParticlesLayer,
  PolygonsLayer,
  RingsLayer,
} from './index.js';

function createContext() {
  const objects: unknown[] = [];
  return {
    objects,
    context: {
      addObject: (obj: unknown) => {
        objects.push(obj);
      },
      removeObject: (obj: unknown) => {
        const index = objects.indexOf(obj);
        if (index >= 0) objects.splice(index, 1);
      },
    },
  };
}

describe('PolygonsLayer', () => {
  it('validates rings, batches stroke and fill geometry, and disposes cleanly', () => {
    const { objects, context } = createContext();
    const bad = new PolygonsLayer({
      id: 'bad-poly',
      data: [
        {
          id: 'p',
          ring: [
            { lat: 0, lng: 0 },
            { lat: 1, lng: 1 },
          ],
        },
      ],
    });
    expect(() => bad.mount(context)).toThrow(/at least three positions/);

    const layer = new PolygonsLayer({
      id: 'regions',
      data: [
        {
          id: 'box',
          ring: [
            { lat: 0, lng: 0 },
            { lat: 0, lng: 5 },
            { lat: 5, lng: 5 },
            { lat: 5, lng: 0 },
          ],
        },
      ],
    });
    layer.mount(context);
    expect(objects).toHaveLength(1);
    const group = objects[0] as Group;
    expect(group.children).toHaveLength(2);
    const stroke = group.children[0] as LineSegments;
    const fill = group.children[1] as Mesh;
    const strokeSpy = vi.spyOn(stroke.geometry, 'dispose');
    const fillSpy = vi.spyOn(fill.geometry, 'dispose');

    layer.updateData([
      {
        id: 'tri',
        ring: [
          { lat: 0, lng: 0 },
          { lat: 0, lng: 3 },
          { lat: 3, lng: 0 },
        ],
      },
    ]);
    expect(strokeSpy).toHaveBeenCalledTimes(1);
    expect(fillSpy).toHaveBeenCalledTimes(1);

    layer.unmount(context);
    layer.dispose();
    expect(objects).toHaveLength(0);
  });
});

describe('LabelsLayer & declutterLabels', () => {
  it('keeps higher-priority non-overlapping labels deterministically', () => {
    const result = declutterLabels([
      { id: 'low', x: 10, y: 10, width: 40, height: 20, priority: 1 },
      { id: 'high', x: 15, y: 12, width: 40, height: 20, priority: 10 },
      { id: 'separate', x: 100, y: 10, width: 40, height: 20, priority: 2 },
    ]);
    expect(result.map((b) => b.id)).toEqual(['high', 'separate']);
  });

  it('mounts and unmounts sprite labels without DOM canvas in node', () => {
    const { objects, context } = createContext();
    const layer = new LabelsLayer({
      id: 'labels',
      data: [{ id: 'dac', position: { lat: 23.8, lng: 90.4 }, text: 'Dhaka' }],
    });
    layer.mount(context);
    expect(objects).toHaveLength(1);
    layer.setVisible(false);
    expect((objects[0] as Group).visible).toBe(false);
    layer.unmount(context);
    layer.dispose();
    expect(objects).toHaveLength(0);
  });
});

describe('RingsLayer', () => {
  it('mounts, pulses on update, and disposes cleanly', () => {
    const { objects, context } = createContext();
    const layer = new RingsLayer({
      id: 'rings',
      data: [{ id: 'r1', position: { lat: 23.8, lng: 90.4 }, radiusDegrees: 3 }],
      style: { segments: 16 },
    });
    layer.mount(context);
    expect(objects).toHaveLength(1);
    const mesh = objects[0] as LineSegments;
    expect(mesh.geometry.getAttribute('position').count).toBe(32);
    layer.update(16);
    layer.unmount(context);
    layer.dispose();
    expect(objects).toHaveLength(0);
  });
});

describe('ParticlesLayer', () => {
  it('advances batched particle positions along great circles and disposes cleanly', () => {
    const { objects, context } = createContext();
    const bad = new ParticlesLayer({
      id: 'bad-particles',
      data: [{ id: 'p0', source: { lat: 0, lng: 0 }, target: { lat: 10, lng: 10 }, speed: -1 }],
    });
    expect(() => bad.mount(context)).toThrow(/positive finite/);

    const layer = new ParticlesLayer({
      id: 'particles',
      data: [
        {
          id: 'flow-1',
          source: { lat: 23.8, lng: 90.4 },
          target: { lat: 1.35, lng: 103.8 },
          phase: 0.1,
          speed: 0.5,
        },
      ],
    });
    layer.mount(context);
    expect(objects).toHaveLength(1);
    const points = objects[0] as Points;
    const posAttr = points.geometry.getAttribute('position');
    const beforeX = posAttr.getX(0);

    layer.update(250);
    expect(posAttr.getX(0)).not.toBeCloseTo(beforeX, 5);

    layer.setStyle({ animate: false });
    const pausedX = points.geometry.getAttribute('position').getX(0);
    layer.update(250);
    expect(points.geometry.getAttribute('position').getX(0)).toBeCloseTo(pausedX, 6);

    const geoDispose = vi.spyOn(points.geometry, 'dispose');
    layer.updateData([
      {
        id: 'flow-2',
        source: { lat: 50.1, lng: 8.6 },
        target: { lat: 52.3, lng: 4.9 },
      },
    ]);
    expect(geoDispose).toHaveBeenCalledTimes(1);

    layer.unmount(context);
    layer.dispose();
    expect(objects).toHaveLength(0);
  });
});

describe('HeatmapLayer', () => {
  it('normalizes intensity weights to vertex colors and disposes cleanly', () => {
    const { objects, context } = createContext();
    const bad = new HeatmapLayer({
      id: 'bad-heat',
      data: [{ id: 'h0', position: { lat: 0, lng: 0 }, weight: -2 }],
    });
    expect(() => bad.mount(context)).toThrow(/non-negative/);

    const layer = new HeatmapLayer({
      id: 'heat',
      data: [
        { id: 'cool', position: { lat: 0, lng: 0 }, weight: 0 },
        { id: 'hot', position: { lat: 10, lng: 20 }, weight: 10 },
      ],
      style: { lowColor: '#0000ff', midColor: '#00ff00', highColor: '#ff0000' },
    });
    layer.mount(context);
    expect(objects).toHaveLength(1);
    const points = objects[0] as Points;
    const colorAttr = points.geometry.getAttribute('color');
    expect(colorAttr.getZ(0)).toBeCloseTo(1, 3);
    expect(colorAttr.getX(1)).toBeCloseTo(1, 3);
    expect(points.userData.orbitMapFeatureIds).toEqual(['cool', 'hot']);

    layer.setVisible(false);
    expect(points.visible).toBe(false);

    layer.unmount(context);
    layer.dispose();
    expect(objects).toHaveLength(0);
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { Group, LineSegments, Mesh } from 'three';
import { declutterLabels, LabelsLayer, PolygonsLayer, RingsLayer } from './index.js';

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

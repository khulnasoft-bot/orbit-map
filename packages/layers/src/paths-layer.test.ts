import { describe, expect, it } from 'vitest';
import { PathsLayer } from './paths-layer.js';

function context() {
  const objects: unknown[] = [];
  return {
    objects,
    value: {
      addObject: (object: unknown) => { objects.push(object); },
      removeObject: (object: unknown) => { const index = objects.indexOf(object); if (index >= 0) objects.splice(index, 1); },
    },
  };
}

describe('PathsLayer', () => {
  it('requires at least two supplied route positions before mounting', () => {
    const layer = new PathsLayer({ id: 'invalid-path', data: [{ id: 'cable', points: [{ lat: 0, lng: 0 }] }] });
    const state = context();
    expect(() => layer.mount(state.value)).toThrow(/at least two positions/);
    expect(state.objects).toHaveLength(0);
  });

  it('adds, hides, and removes supplied route geometry', () => {
    const layer = new PathsLayer({ id: 'cable-path', data: [{ id: 'cable', points: [{ lat: 0, lng: 0 }, { lat: 1, lng: 1 }] }] });
    const state = context();
    layer.mount(state.value);
    expect(state.objects).toHaveLength(1);
    layer.setVisible(false);
    expect((state.objects[0] as { visible: boolean }).visible).toBe(false);
    layer.unmount(state.value);
    layer.dispose();
    expect(state.objects).toHaveLength(0);
  });
});

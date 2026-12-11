import { describe, expect, it } from 'vitest';
import { PointsLayer } from './points-layer.js';

describe('PointsLayer', () => {
  it('mounts and unmounts its scene object through a render context', () => {
    const added: unknown[] = [];
    const context = { addObject: (value: unknown) => added.push(value), removeObject: (value: unknown) => { const index = added.indexOf(value); if (index >= 0) added.splice(index, 1); } };
    const layer = new PointsLayer({ id: 'nodes', data: [{ id: 'a', position: { lat: 0, lng: 0 } }] });
    layer.mount(context);
    expect(added).toHaveLength(1);
    layer.unmount(context);
    expect(added).toHaveLength(0);
    layer.dispose();
  });
});

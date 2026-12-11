import { describe, expect, it } from 'vitest';
import { createMap } from './map.js';
import type { MapLayer, RendererAdapter } from './types.js';

interface FakeObject { readonly id: string }

function createRenderer(log: string[]): RendererAdapter<FakeObject> {
  return {
    context: { addObject: () => log.push('add-object'), removeObject: () => log.push('remove-object') },
    mount: () => { log.push('mount'); },
    destroy: () => { log.push('destroy'); },
  };
}

const layer: MapLayer<FakeObject> = {
  id: 'fixture', type: 'fixture',
  mount: () => {}, update: () => {}, unmount: () => {}, dispose: () => {},
};

describe('MapInstance lifecycle', () => {
  it('mounts, adds/removes layers, and destroys idempotently', async () => {
    const log: string[] = [];
    const map = await createMap({ container: { clientWidth: 1, clientHeight: 1 } as HTMLElement }, createRenderer(log));
    expect(map.status).toBe('ready');
    await map.addLayer(layer);
    expect(map.layerCount).toBe(1);
    expect(await map.removeLayer('fixture')).toBe(true);
    await map.destroy();
    await map.destroy();
    expect(map.status).toBe('destroyed');
    expect(log).toEqual(['mount', 'destroy']);
  });

  it('rejects duplicate layer ids', async () => {
    const map = await createMap({ container: { clientWidth: 1, clientHeight: 1 } as HTMLElement }, createRenderer([]));
    await map.addLayer(layer);
    await expect(map.addLayer(layer)).rejects.toThrow(/already exists/);
    await map.destroy();
  });
});

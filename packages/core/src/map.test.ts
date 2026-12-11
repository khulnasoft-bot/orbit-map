import { describe, expect, it } from 'vitest';
import { createMap } from './map.js';
import type { MapEventMap, MapEventName, MapLayer, RendererAdapter } from './types.js';

interface FakeObject {
  readonly id: string;
}

function createRenderer(
  log: string[],
  options: {
    failMount?: boolean;
    onBind?: (
      emit: <TName extends MapEventName<FakeObject>>(
        name: TName,
        event: MapEventMap<FakeObject>[TName],
      ) => void,
    ) => void;
  } = {},
): RendererAdapter<FakeObject> {
  return {
    context: {
      addObject: () => log.push('add-object'),
      removeObject: () => log.push('remove-object'),
    },
    bindEvents: (emit) => {
      options.onBind?.(emit);
    },
    mount: () => {
      if (options.failMount) throw new Error('WebGL unavailable');
      log.push('mount');
    },
    destroy: () => {
      log.push('destroy');
    },
  };
}

function createFixtureLayer(): MapLayer<FakeObject> & { visible: boolean } {
  const state = {
    id: 'fixture',
    type: 'fixture',
    visible: true,
    mount: () => {},
    update: () => {},
    setVisible: (visible: boolean) => {
      state.visible = visible;
    },
    unmount: () => {},
    dispose: () => {},
  };
  return state;
}

describe('MapInstance lifecycle', () => {
  it('mounts, adds/removes layers, toggles visibility, and destroys idempotently', async () => {
    const log: string[] = [];
    const layer = createFixtureLayer();
    const map = await createMap(
      { container: { clientWidth: 1, clientHeight: 1 } as HTMLElement },
      createRenderer(log),
    );
    expect(map.status).toBe('ready');
    await map.addLayer(layer);
    expect(map.layerCount).toBe(1);
    map.setLayerVisibility('fixture', false);
    expect(layer.visible).toBe(false);
    expect(await map.removeLayer('fixture')).toBe(true);
    expect(await map.removeLayer('missing')).toBe(false);
    await map.destroy();
    await map.destroy();
    expect(map.status).toBe('destroyed');
    expect(log).toEqual(['mount', 'destroy']);
  });

  it('transitions to failed state and cleans up when mount fails', async () => {
    const log: string[] = [];
    const { MapInstance } = await import('./map.js');
    const map = new MapInstance(
      { container: { clientWidth: 1, clientHeight: 1 } as HTMLElement },
      createRenderer(log, { failMount: true }),
    );
    const errors: string[] = [];
    map.on('error', ({ error }) => errors.push(error.message));
    await expect(map.mount()).rejects.toThrow('WebGL unavailable');
    expect(map.status).toBe('failed');
    expect(errors).toEqual(['WebGL unavailable']);
    expect(log).toEqual(['destroy']);
  });

  it('rejects duplicate layer ids and operations after destroy', async () => {
    const layer = createFixtureLayer();
    const map = await createMap(
      { container: { clientWidth: 1, clientHeight: 1 } as HTMLElement },
      createRenderer([]),
    );
    await map.addLayer(layer);
    await expect(map.addLayer(layer)).rejects.toThrow(/already exists/);
    expect(() => map.setLayerVisibility('unknown', true)).toThrow(/Unknown layer/);
    await map.destroy();
    await expect(map.addLayer(createFixtureLayer())).rejects.toThrow(/not ready/);
    expect(() => map.setLayerVisibility('fixture', true)).toThrow(/not ready/);
  });

  it('forwards feature events and supports unsubscribing', async () => {
    let trigger: ((name: 'feature:click', event: { featureId: string }) => void) | null = null;
    const map = await createMap(
      { container: { clientWidth: 1, clientHeight: 1 } as HTMLElement },
      createRenderer([], {
        onBind: (emit) => {
          trigger = emit;
        },
      }),
    );
    const clicked: string[] = [];
    const off = map.on('feature:click', ({ featureId }) => clicked.push(featureId));
    trigger?.('feature:click', { featureId: 'pop-dac' });
    off();
    trigger?.('feature:click', { featureId: 'pop-sin' });
    expect(clicked).toEqual(['pop-dac']);
    await map.destroy();
  });
});

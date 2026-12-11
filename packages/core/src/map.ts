import { EventEmitter } from './events.js';
import type {
  MapEventHandler,
  MapEventMap,
  MapEventName,
  MapLayer,
  MapOptions,
  MapStatus,
  RendererAdapter,
} from './types.js';

export class MapInstance<TObject = unknown> {
  readonly events = new EventEmitter<TObject>();
  private readonly layers = new Map<string, MapLayer<TObject>>();
  private statusValue: MapStatus = 'created';

  constructor(
    private readonly options: MapOptions,
    private readonly renderer: RendererAdapter<TObject>,
  ) {}

  get status(): MapStatus {
    return this.statusValue;
  }
  get layerCount(): number {
    return this.layers.size;
  }

  async mount(): Promise<this> {
    if (this.statusValue !== 'created')
      throw new Error(`Cannot mount map from state: ${this.statusValue}`);
    this.statusValue = 'mounting';
    try {
      this.renderer.bindEvents?.((name, event) => this.events.emit(name, event));
      await this.renderer.mount(this.options.container);
      this.statusValue = 'ready';
      this.events.emit('ready', { status: 'ready' });
      return this;
    } catch (cause) {
      this.statusValue = 'failed';
      const error = cause instanceof Error ? cause : new Error(String(cause));
      this.events.emit('error', { error });
      try {
        await this.renderer.destroy();
      } catch {
        /* preserve original mount error */
      }
      throw error;
    }
  }

  async addLayer(layer: MapLayer<TObject>): Promise<void> {
    this.assertReady();
    if (!layer.id.trim()) throw new Error('Layer id must be a non-empty string.');
    if (this.layers.has(layer.id)) throw new Error(`Layer already exists: ${layer.id}`);
    await layer.mount(this.renderer.context);
    this.layers.set(layer.id, layer);
    this.events.emit('layer:add', { layerId: layer.id, layerType: layer.type });
  }

  async removeLayer(id: string): Promise<boolean> {
    this.assertReady();
    const layer = this.layers.get(id);
    if (!layer) return false;
    const failures: Error[] = [];
    try {
      await layer.unmount(this.renderer.context);
    } catch (cause) {
      failures.push(cause instanceof Error ? cause : new Error(String(cause)));
    }
    try {
      layer.dispose?.();
    } catch (cause) {
      failures.push(cause instanceof Error ? cause : new Error(String(cause)));
    }
    this.layers.delete(id);
    this.events.emit('layer:remove', { layerId: id });
    if (failures.length)
      throw new AggregateError(failures, `Errors occurred while removing layer '${id}'.`);
    return true;
  }

  getLayer<TLayer extends MapLayer<TObject> = MapLayer<TObject>>(id: string): TLayer | undefined {
    return this.layers.get(id) as TLayer | undefined;
  }

  setLayerVisibility(id: string, visible: boolean): void {
    this.assertReady();
    const layer = this.layers.get(id);
    if (!layer) throw new Error(`Unknown layer: ${id}`);
    layer.setVisible?.(visible);
  }

  on<TName extends MapEventName<TObject>>(
    name: TName,
    handler: MapEventHandler<MapEventMap<TObject>[TName]>,
  ): () => void {
    return this.events.on(name, handler);
  }

  resize(): void {
    if (this.statusValue !== 'ready') return;
    this.renderer.resize?.();
  }

  async destroy(): Promise<void> {
    if (this.statusValue === 'destroyed' || this.statusValue === 'destroying') return;
    this.statusValue = 'destroying';
    const failures: Error[] = [];
    for (const [id, layer] of [...this.layers.entries()].reverse()) {
      try {
        await layer.unmount(this.renderer.context);
      } catch (cause) {
        failures.push(cause instanceof Error ? cause : new Error(String(cause)));
      }
      try {
        layer.dispose?.();
      } catch (cause) {
        failures.push(cause instanceof Error ? cause : new Error(String(cause)));
      }
      this.layers.delete(id);
    }
    try {
      await this.renderer.destroy();
    } catch (cause) {
      failures.push(cause instanceof Error ? cause : new Error(String(cause)));
    }
    this.statusValue = 'destroyed';
    this.events.emit('destroy', { status: 'destroyed' });
    this.events.clear();
    if (failures.length)
      throw new AggregateError(failures, 'Errors occurred while destroying the map.');
  }

  private assertReady(): void {
    if (this.statusValue !== 'ready')
      throw new Error(`Map is not ready (current state: ${this.statusValue}).`);
  }
}

export async function createMap<TObject>(
  options: MapOptions,
  renderer: RendererAdapter<TObject>,
): Promise<MapInstance<TObject>> {
  const map = new MapInstance(options, renderer);
  return map.mount();
}

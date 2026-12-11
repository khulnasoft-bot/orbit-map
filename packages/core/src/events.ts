import type { MapEventHandler, MapEventMap, MapEventName } from './types.js';

export class EventEmitter<TObject = unknown> {
  private readonly handlers = new Map<string, Set<MapEventHandler<never>>>();

  on<TName extends MapEventName<TObject>>(
    name: TName,
    handler: MapEventHandler<MapEventMap<TObject>[TName]>,
  ): () => void {
    const key = String(name);
    const bucket = this.handlers.get(key) ?? new Set<MapEventHandler<never>>();
    bucket.add(handler as MapEventHandler<never>);
    this.handlers.set(key, bucket);
    return () => this.off(name, handler);
  }

  off<TName extends MapEventName<TObject>>(
    name: TName,
    handler: MapEventHandler<MapEventMap<TObject>[TName]>,
  ): void {
    const bucket = this.handlers.get(String(name));
    bucket?.delete(handler as MapEventHandler<never>);
    if (bucket?.size === 0) this.handlers.delete(String(name));
  }

  emit<TName extends MapEventName<TObject>>(
    name: TName,
    event: MapEventMap<TObject>[TName],
  ): void {
    for (const handler of this.handlers.get(String(name)) ?? []) {
      (handler as MapEventHandler<MapEventMap<TObject>[TName]>)(event);
    }
  }

  clear(): void { this.handlers.clear(); }
}

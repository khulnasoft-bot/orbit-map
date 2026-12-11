export type MapStatus = 'created' | 'mounting' | 'ready' | 'destroying' | 'destroyed' | 'failed';

export interface MapContainer {
  readonly clientWidth: number;
  readonly clientHeight: number;
  appendChild(node: Node): Node;
}

export interface RenderContext<TObject = unknown> {
  addObject(object: TObject): void;
  removeObject(object: TObject): void;
}

export interface RendererCapabilities {
  readonly webgl: boolean;
  readonly webgl2?: boolean;
  readonly reducedMotionPreferred?: boolean;
}

export interface RendererAdapter<TObject = unknown> {
  readonly context: RenderContext<TObject>;
  readonly capabilities?: RendererCapabilities;
  bindEvents?(
    emit: <TName extends MapEventName<TObject>>(
      name: TName,
      event: MapEventMap<TObject>[TName],
    ) => void,
  ): void;
  mount(container: HTMLElement): void | Promise<void>;
  resize?(): void;
  destroy(): void | Promise<void>;
}

export interface MapLayer<TObject = unknown> {
  readonly id: string;
  readonly type: string;
  mount(context: RenderContext<TObject>): void | Promise<void>;
  update?(deltaMs: number): void;
  setVisible?(visible: boolean): void;
  unmount(context: RenderContext<TObject>): void | Promise<void>;
  dispose?(): void;
}

export interface MapOptions {
  readonly container: HTMLElement;
}

export interface MapEventMap<TObject = unknown> {
  ready: { readonly status: 'ready' };
  error: { readonly error: Error };
  'layer:add': { readonly layerId: string; readonly layerType: string };
  'layer:remove': { readonly layerId: string };
  destroy: { readonly status: 'destroyed' };
  'feature:click': { readonly featureId: string; readonly originalEvent?: Event };
  'feature:hover': { readonly featureId: string | null; readonly originalEvent?: Event };
  __objectType?: TObject;
}

export type MapEventName<TObject = unknown> = Exclude<keyof MapEventMap<TObject>, '__objectType'>;
export type MapEventHandler<TEvent> = (event: TEvent) => void;

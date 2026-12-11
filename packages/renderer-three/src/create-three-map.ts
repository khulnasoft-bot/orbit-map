import { createMap, type MapInstance } from '@orbit-map/core';
import type { Object3D } from 'three';
import { ThreeRendererAdapter, type ThreeRendererOptions } from './three-renderer.js';

export interface CreateThreeMapOptions extends ThreeRendererOptions {
  readonly container: HTMLElement;
}

export async function createThreeMap(options: CreateThreeMapOptions): Promise<MapInstance<Object3D>> {
  const renderer = new ThreeRendererAdapter(options);
  return createMap({ container: options.container }, renderer);
}

import { createMap, type MapInstance } from '@orbit-map/core';
import type { CameraController } from '@orbit-map/controls';
import type { Object3D } from 'three';
import { ThreeRendererAdapter, type ThreeRendererOptions } from './three-renderer.js';

export interface CreateThreeMapOptions extends ThreeRendererOptions {
  readonly container: HTMLElement;
}

export interface ThreeMapSession {
  readonly map: MapInstance<Object3D>;
  readonly renderer: ThreeRendererAdapter;
  readonly camera: CameraController;
}

export async function createThreeSession(options: CreateThreeMapOptions): Promise<ThreeMapSession> {
  const renderer = new ThreeRendererAdapter(options);
  const map = await createMap({ container: options.container }, renderer);
  return {
    map,
    renderer,
    camera: renderer.getCamera(),
  };
}

export async function createThreeMap(
  options: CreateThreeMapOptions,
): Promise<MapInstance<Object3D>> {
  const session = await createThreeSession(options);
  return session.map;
}

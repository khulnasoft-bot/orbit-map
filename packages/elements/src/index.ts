import { createThreeMap } from '@orbit-map/renderer-three';
import type { MapInstance } from '@orbit-map/core';
import type { Object3D } from 'three';

export class OrbitMapElement extends HTMLElement {
  private map: MapInstance<Object3D> | null = null;
  private observer: ResizeObserver | null = null;

  connectedCallback(): void {
    if (this.map) return;
    this.style.display ||= 'block';
    this.style.position ||= 'relative';
    this.style.minHeight ||= '240px';
    void createThreeMap({
      container: this,
      theme:
        this.getAttribute('theme') === 'light'
          ? {
              name: 'light',
              background: '#eaf2f8',
              ocean: '#b8d4e6',
              land: '#8faeaa',
              grid: '#7598a8',
              atmosphere: '#6ba9d1',
              point: '#075985',
              arc: '#0e7490',
              text: '#102a43',
            }
          : undefined,
      atmosphere: this.getAttribute('atmosphere') !== 'false',
      autoRotate: this.getAttribute('auto-rotate') === 'true',
    })
      .then((map) => {
        if (!this.isConnected) {
          void map.destroy();
          return;
        }
        this.map = map;
        this.dispatchEvent(new CustomEvent('orbit-map-ready', { detail: map }));
      })
      .catch((error: unknown) => {
        this.dispatchEvent(new CustomEvent('orbit-map-error', { detail: error }));
      });
    this.observer = new ResizeObserver(() => this.map?.resize());
    this.observer.observe(this);
  }

  disconnectedCallback(): void {
    this.observer?.disconnect();
    this.observer = null;
    void this.map?.destroy();
    this.map = null;
  }
}

export function defineOrbitMapElement(tagName = 'orbit-map'): void {
  if (!customElements.get(tagName)) customElements.define(tagName, OrbitMapElement);
}

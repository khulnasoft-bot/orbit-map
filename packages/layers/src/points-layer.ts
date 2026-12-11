import { BufferAttribute, BufferGeometry, Color, Points, PointsMaterial, type Object3D } from 'three';
import type { MapLayer, RenderContext } from '@orbit-map/core';
import { geoToCartesian } from '@orbit-map/geo';
import type { PointFeature, PointLayerStyle } from './types.js';

export interface PointsLayerOptions {
  readonly id: string;
  readonly data: readonly PointFeature[];
  readonly style?: PointLayerStyle;
  readonly radius?: number;
}

export class PointsLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'points';
  private object: Points<BufferGeometry, PointsMaterial> | null = null;
  private mounted = false;
  private visible = true;

  constructor(private readonly options: PointsLayerOptions) {
    this.id = options.id;
  }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    const positions = new Float32Array(this.options.data.length * 3);
    const radius = this.options.radius ?? 1.012;
    this.options.data.forEach((feature, index) => {
      const point = geoToCartesian(feature.position, radius);
      positions[index * 3] = point.x;
      positions[index * 3 + 1] = point.y;
      positions[index * 3 + 2] = point.z;
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const material = new PointsMaterial({
      color: new Color(this.options.style?.color ?? '#70e1ff'),
      size: this.options.style?.size ?? 0.025,
      transparent: (this.options.style?.opacity ?? 1) < 1,
      opacity: this.options.style?.opacity ?? 1,
      sizeAttenuation: true,
      depthWrite: false,
    });
    this.object = new Points(geometry, material);
    this.object.visible = this.visible;
    context.addObject(this.object);
    this.mounted = true;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (this.object) this.object.visible = visible;
  }

  unmount(context: RenderContext<Object3D>): void {
    if (!this.object) return;
    const object = this.object;
    this.object = null;
    this.mounted = false;
    try { context.removeObject(object); }
    finally {
      object.geometry.dispose();
      object.material.dispose();
    }
  }

  dispose(): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' must be unmounted before dispose().`);
  }
}

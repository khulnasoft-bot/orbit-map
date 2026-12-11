import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  PointsMaterial,
  type Object3D,
} from 'three';
import type { MapLayer, RenderContext } from '@orbit-map/core';
import { geoToCartesian, validateGeoPosition } from '@orbit-map/geo';
import type { HeatmapFeature, HeatmapLayerStyle } from './types.js';

export interface HeatmapLayerOptions {
  readonly id: string;
  readonly data: readonly HeatmapFeature[];
  readonly style?: HeatmapLayerStyle;
}

/**
 * Batched intensity-weighted geographic heatmap layer using a three-stop color ramp.
 */
export class HeatmapLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'heatmap';
  private data: readonly HeatmapFeature[];
  private style: HeatmapLayerStyle;
  private object: Points<BufferGeometry, PointsMaterial> | null = null;
  private mounted = false;
  private visible = true;

  constructor(options: HeatmapLayerOptions) {
    this.id = options.id;
    this.data = options.data;
    this.style = options.style ?? {};
  }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    const { geometry, featureIds } = this.buildBatchedGeometry(this.data);
    const material = this.buildMaterial(this.style);
    const object = new Points(geometry, material);
    object.visible = this.visible;
    object.userData.orbitMapFeatureIds = featureIds;
    this.object = object;
    context.addObject(object);
    this.mounted = true;
  }

  updateData(data: readonly HeatmapFeature[]): void {
    this.data = data;
    if (!this.object) return;
    const { geometry, featureIds } = this.buildBatchedGeometry(data);
    const prevGeometry = this.object.geometry;
    this.object.geometry = geometry;
    this.object.userData.orbitMapFeatureIds = featureIds;
    prevGeometry.dispose();
  }

  setStyle(style: HeatmapLayerStyle): void {
    this.style = { ...this.style, ...style };
    if (!this.object) return;
    const { geometry, featureIds } = this.buildBatchedGeometry(this.data);
    const prevGeometry = this.object.geometry;
    this.object.geometry = geometry;
    this.object.userData.orbitMapFeatureIds = featureIds;
    prevGeometry.dispose();

    const prevMaterial = this.object.material;
    this.object.material = this.buildMaterial(this.style);
    prevMaterial.dispose();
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
    try {
      context.removeObject(object);
    } finally {
      object.geometry.dispose();
      object.material.dispose();
    }
  }

  dispose(): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' must be unmounted before dispose().`);
  }

  private buildBatchedGeometry(data: readonly HeatmapFeature[]): {
    geometry: BufferGeometry;
    featureIds: string[];
  } {
    const radius = this.style.radius ?? 1.006;
    const low = new Color(this.style.lowColor ?? '#1d4ed8');
    const mid = new Color(this.style.midColor ?? '#f59e0b');
    const high = new Color(this.style.highColor ?? '#ef4444');
    const scratch = new Color();

    let maxObserved = 1;
    for (const item of data) {
      validateGeoPosition(item.position);
      const weight = item.weight ?? 1;
      if (!Number.isFinite(weight) || weight < 0) {
        throw new RangeError(`Heatmap '${item.id}' weight must be a non-negative finite number.`);
      }
      if (weight > maxObserved) maxObserved = weight;
    }

    const normalizer =
      this.style.maxWeight !== undefined &&
      Number.isFinite(this.style.maxWeight) &&
      this.style.maxWeight > 0
        ? this.style.maxWeight
        : maxObserved;

    const positions = new Float32Array(data.length * 3);
    const colors = new Float32Array(data.length * 3);
    const featureIds = new Array<string>(data.length);

    data.forEach((item, index) => {
      const point = geoToCartesian(item.position, radius);
      const offset = index * 3;
      positions[offset] = point.x;
      positions[offset + 1] = point.y;
      positions[offset + 2] = point.z;

      const t = Math.min(1, Math.max(0, (item.weight ?? 1) / normalizer));
      if (t <= 0.5) {
        scratch.copy(low).lerp(mid, t * 2);
      } else {
        scratch.copy(mid).lerp(high, (t - 0.5) * 2);
      }
      colors[offset] = scratch.r;
      colors[offset + 1] = scratch.g;
      colors[offset + 2] = scratch.b;
      featureIds[index] = item.id;
    });

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    return { geometry, featureIds };
  }

  private buildMaterial(style: HeatmapLayerStyle): PointsMaterial {
    const opacity = style.opacity ?? 0.72;
    return new PointsMaterial({
      color: new Color('#ffffff'),
      vertexColors: true,
      size: style.size ?? 0.085,
      sizeAttenuation: true,
      transparent: opacity < 1,
      opacity,
      depthWrite: false,
    });
  }
}

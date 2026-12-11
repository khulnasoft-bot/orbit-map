import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  PointsMaterial,
  type Object3D,
} from 'three';
import type { MapLayer, RenderContext } from '@orbit-map/core';
import { filterVisiblePositions, geoToCartesian } from '@orbit-map/geo';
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
  private data: readonly PointFeature[];
  private renderedFeatureIds: string[] = [];
  private style: PointLayerStyle;
  private readonly radius: number;
  private object: Points<BufferGeometry, PointsMaterial> | null = null;
  private mounted = false;
  private visible = true;

  constructor(options: PointsLayerOptions) {
    this.id = options.id;
    this.data = options.data;
    this.style = options.style ?? {};
    this.radius = options.radius ?? 1.012;
  }

  getOriginalData(): readonly PointFeature[] {
    return this.data;
  }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    const { geometry, featureIds } = this.buildGeometry(this.data);
    const material = this.buildMaterial(this.style);
    const object = new Points(geometry, material);
    object.visible = this.visible;
    this.renderedFeatureIds = featureIds;
    object.userData.orbitMapFeatureIds = featureIds;
    this.object = object;
    context.addObject(this.object);
    this.mounted = true;
  }

  updateData(data: readonly PointFeature[]): void {
    this.data = data;
    if (!this.object) return;
    const { geometry, featureIds } = this.buildGeometry(data);
    const prevGeometry = this.object.geometry;
    this.object.geometry = geometry;
    this.renderedFeatureIds = featureIds;
    this.object.userData.orbitMapFeatureIds = featureIds;
    prevGeometry.dispose();
  }

  setStyle(style: PointLayerStyle): void {
    this.style = { ...this.style, ...style };
    if (!this.object) return;
    const { geometry, featureIds } = this.buildGeometry(this.data);
    const prevGeometry = this.object.geometry;
    this.object.geometry = geometry;
    this.renderedFeatureIds = featureIds;
    this.object.userData.orbitMapFeatureIds = featureIds;
    prevGeometry.dispose();

    const prevMaterial = this.object.material;
    this.object.material = this.buildMaterial(this.style);
    prevMaterial.dispose();
  }

  getFeatureIdAt(index: number): string | undefined {
    return this.renderedFeatureIds[index];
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
    this.renderedFeatureIds = [];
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

  private buildGeometry(data: readonly PointFeature[]): {
    geometry: BufferGeometry;
    featureIds: string[];
  } {
    const maxRadians = ((this.style.maxAngularDistanceDegrees ?? 95) * Math.PI) / 180;
    const visibleData = this.style.visibleFromPosition
      ? filterVisiblePositions(
          data,
          (feature) => feature.position,
          this.style.visibleFromPosition,
          maxRadians,
        )
      : data;

    const positions = new Float32Array(visibleData.length * 3);
    const colors = new Float32Array(visibleData.length * 3);
    const featureIds = new Array<string>(visibleData.length);
    const defaultColor = new Color(this.style.color ?? '#70e1ff');
    const scratchColor = new Color();

    visibleData.forEach((feature, index) => {
      const point = geoToCartesian(feature.position, this.radius);
      positions[index * 3] = point.x;
      positions[index * 3 + 1] = point.y;
      positions[index * 3 + 2] = point.z;

      const resolved = feature.color ? scratchColor.set(feature.color) : defaultColor;
      colors[index * 3] = resolved.r;
      colors[index * 3 + 1] = resolved.g;
      colors[index * 3 + 2] = resolved.b;
      featureIds[index] = feature.id;
    });

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    return { geometry, featureIds };
  }

  private buildMaterial(style: PointLayerStyle): PointsMaterial {
    const opacity = style.opacity ?? 1;
    return new PointsMaterial({
      color: new Color('#ffffff'),
      vertexColors: true,
      size: style.size ?? 0.025,
      transparent: opacity < 1,
      opacity,
      sizeAttenuation: true,
      depthWrite: false,
    });
  }
}

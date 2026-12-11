import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LineBasicMaterial,
  LineSegments,
  type Object3D,
} from 'three';
import type { MapLayer, RenderContext } from '@orbit-map/core';
import { geoToCartesian, interpolateGreatCircle } from '@orbit-map/geo';
import type { ArcFeature, ArcLayerStyle } from './types.js';

export interface ArcsLayerOptions {
  readonly id: string;
  readonly data: readonly ArcFeature[];
  readonly style?: ArcLayerStyle;
  readonly radius?: number;
}

export class ArcsLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'arcs';
  private data: readonly ArcFeature[];
  private style: ArcLayerStyle;
  private readonly radius: number;
  private object: LineSegments<BufferGeometry, LineBasicMaterial> | null = null;
  private mounted = false;
  private visible = true;

  constructor(options: ArcsLayerOptions) {
    this.id = options.id;
    this.data = options.data;
    this.style = options.style ?? {};
    this.radius = options.radius ?? 1.006;
  }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    const { geometry, featureIds } = this.buildBatchedGeometry(this.data);
    const material = this.buildMaterial(this.style);
    const object = new LineSegments(geometry, material);
    object.visible = this.visible;
    object.userData.orbitMapFeatureIds = featureIds;
    this.object = object;
    context.addObject(object);
    this.mounted = true;
  }

  updateData(data: readonly ArcFeature[]): void {
    this.data = data;
    if (!this.object) return;
    const { geometry, featureIds } = this.buildBatchedGeometry(data);
    const prevGeometry = this.object.geometry;
    this.object.geometry = geometry;
    this.object.userData.orbitMapFeatureIds = featureIds;
    prevGeometry.dispose();
  }

  setStyle(style: ArcLayerStyle): void {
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

  private buildBatchedGeometry(data: readonly ArcFeature[]): {
    geometry: BufferGeometry;
    featureIds: string[];
  } {
    const segments = this.style.segments ?? 48;
    const defaultHeight = this.style.height ?? 0.12;
    const defaultColor = new Color(this.style.color ?? '#31bde8');
    const scratchColor = new Color();

    const prepared = data.map((arc) => ({
      arc,
      route: interpolateGreatCircle(arc.source, arc.target, segments),
    }));

    let segmentCount = 0;
    for (const item of prepared) {
      segmentCount += Math.max(0, item.route.length - 1);
    }

    const vertexCount = segmentCount * 2;
    const positions = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    const featureIds = new Array<string>(vertexCount);

    let vertexCursor = 0;
    for (const { arc, route } of prepared) {
      const color = arc.color ? scratchColor.set(arc.color) : defaultColor;
      const height = arc.height ?? defaultHeight;
      const maxIndex = Math.max(1, route.length - 1);

      for (let index = 0; index < route.length - 1; index += 1) {
        const aPos = route[index]!;
        const bPos = route[index + 1]!;
        const aLift = Math.sin((index / maxIndex) * Math.PI) * height;
        const bLift = Math.sin(((index + 1) / maxIndex) * Math.PI) * height;
        const aPoint = geoToCartesian(aPos, this.radius + aLift);
        const bPoint = geoToCartesian(bPos, this.radius + bLift);

        const offsetA = vertexCursor * 3;
        positions[offsetA] = aPoint.x;
        positions[offsetA + 1] = aPoint.y;
        positions[offsetA + 2] = aPoint.z;
        colors[offsetA] = color.r;
        colors[offsetA + 1] = color.g;
        colors[offsetA + 2] = color.b;
        featureIds[vertexCursor] = arc.id;

        const offsetB = (vertexCursor + 1) * 3;
        positions[offsetB] = bPoint.x;
        positions[offsetB + 1] = bPoint.y;
        positions[offsetB + 2] = bPoint.z;
        colors[offsetB] = color.r;
        colors[offsetB + 1] = color.g;
        colors[offsetB + 2] = color.b;
        featureIds[vertexCursor + 1] = arc.id;

        vertexCursor += 2;
      }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    return { geometry, featureIds };
  }

  private buildMaterial(style: ArcLayerStyle): LineBasicMaterial {
    const opacity = style.opacity ?? 0.8;
    return new LineBasicMaterial({
      color: new Color('#ffffff'),
      vertexColors: true,
      transparent: opacity < 1,
      opacity,
      depthWrite: false,
    });
  }
}

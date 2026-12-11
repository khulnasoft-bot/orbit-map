import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LineBasicMaterial,
  LineSegments,
  type Object3D,
} from 'three';
import type { MapLayer, RenderContext } from '@orbit-map/core';
import { filterVisiblePositions, geoToCartesian, simplifyPositions } from '@orbit-map/geo';
import type { PathFeature, PathLayerStyle } from './types.js';

export interface PathsLayerOptions {
  readonly id: string;
  readonly data: readonly PathFeature[];
  readonly style?: PathLayerStyle;
}

/** Renders supplied geographic route geometry. It never invents a cable route from endpoints. */
export class PathsLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'paths';
  private data: readonly PathFeature[];
  private style: PathLayerStyle;
  private object: LineSegments<BufferGeometry, LineBasicMaterial> | null = null;
  private mounted = false;
  private visible = true;

  constructor(options: PathsLayerOptions) {
    this.id = options.id;
    this.data = options.data;
    this.style = options.style ?? {};
  }

  getOriginalData(): readonly PathFeature[] {
    return this.data;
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

  updateData(data: readonly PathFeature[]): void {
    this.data = data;
    if (!this.object) return;
    const { geometry, featureIds } = this.buildBatchedGeometry(data);
    const prevGeometry = this.object.geometry;
    this.object.geometry = geometry;
    this.object.userData.orbitMapFeatureIds = featureIds;
    prevGeometry.dispose();
  }

  setStyle(style: PathLayerStyle): void {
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

  private buildBatchedGeometry(data: readonly PathFeature[]): {
    geometry: BufferGeometry;
    featureIds: string[];
  } {
    const radius = this.style.radius ?? 1.008;
    const defaultColor = new Color(this.style.color ?? '#f2b66d');
    const scratchColor = new Color();

    const tolerance = this.style.simplifyToleranceDegrees ?? 0;
    if (!Number.isFinite(tolerance) || tolerance < 0) {
      throw new RangeError('simplifyToleranceDegrees must be a non-negative finite number.');
    }

    const cameraFocus = this.style.visibleFromPosition;
    const maxRadians = ((this.style.maxAngularDistanceDegrees ?? 100) * Math.PI) / 180;

    const prepared: Array<{
      path: PathFeature;
      points: ReturnType<typeof geoToCartesian>[];
    }> = [];

    for (const path of data) {
      if (path.points.length < 2) {
        throw new RangeError(`Path '${path.id}' must contain at least two positions.`);
      }
      if (
        cameraFocus &&
        filterVisiblePositions(path.points, (pos) => pos, cameraFocus, maxRadians).length === 0
      ) {
        continue;
      }
      const renderPositions =
        tolerance > 0 && path.points.length > 2
          ? simplifyPositions(path.points, tolerance)
          : path.points;
      prepared.push({
        path,
        points: renderPositions.map((position) => geoToCartesian(position, radius)),
      });
    }

    let segmentCount = 0;
    for (const item of prepared) {
      segmentCount += item.points.length - 1;
    }

    const vertexCount = segmentCount * 2;
    const positions = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    const featureIds = new Array<string>(vertexCount);

    let vertexCursor = 0;
    for (const { path, points } of prepared) {
      const color = path.color ? scratchColor.set(path.color) : defaultColor;
      for (let index = 0; index < points.length - 1; index += 1) {
        const aPoint = points[index]!;
        const bPoint = points[index + 1]!;

        const offsetA = vertexCursor * 3;
        positions[offsetA] = aPoint.x;
        positions[offsetA + 1] = aPoint.y;
        positions[offsetA + 2] = aPoint.z;
        colors[offsetA] = color.r;
        colors[offsetA + 1] = color.g;
        colors[offsetA + 2] = color.b;
        featureIds[vertexCursor] = path.id;

        const offsetB = (vertexCursor + 1) * 3;
        positions[offsetB] = bPoint.x;
        positions[offsetB + 1] = bPoint.y;
        positions[offsetB + 2] = bPoint.z;
        colors[offsetB] = color.r;
        colors[offsetB + 1] = color.g;
        colors[offsetB + 2] = color.b;
        featureIds[vertexCursor + 1] = path.id;

        vertexCursor += 2;
      }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    return { geometry, featureIds };
  }

  private buildMaterial(style: PathLayerStyle): LineBasicMaterial {
    const opacity = style.opacity ?? 0.95;
    return new LineBasicMaterial({
      color: new Color('#ffffff'),
      vertexColors: true,
      transparent: opacity < 1,
      opacity,
      depthWrite: false,
    });
  }
}

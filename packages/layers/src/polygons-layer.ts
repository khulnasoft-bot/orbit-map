import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
} from 'three';
import type { MapLayer, RenderContext } from '@orbit-map/core';
import { geoToCartesian } from '@orbit-map/geo';
import type { PolygonFeature, PolygonLayerStyle } from './types.js';

export interface PolygonsLayerOptions {
  readonly id: string;
  readonly data: readonly PolygonFeature[];
  readonly style?: PolygonLayerStyle;
}

/** Renders batched polygon boundary outlines and optional triangulated surface fills. */
export class PolygonsLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'polygons';
  private data: readonly PolygonFeature[];
  private style: PolygonLayerStyle;
  private group: Group | null = null;
  private mounted = false;
  private visible = true;

  constructor(options: PolygonsLayerOptions) {
    this.id = options.id;
    this.data = options.data;
    this.style = options.style ?? {};
  }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    const group = this.buildGroup(this.data);
    group.visible = this.visible;
    this.group = group;
    context.addObject(group);
    this.mounted = true;
  }

  updateData(data: readonly PolygonFeature[]): void {
    this.data = data;
    if (!this.group) return;
    const next = this.buildGroup(data);
    this.replaceGroupChildren(next);
  }

  setStyle(style: PolygonLayerStyle): void {
    this.style = { ...this.style, ...style };
    if (!this.group) return;
    const next = this.buildGroup(this.data);
    this.replaceGroupChildren(next);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (this.group) this.group.visible = visible;
  }

  unmount(context: RenderContext<Object3D>): void {
    if (!this.group) return;
    const group = this.group;
    this.group = null;
    this.mounted = false;
    try {
      context.removeObject(group);
    } finally {
      disposePolygonGroup(group);
    }
  }

  dispose(): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' must be unmounted before dispose().`);
  }

  private replaceGroupChildren(next: Group): void {
    if (!this.group) return;
    disposePolygonGroup(this.group);
    this.group.clear();
    for (const child of [...next.children]) {
      this.group.add(child);
    }
  }

  private buildGroup(data: readonly PolygonFeature[]): Group {
    const radius = this.style.radius ?? 1.004;
    const defaultStroke = new Color(this.style.strokeColor ?? '#38bdf8');
    const defaultFill = new Color(this.style.fillColor ?? '#0284c7');
    const scratchColor = new Color();

    const prepared = data.map((polygon) => {
      if (polygon.ring.length < 3) {
        throw new RangeError(`Polygon '${polygon.id}' ring must contain at least three positions.`);
      }
      const points = polygon.ring.map((pos) => geoToCartesian(pos, radius));
      return { polygon, points };
    });

    let edgeSegments = 0;
    let fillTriangles = 0;
    for (const item of prepared) {
      edgeSegments += item.points.length;
      if (this.style.filled !== false) {
        fillTriangles += Math.max(0, item.points.length - 2);
      }
    }

    const group = new Group();
    const strokeVerts = new Float32Array(edgeSegments * 2 * 3);
    const strokeColors = new Float32Array(edgeSegments * 2 * 3);
    const strokeFeatureIds = new Array<string>(edgeSegments * 2);

    let strokeCursor = 0;
    for (const { polygon, points } of prepared) {
      const stroke = polygon.strokeColor ? scratchColor.set(polygon.strokeColor) : defaultStroke;
      for (let i = 0; i < points.length; i += 1) {
        const a = points[i]!;
        const b = points[(i + 1) % points.length]!;

        const offA = strokeCursor * 3;
        strokeVerts[offA] = a.x;
        strokeVerts[offA + 1] = a.y;
        strokeVerts[offA + 2] = a.z;
        strokeColors[offA] = stroke.r;
        strokeColors[offA + 1] = stroke.g;
        strokeColors[offA + 2] = stroke.b;
        strokeFeatureIds[strokeCursor] = polygon.id;

        const offB = (strokeCursor + 1) * 3;
        strokeVerts[offB] = b.x;
        strokeVerts[offB + 1] = b.y;
        strokeVerts[offB + 2] = b.z;
        strokeColors[offB] = stroke.r;
        strokeColors[offB + 1] = stroke.g;
        strokeColors[offB + 2] = stroke.b;
        strokeFeatureIds[strokeCursor + 1] = polygon.id;

        strokeCursor += 2;
      }
    }

    const strokeGeometry = new BufferGeometry();
    strokeGeometry.setAttribute('position', new BufferAttribute(strokeVerts, 3));
    strokeGeometry.setAttribute('color', new BufferAttribute(strokeColors, 3));
    const strokeOpacity = this.style.strokeOpacity ?? 0.85;
    const strokeLines = new LineSegments(
      strokeGeometry,
      new LineBasicMaterial({
        color: new Color('#ffffff'),
        vertexColors: true,
        transparent: strokeOpacity < 1,
        opacity: strokeOpacity,
        depthWrite: false,
      }),
    );
    strokeLines.userData.orbitMapFeatureIds = strokeFeatureIds;
    group.add(strokeLines);

    if (this.style.filled !== false && fillTriangles > 0) {
      const fillVerts = new Float32Array(fillTriangles * 3 * 3);
      const fillColors = new Float32Array(fillTriangles * 3 * 3);
      let fillCursor = 0;

      for (const { polygon, points } of prepared) {
        const fill = polygon.fillColor ? scratchColor.set(polygon.fillColor) : defaultFill;
        const anchor = points[0]!;
        for (let i = 1; i < points.length - 1; i += 1) {
          const p1 = points[i]!;
          const p2 = points[i + 1]!;
          for (const vertex of [anchor, p1, p2]) {
            const offset = fillCursor * 3;
            fillVerts[offset] = vertex.x;
            fillVerts[offset + 1] = vertex.y;
            fillVerts[offset + 2] = vertex.z;
            fillColors[offset] = fill.r;
            fillColors[offset + 1] = fill.g;
            fillColors[offset + 2] = fill.b;
            fillCursor += 1;
          }
        }
      }

      const fillGeometry = new BufferGeometry();
      fillGeometry.setAttribute('position', new BufferAttribute(fillVerts, 3));
      fillGeometry.setAttribute('color', new BufferAttribute(fillColors, 3));
      const fillOpacity = this.style.fillOpacity ?? 0.22;
      const fillMesh = new Mesh(
        fillGeometry,
        new MeshBasicMaterial({
          color: new Color('#ffffff'),
          vertexColors: true,
          transparent: true,
          opacity: fillOpacity,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
      group.add(fillMesh);
    }

    return group;
  }
}

function disposePolygonGroup(group: Group): void {
  for (const child of group.children) {
    if (child instanceof LineSegments || child instanceof Mesh) {
      child.geometry.dispose();
      const mat = child.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
    }
  }
}

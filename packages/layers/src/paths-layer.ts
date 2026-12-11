import { BufferAttribute, BufferGeometry, Color, Group, Line, LineBasicMaterial, type Object3D } from 'three';
import type { MapLayer, RenderContext } from '@orbit-map/core';
import { geoToCartesian } from '@orbit-map/geo';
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
  private group: Group | null = null;
  private mounted = false;
  private visible = true;

  constructor(private readonly options: PathsLayerOptions) { this.id = options.id; }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    const radius = this.options.style?.radius ?? 1.008;
    const prepared = this.options.data.map((path) => {
      if (path.points.length < 2) throw new RangeError(`Path '${path.id}' must contain at least two positions.`);
      return { path, points: path.points.map((position) => geoToCartesian(position, radius)) };
    });
    const group = new Group();
    try {
      for (const { points } of prepared) {
        const positions = new Float32Array(points.length * 3);
        points.forEach((point, index) => {
          positions[index * 3] = point.x;
          positions[index * 3 + 1] = point.y;
          positions[index * 3 + 2] = point.z;
        });
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(positions, 3));
        const material = new LineBasicMaterial({
          color: new Color(this.options.style?.color ?? '#f2b66d'),
          transparent: (this.options.style?.opacity ?? 0.95) < 1,
          opacity: this.options.style?.opacity ?? 0.95,
          depthWrite: false,
        });
        group.add(new Line(geometry, material));
      }
      group.visible = this.visible;
      context.addObject(group);
      this.group = group;
      this.mounted = true;
    } catch (error) {
      disposeGroup(group);
      throw error;
    }
  }

  setVisible(visible: boolean): void { this.visible = visible; if (this.group) this.group.visible = visible; }

  unmount(context: RenderContext<Object3D>): void {
    if (!this.group) return;
    const group = this.group;
    this.group = null;
    this.mounted = false;
    try { context.removeObject(group); }
    finally { disposeGroup(group); }
  }

  dispose(): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' must be unmounted before dispose().`);
  }
}

function disposeGroup(group: Group): void {
  group.traverse((object) => {
    if (object instanceof Line) {
      object.geometry.dispose();
      const material = object.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material.dispose();
    }
  });
}

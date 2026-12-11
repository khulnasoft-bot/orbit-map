import { BufferAttribute, BufferGeometry, Color, Group, Line, LineBasicMaterial, type Object3D } from 'three';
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
  private group: Group | null = null;
  private mounted = false;
  private visible = true;

  constructor(private readonly options: ArcsLayerOptions) { this.id = options.id; }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    const segments = this.options.style?.segments ?? 48;
    const prepared = this.options.data.map((arc) => ({
      arc,
      route: interpolateGreatCircle(arc.source, arc.target, segments),
    }));
    const group = new Group();
    const radius = this.options.radius ?? 1.006;
    try {
      for (const { arc, route } of prepared) {
        const positions = new Float32Array(route.length * 3);
        route.forEach((position, index) => {
          const progress = index / Math.max(1, route.length - 1);
          const lift = Math.sin(progress * Math.PI) * (arc.height ?? this.options.style?.height ?? 0.12);
          const point = geoToCartesian(position, radius + lift);
          positions[index * 3] = point.x;
          positions[index * 3 + 1] = point.y;
          positions[index * 3 + 2] = point.z;
        });
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(positions, 3));
        const material = new LineBasicMaterial({
          color: new Color(this.options.style?.color ?? '#31bde8'),
          transparent: (this.options.style?.opacity ?? 0.8) < 1,
          opacity: this.options.style?.opacity ?? 0.8,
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

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LineBasicMaterial,
  LineSegments,
  Vector3,
  type Object3D,
} from 'three';
import type { MapLayer, RenderContext } from '@orbit-map/core';
import { geoToCartesian } from '@orbit-map/geo';
import type { RingFeature, RingLayerStyle } from './types.js';

export interface RingsLayerOptions {
  readonly id: string;
  readonly data: readonly RingFeature[];
  readonly style?: RingLayerStyle;
}

export class RingsLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'rings';
  private data: readonly RingFeature[];
  private style: RingLayerStyle;
  private object: LineSegments<BufferGeometry, LineBasicMaterial> | null = null;
  private mounted = false;
  private visible = true;
  private phase = 0;

  constructor(options: RingsLayerOptions) {
    this.id = options.id;
    this.data = options.data;
    this.style = options.style ?? {};
  }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    const { geometry, featureIds } = this.buildGeometry(this.data);
    const material = this.buildMaterial(this.style);
    const object = new LineSegments(geometry, material);
    object.visible = this.visible;
    object.userData.orbitMapFeatureIds = featureIds;
    this.object = object;
    context.addObject(object);
    this.mounted = true;
  }

  update(deltaMs: number): void {
    if (!this.object || !this.visible || this.style.animate === false) return;
    this.phase = (this.phase + deltaMs * 0.002) % (Math.PI * 2);
    const baseOpacity = this.style.opacity ?? 0.75;
    this.object.material.opacity = Math.max(
      0.2,
      Math.min(1, baseOpacity * (0.7 + 0.3 * Math.sin(this.phase))),
    );
  }

  updateData(data: readonly RingFeature[]): void {
    this.data = data;
    if (!this.object) return;
    const { geometry, featureIds } = this.buildGeometry(data);
    const prevGeometry = this.object.geometry;
    this.object.geometry = geometry;
    this.object.userData.orbitMapFeatureIds = featureIds;
    prevGeometry.dispose();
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

  private buildGeometry(data: readonly RingFeature[]): {
    geometry: BufferGeometry;
    featureIds: string[];
  } {
    const segments = this.style.segments ?? 32;
    const radius = this.style.radius ?? 1.01;
    const defaultColor = new Color(this.style.color ?? '#70e1ff');
    const scratchColor = new Color();

    const vertexCount = data.length * segments * 2;
    const positions = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    const featureIds = new Array<string>(vertexCount);

    const normal = new Vector3();
    const tangentA = new Vector3();
    const tangentB = new Vector3();
    const refUp = new Vector3(0, 1, 0);
    const altUp = new Vector3(1, 0, 0);
    const point = new Vector3();

    let cursor = 0;
    for (const ring of data) {
      const center = geoToCartesian(ring.position, radius);
      normal.set(center.x, center.y, center.z).normalize();
      const up = Math.abs(normal.y) < 0.9 ? refUp : altUp;
      tangentA.crossVectors(up, normal).normalize();
      tangentB.crossVectors(normal, tangentA).normalize();
      const ringRadius = ((ring.radiusDegrees ?? 2.5) * Math.PI) / 180;
      const color = ring.color ? scratchColor.set(ring.color) : defaultColor;

      for (let i = 0; i < segments; i += 1) {
        const angleA = (i / segments) * Math.PI * 2;
        const angleB = ((i + 1) / segments) * Math.PI * 2;

        for (const angle of [angleA, angleB]) {
          point
            .copy(normal)
            .multiplyScalar(radius)
            .addScaledVector(tangentA, Math.cos(angle) * ringRadius)
            .addScaledVector(tangentB, Math.sin(angle) * ringRadius);
          const off = cursor * 3;
          positions[off] = point.x;
          positions[off + 1] = point.y;
          positions[off + 2] = point.z;
          colors[off] = color.r;
          colors[off + 1] = color.g;
          colors[off + 2] = color.b;
          featureIds[cursor] = ring.id;
          cursor += 1;
        }
      }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    return { geometry, featureIds };
  }

  private buildMaterial(style: RingLayerStyle): LineBasicMaterial {
    return new LineBasicMaterial({
      color: new Color('#ffffff'),
      vertexColors: true,
      transparent: true,
      opacity: style.opacity ?? 0.75,
      depthWrite: false,
    });
  }
}

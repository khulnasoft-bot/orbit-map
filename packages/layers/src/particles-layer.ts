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
import type { ParticleFeature, ParticleLayerStyle } from './types.js';

export interface ParticlesLayerOptions {
  readonly id: string;
  readonly data: readonly ParticleFeature[];
  readonly style?: ParticleLayerStyle;
}

/**
 * Batched animated flow particles traveling along great-circle arcs.
 * Updates vertex positions in-place with zero per-frame object allocations.
 */
export class ParticlesLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'particles';
  private data: readonly ParticleFeature[];
  private style: ParticleLayerStyle;
  private object: Points<BufferGeometry, PointsMaterial> | null = null;
  private mounted = false;
  private visible = true;

  private startVectors = new Float32Array(0);
  private endVectors = new Float32Array(0);
  private omegas = new Float32Array(0);
  private phases = new Float32Array(0);
  private speeds = new Float32Array(0);
  private heights = new Float32Array(0);

  constructor(options: ParticlesLayerOptions) {
    this.id = options.id;
    this.data = options.data;
    this.style = options.style ?? {};
  }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    const { geometry, featureIds } = this.buildBatchedState(this.data);
    const material = this.buildMaterial(this.style);
    const object = new Points(geometry, material);
    object.visible = this.visible;
    object.userData.orbitMapFeatureIds = featureIds;
    this.object = object;
    context.addObject(object);
    this.mounted = true;
  }

  update(deltaMs: number): void {
    if (!this.object || !this.visible || this.style.animate === false) return;
    if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;

    const count = this.phases.length;
    if (count === 0) return;
    const positionAttr = this.object.geometry.getAttribute('position') as BufferAttribute;
    const array = positionAttr.array as Float32Array;
    const dtSeconds = deltaMs / 1000;

    for (let i = 0; i < count; i += 1) {
      const nextPhase = (this.phases[i]! + this.speeds[i]! * dtSeconds) % 1;
      this.phases[i] = nextPhase < 0 ? nextPhase + 1 : nextPhase;
      this.writeParticlePosition(i, nextPhase, array);
    }
    positionAttr.needsUpdate = true;
  }

  updateData(data: readonly ParticleFeature[]): void {
    this.data = data;
    if (!this.object) return;
    const { geometry, featureIds } = this.buildBatchedState(data);
    const prevGeometry = this.object.geometry;
    this.object.geometry = geometry;
    this.object.userData.orbitMapFeatureIds = featureIds;
    prevGeometry.dispose();
  }

  setStyle(style: ParticleLayerStyle): void {
    this.style = { ...this.style, ...style };
    if (!this.object) return;
    const { geometry, featureIds } = this.buildBatchedState(this.data);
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
    this.startVectors = new Float32Array(0);
    this.endVectors = new Float32Array(0);
    this.omegas = new Float32Array(0);
    this.phases = new Float32Array(0);
    this.speeds = new Float32Array(0);
    this.heights = new Float32Array(0);
  }

  private buildBatchedState(data: readonly ParticleFeature[]): {
    geometry: BufferGeometry;
    featureIds: string[];
  } {
    const count = data.length;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const featureIds = new Array<string>(count);

    this.startVectors = new Float32Array(count * 3);
    this.endVectors = new Float32Array(count * 3);
    this.omegas = new Float32Array(count);
    this.phases = new Float32Array(count);
    this.speeds = new Float32Array(count);
    this.heights = new Float32Array(count);

    const defaultColor = new Color(this.style.color ?? '#9cecff');
    const scratchColor = new Color();
    const defaultSpeed = this.style.speed ?? 0.35;
    const defaultHeight = this.style.height ?? 0.08;

    for (let i = 0; i < count; i += 1) {
      const feature = data[i]!;
      validateGeoPosition(feature.source);
      validateGeoPosition(feature.target);

      const speed = feature.speed ?? defaultSpeed;
      if (!Number.isFinite(speed) || speed <= 0) {
        throw new RangeError(`Particle '${feature.id}' speed must be a positive finite number.`);
      }
      const height = feature.height ?? defaultHeight;
      if (!Number.isFinite(height) || height < 0) {
        throw new RangeError(
          `Particle '${feature.id}' height must be a non-negative finite number.`,
        );
      }

      const start = geoToCartesian(feature.source, 1);
      const end = geoToCartesian(feature.target, 1);
      const base = i * 3;
      this.startVectors[base] = start.x;
      this.startVectors[base + 1] = start.y;
      this.startVectors[base + 2] = start.z;
      this.endVectors[base] = end.x;
      this.endVectors[base + 1] = end.y;
      this.endVectors[base + 2] = end.z;

      const dot = Math.min(1, Math.max(-1, start.x * end.x + start.y * end.y + start.z * end.z));
      this.omegas[i] = Math.acos(dot);

      const rawPhase = feature.phase ?? (count > 0 ? i / count : 0);
      const normalizedPhase = ((rawPhase % 1) + 1) % 1;
      this.phases[i] = normalizedPhase;
      this.speeds[i] = speed;
      this.heights[i] = height;

      this.writeParticlePosition(i, normalizedPhase, positions);

      const color = feature.color ? scratchColor.set(feature.color) : defaultColor;
      colors[base] = color.r;
      colors[base + 1] = color.g;
      colors[base + 2] = color.b;
      featureIds[i] = feature.id;
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    return { geometry, featureIds };
  }

  private writeParticlePosition(index: number, t: number, targetArray: Float32Array): void {
    const base = index * 3;
    const sx = this.startVectors[base]!;
    const sy = this.startVectors[base + 1]!;
    const sz = this.startVectors[base + 2]!;
    const ex = this.endVectors[base]!;
    const ey = this.endVectors[base + 1]!;
    const ez = this.endVectors[base + 2]!;
    const omega = this.omegas[index]!;
    const sinOmega = Math.sin(omega);

    let x: number;
    let y: number;
    let z: number;

    if (omega < 1e-6) {
      x = sx + (ex - sx) * t;
      y = sy + (ey - sy) * t;
      z = sz + (ez - sz) * t;
    } else if (Math.abs(sinOmega) < 1e-6) {
      const ax = Math.abs(sy) < 0.9 ? 0 : 1;
      const ay = Math.abs(sy) < 0.9 ? 1 : 0;
      const az = 0;
      const cx = sy * az - sz * ay;
      const cy = sz * ax - sx * az;
      const cz = sx * ay - sy * ax;
      const norm = Math.hypot(cx, cy, cz) || 1;
      const angle = Math.PI * t;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      x = sx * c + (cx / norm) * s;
      y = sy * c + (cy / norm) * s;
      z = sz * c + (cz / norm) * s;
    } else {
      const left = Math.sin((1 - t) * omega) / sinOmega;
      const right = Math.sin(t * omega) / sinOmega;
      x = left * sx + right * ex;
      y = left * sy + right * ey;
      z = left * sz + right * ez;
    }

    const radius = 1.01 + Math.sin(t * Math.PI) * this.heights[index]!;
    const len = Math.hypot(x, y, z) || 1;
    targetArray[base] = (x / len) * radius;
    targetArray[base + 1] = (y / len) * radius;
    targetArray[base + 2] = (z / len) * radius;
  }

  private buildMaterial(style: ParticleLayerStyle): PointsMaterial {
    const opacity = style.opacity ?? 0.95;
    return new PointsMaterial({
      color: new Color('#ffffff'),
      vertexColors: true,
      size: style.size ?? 0.032,
      sizeAttenuation: true,
      transparent: opacity < 1,
      opacity,
      depthWrite: false,
    });
  }
}

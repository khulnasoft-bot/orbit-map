import { CanvasTexture, Group, Sprite, SpriteMaterial, SRGBColorSpace, type Object3D } from 'three';
import type { MapLayer, RenderContext } from '@orbit-map/core';
import { geoToCartesian } from '@orbit-map/geo';
import type { LabelFeature, LabelLayerStyle } from './types.js';

export interface DeclutterBox {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly priority?: number;
}

/** Deterministic greedy label decluttering sorted by descending priority. */
export function declutterLabels<T extends DeclutterBox>(boxes: readonly T[]): T[] {
  const ordered = [...boxes].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  const accepted: T[] = [];

  for (const candidate of ordered) {
    const overlaps = accepted.some(
      (existing) =>
        candidate.x < existing.x + existing.width &&
        candidate.x + candidate.width > existing.x &&
        candidate.y < existing.y + existing.height &&
        candidate.y + candidate.height > existing.y,
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }
  return accepted;
}

export interface LabelsLayerOptions {
  readonly id: string;
  readonly data: readonly LabelFeature[];
  readonly style?: LabelLayerStyle;
}

export class LabelsLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'labels';
  private data: readonly LabelFeature[];
  private style: LabelLayerStyle;
  private group: Group | null = null;
  private mounted = false;
  private visible = true;

  constructor(options: LabelsLayerOptions) {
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

  updateData(data: readonly LabelFeature[]): void {
    this.data = data;
    if (!this.group) return;
    disposeLabelGroup(this.group);
    this.group.clear();
    const rebuilt = this.buildGroup(data);
    for (const child of [...rebuilt.children]) {
      this.group.add(child);
    }
  }

  setStyle(style: LabelLayerStyle): void {
    this.style = { ...this.style, ...style };
    this.updateData(this.data);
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
      disposeLabelGroup(group);
    }
  }

  dispose(): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' must be unmounted before dispose().`);
  }

  private buildGroup(data: readonly LabelFeature[]): Group {
    const group = new Group();
    const radius = this.style.radius ?? 1.035;
    const baseScale = this.style.scale ?? 0.14;
    const sorted = [...data].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));

    for (const feature of sorted) {
      const pos = geoToCartesian(feature.position, radius);
      const texture = createLabelTexture(feature.text, {
        color: feature.color ?? this.style.color ?? '#e5edf5',
        backgroundColor: this.style.backgroundColor ?? 'rgba(7, 17, 29, 0.85)',
        fontSizePx: this.style.fontSizePx ?? 24,
      });
      const material = new SpriteMaterial({
        ...(texture ? { map: texture } : {}),
        transparent: true,
        depthWrite: false,
      });
      const sprite = new Sprite(material);
      sprite.position.set(pos.x, pos.y, pos.z);
      const aspect = texture ? texture.image.width / Math.max(1, texture.image.height) : 2.5;
      sprite.scale.set(baseScale * aspect, baseScale, 1);
      sprite.userData.orbitMapFeatureId = feature.id;
      group.add(sprite);
    }

    return group;
  }
}

function createLabelTexture(
  text: string,
  opts: { color: string; backgroundColor: string; fontSizePx: number },
): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const font = `600 ${opts.fontSizePx}px ui-sans-serif, system-ui, sans-serif`;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const padX = 14;
  const padY = 8;
  canvas.width = Math.max(16, Math.ceil(metrics.width + padX * 2));
  canvas.height = Math.max(16, Math.ceil(opts.fontSizePx + padY * 2));

  ctx.font = font;
  ctx.fillStyle = opts.backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(123, 226, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
  ctx.fillStyle = opts.color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, padX, canvas.height / 2);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function disposeLabelGroup(group: Group): void {
  for (const child of group.children) {
    if (child instanceof Sprite) {
      child.material.map?.dispose();
      child.material.dispose();
    }
  }
}

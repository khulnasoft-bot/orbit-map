import type { GeoPosition } from '@orbit-map/geo';

export interface PointFeature {
  readonly id: string;
  readonly position: GeoPosition;
  readonly name?: string;
}

export interface ArcFeature {
  readonly id: string;
  readonly source: GeoPosition;
  readonly target: GeoPosition;
  readonly name?: string;
  readonly height?: number;
}

export interface PointLayerStyle {
  readonly color?: string;
  readonly size?: number;
  readonly opacity?: number;
}

export interface ArcLayerStyle {
  readonly color?: string;
  readonly opacity?: number;
  readonly segments?: number;
  readonly height?: number;
}

export interface PathFeature {
  readonly id: string;
  readonly points: readonly GeoPosition[];
  readonly name?: string;
}

export interface PathLayerStyle {
  readonly color?: string;
  readonly opacity?: number;
  readonly radius?: number;
}

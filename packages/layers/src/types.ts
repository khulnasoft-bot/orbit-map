import type { GeoPosition } from '@orbit-map/geo';

export interface PointFeature {
  readonly id: string;
  readonly position: GeoPosition;
  readonly name?: string;
  readonly color?: string;
}

export interface ArcFeature {
  readonly id: string;
  readonly source: GeoPosition;
  readonly target: GeoPosition;
  readonly name?: string;
  readonly height?: number;
  readonly color?: string;
}

export interface PointLayerStyle {
  readonly color?: string;
  readonly size?: number;
  readonly opacity?: number;
  readonly visibleFromPosition?: GeoPosition;
  readonly maxAngularDistanceDegrees?: number;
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
  readonly color?: string;
}

export interface PathLayerStyle {
  readonly color?: string;
  readonly opacity?: number;
  readonly radius?: number;
  readonly simplifyToleranceDegrees?: number;
  readonly visibleFromPosition?: GeoPosition;
  readonly maxAngularDistanceDegrees?: number;
}

export interface PolygonFeature {
  readonly id: string;
  readonly ring: readonly GeoPosition[];
  readonly name?: string;
  readonly strokeColor?: string;
  readonly fillColor?: string;
}

export interface PolygonLayerStyle {
  readonly strokeColor?: string;
  readonly fillColor?: string;
  readonly fillOpacity?: number;
  readonly strokeOpacity?: number;
  readonly filled?: boolean;
  readonly radius?: number;
}

export interface LabelFeature {
  readonly id: string;
  readonly position: GeoPosition;
  readonly text: string;
  readonly priority?: number;
  readonly color?: string;
}

export interface LabelLayerStyle {
  readonly color?: string;
  readonly backgroundColor?: string;
  readonly fontSizePx?: number;
  readonly scale?: number;
  readonly radius?: number;
}

export interface RingFeature {
  readonly id: string;
  readonly position: GeoPosition;
  readonly radiusDegrees?: number;
  readonly color?: string;
}

export interface RingLayerStyle {
  readonly color?: string;
  readonly opacity?: number;
  readonly segments?: number;
  readonly radius?: number;
  readonly animate?: boolean;
}

export interface ParticleFeature {
  readonly id: string;
  readonly source: GeoPosition;
  readonly target: GeoPosition;
  readonly speed?: number;
  readonly phase?: number;
  readonly height?: number;
  readonly color?: string;
}

export interface ParticleLayerStyle {
  readonly color?: string;
  readonly size?: number;
  readonly opacity?: number;
  readonly speed?: number;
  readonly height?: number;
  readonly animate?: boolean;
}

export interface HeatmapFeature {
  readonly id: string;
  readonly position: GeoPosition;
  readonly weight?: number;
}

export interface HeatmapLayerStyle {
  readonly lowColor?: string;
  readonly midColor?: string;
  readonly highColor?: string;
  readonly size?: number;
  readonly opacity?: number;
  readonly radius?: number;
  readonly maxWeight?: number;
}

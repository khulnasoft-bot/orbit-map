export interface GeoPosition {
  readonly lat: number;
  readonly lng: number;
  /** Meters above the modeled surface. */
  readonly altitude?: number;
}

export interface Cartesian3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface GeoBounds {
  readonly south: number;
  readonly west: number;
  readonly north: number;
  readonly east: number;
}

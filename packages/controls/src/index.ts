import {
  cartesianToGeo,
  geoToCartesian,
  haversineDistance,
  validateGeoPosition,
  type GeoPosition,
} from '@orbit-map/geo';

export interface CameraPose {
  readonly target: GeoPosition;
  /** Camera distance measured in globe radii. */
  readonly distance: number;
  readonly headingDegrees?: number;
  readonly pitchDegrees?: number;
}

export interface CameraController {
  getPose(): CameraPose;
  setPose(pose: CameraPose, options?: { readonly durationMs?: number }): void;
  fitPositions(
    positions: readonly GeoPosition[],
    options?: { readonly padding?: number; readonly durationMs?: number },
  ): void;
  reset?(options?: { readonly durationMs?: number }): void;
  subscribe?(listener: (pose: CameraPose) => void): () => void;
  dispose(): void;
}

export interface LodLevel {
  readonly maxDistance: number;
  readonly simplifyToleranceDegrees: number;
  readonly arcSegments: number;
}

export const DEFAULT_LOD_LEVELS: readonly LodLevel[] = [
  { maxDistance: 2.2, simplifyToleranceDegrees: 0, arcSegments: 64 },
  { maxDistance: 3.8, simplifyToleranceDegrees: 0.08, arcSegments: 40 },
  { maxDistance: Infinity, simplifyToleranceDegrees: 0.25, arcSegments: 24 },
];

export function selectLodForDistance(
  distance: number,
  levels: readonly LodLevel[] = DEFAULT_LOD_LEVELS,
): LodLevel {
  if (!Number.isFinite(distance) || distance <= 0) {
    throw new RangeError('Camera distance must be a positive finite number.');
  }
  if (levels.length === 0) {
    throw new RangeError('LOD levels must contain at least one entry.');
  }
  for (const level of levels) {
    if (distance <= level.maxDistance) {
      return level;
    }
  }
  return levels[levels.length - 1]!;
}

export const DEFAULT_CAMERA_POSE: CameraPose = {
  target: { lat: 15, lng: 45 },
  distance: 3.2,
  headingDegrees: 0,
  pitchDegrees: 0,
};

/** Computes a deterministic camera pose framing one or more geographic positions. */
export function computeFitPose(
  positions: readonly GeoPosition[],
  options: {
    readonly padding?: number;
    readonly minDistance?: number;
    readonly maxDistance?: number;
  } = {},
): CameraPose {
  if (positions.length === 0) {
    throw new RangeError('fitPositions requires at least one geographic position.');
  }
  const padding = options.padding ?? 1.25;
  if (!Number.isFinite(padding) || padding <= 0) {
    throw new RangeError('Camera padding must be a positive finite number.');
  }
  const minDistance = options.minDistance ?? 1.5;
  const maxDistance = options.maxDistance ?? 6.5;

  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (const pos of positions) {
    validateGeoPosition(pos);
    const vec = geoToCartesian(pos, 1);
    sumX += vec.x;
    sumY += vec.y;
    sumZ += vec.z;
  }

  const length = Math.hypot(sumX, sumY, sumZ);
  const center: GeoPosition =
    length > 1e-6
      ? cartesianToGeo({ x: sumX / length, y: sumY / length, z: sumZ / length })
      : { lat: positions[0]!.lat, lng: positions[0]!.lng };

  let maxAngularSpanMeters = 0;
  for (const pos of positions) {
    const d = haversineDistance(center, pos, 1);
    if (d > maxAngularSpanMeters) maxAngularSpanMeters = d;
  }

  // Convert angular span (radians on unit sphere) to a comfortable camera distance.
  const clampedDistance = Math.min(
    maxDistance,
    Math.max(minDistance, (1.45 + maxAngularSpanMeters * 1.35) * padding),
  );

  return {
    target: center,
    distance: clampedDistance,
    headingDegrees: 0,
    pitchDegrees: 0,
  };
}

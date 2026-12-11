import type { GeoPosition } from '@orbit-map/geo';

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
  fitPositions(positions: readonly GeoPosition[], options?: { readonly padding?: number; readonly durationMs?: number }): void;
  dispose(): void;
}

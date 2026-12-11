import { geoToCartesian, validateGeoPosition } from './coordinates.js';
import type { GeoBounds, GeoPosition } from './types.js';

function perpendicularDistanceDegrees(
  point: GeoPosition,
  lineStart: GeoPosition,
  lineEnd: GeoPosition,
): number {
  const dx = lineEnd.lng - lineStart.lng;
  const dy = lineEnd.lat - lineStart.lat;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) {
    return Math.hypot(point.lng - lineStart.lng, point.lat - lineStart.lat);
  }
  const areaTwice = Math.abs(
    dy * point.lng - dx * point.lat + lineEnd.lng * lineStart.lat - lineEnd.lat * lineStart.lng,
  );
  return areaTwice / Math.sqrt(lengthSq);
}

/**
 * Simplifies a polyline using an iterative Douglas-Peucker pass in degree space.
 * Original coordinates remain intact; returns a new simplified array.
 */
export function simplifyPositions(
  positions: readonly GeoPosition[],
  toleranceDegrees: number,
): GeoPosition[] {
  if (!Number.isFinite(toleranceDegrees) || toleranceDegrees < 0) {
    throw new RangeError('toleranceDegrees must be a non-negative finite number.');
  }
  positions.forEach(validateGeoPosition);
  if (positions.length <= 2 || toleranceDegrees === 0) {
    return positions.map((pos) => ({ ...pos }));
  }

  const keep = new Uint8Array(positions.length);
  keep[0] = 1;
  keep[positions.length - 1] = 1;

  const stack: Array<[number, number]> = [[0, positions.length - 1]];
  while (stack.length > 0) {
    const [startIdx, endIdx] = stack.pop()!;
    if (endIdx - startIdx <= 1) continue;

    const start = positions[startIdx]!;
    const end = positions[endIdx]!;
    let maxDistance = -1;
    let maxIndex = -1;

    for (let i = startIdx + 1; i < endIdx; i += 1) {
      const dist = perpendicularDistanceDegrees(positions[i]!, start, end);
      if (dist > maxDistance) {
        maxDistance = dist;
        maxIndex = i;
      }
    }

    if (maxDistance > toleranceDegrees && maxIndex !== -1) {
      keep[maxIndex] = 1;
      stack.push([startIdx, maxIndex], [maxIndex, endIdx]);
    }
  }

  const result: GeoPosition[] = [];
  for (let i = 0; i < positions.length; i += 1) {
    if (keep[i] === 1) result.push({ ...positions[i]! });
  }
  return result;
}

/** Filters items whose geographic position lies within maxAngularRadians of viewCenter. */
export function filterVisiblePositions<T>(
  items: readonly T[],
  getPosition: (item: T) => GeoPosition,
  viewCenter: GeoPosition,
  maxAngularRadians = Math.PI / 2,
): T[] {
  if (!Number.isFinite(maxAngularRadians) || maxAngularRadians < 0 || maxAngularRadians > Math.PI) {
    throw new RangeError('maxAngularRadians must be finite and between 0 and PI.');
  }
  const centerVec = geoToCartesian(viewCenter, 1);
  const minDot = Math.cos(maxAngularRadians);
  const visible: T[] = [];

  for (const item of items) {
    const pos = getPosition(item);
    const vec = geoToCartesian(pos, 1);
    const dot = vec.x * centerVec.x + vec.y * centerVec.y + vec.z * centerVec.z;
    if (dot >= minDot) {
      visible.push(item);
    }
  }
  return visible;
}

export function computeGeoBounds(positions: readonly GeoPosition[]): GeoBounds {
  if (positions.length === 0) {
    throw new RangeError('computeGeoBounds requires at least one position.');
  }
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const pos of positions) {
    validateGeoPosition(pos);
    if (pos.lat < minLat) minLat = pos.lat;
    if (pos.lat > maxLat) maxLat = pos.lat;
    if (pos.lng < minLng) minLng = pos.lng;
    if (pos.lng > maxLng) maxLng = pos.lng;
  }

  return { south: minLat, west: minLng, north: maxLat, east: maxLng };
}

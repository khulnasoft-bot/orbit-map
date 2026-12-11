export type GeoJSONGeometry =
  | { readonly type: 'Point'; readonly coordinates: readonly [number, number] }
  | { readonly type: 'MultiPoint'; readonly coordinates: readonly (readonly [number, number])[] }
  | { readonly type: 'LineString'; readonly coordinates: readonly (readonly [number, number])[] }
  | {
      readonly type: 'MultiLineString';
      readonly coordinates: readonly (readonly (readonly [number, number])[])[];
    }
  | {
      readonly type: 'Polygon';
      readonly coordinates: readonly (readonly (readonly [number, number])[])[];
    }
  | {
      readonly type: 'MultiPolygon';
      readonly coordinates: readonly (readonly (readonly (readonly [number, number])[])[])[];
    }
  | { readonly type: 'GeometryCollection'; readonly geometries: readonly GeoJSONGeometry[] };

export interface GeoJSONFeature {
  readonly type: 'Feature';
  readonly id?: string | number;
  readonly geometry: GeoJSONGeometry | null;
  readonly properties: Record<string, unknown> | null;
}

export interface GeoJSONFeatureCollection {
  readonly type: 'FeatureCollection';
  readonly features: readonly GeoJSONFeature[];
}

export interface DatasetManifest {
  readonly id: string;
  readonly version: string;
  readonly schemaVersion: string;
  readonly generatedAt: string;
  readonly sourceUrls: readonly string[];
  readonly license: string;
  readonly attribution: string;
  readonly checksum?: string;
  readonly dataKind: 'synthetic' | 'observed' | 'curated' | 'inferred' | 'simulated';
}

export interface ParseGeoJSONOptions {
  readonly maxBytes?: number;
  readonly signal?: AbortSignal;
}

export const DEFAULT_MAX_GEOJSON_BYTES = 5 * 1024 * 1024;

function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw signal.reason instanceof Error
      ? signal.reason
      : new DOMException('GeoJSON parsing was aborted.', 'AbortError');
  }
}

function isPosition(value: unknown): value is readonly [number, number] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1]) &&
    value[0] >= -180 &&
    value[0] <= 180 &&
    value[1] >= -90 &&
    value[1] <= 90
  );
}

function validateGeometry(geometry: unknown): geometry is GeoJSONGeometry {
  if (!geometry || typeof geometry !== 'object') return false;
  const candidate = geometry as Record<string, unknown>;
  if (candidate.type === 'GeometryCollection') {
    return Array.isArray(candidate.geometries) && candidate.geometries.every(validateGeometry);
  }
  if (candidate.type === 'Point') return isPosition(candidate.coordinates);
  if (candidate.type === 'MultiPoint' || candidate.type === 'LineString') {
    return Array.isArray(candidate.coordinates) && candidate.coordinates.every(isPosition);
  }
  if (candidate.type === 'MultiLineString' || candidate.type === 'Polygon') {
    return (
      Array.isArray(candidate.coordinates) &&
      candidate.coordinates.every((ring) => Array.isArray(ring) && ring.every(isPosition))
    );
  }
  if (candidate.type === 'MultiPolygon') {
    return (
      Array.isArray(candidate.coordinates) &&
      candidate.coordinates.every(
        (polygon) =>
          Array.isArray(polygon) &&
          polygon.every((ring) => Array.isArray(ring) && ring.every(isPosition)),
      )
    );
  }
  return false;
}

export function parseGeoJSON(
  input: string | unknown,
  options: ParseGeoJSONOptions = {},
): GeoJSONFeatureCollection {
  assertNotAborted(options.signal);
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_GEOJSON_BYTES;
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    throw new RangeError('maxBytes must be a positive finite number.');
  }
  if (typeof input === 'string') {
    const byteLength = new TextEncoder().encode(input).byteLength;
    if (byteLength > maxBytes) {
      throw new RangeError(
        `GeoJSON input (${byteLength} bytes) exceeds maximum allowed limit (${maxBytes} bytes).`,
      );
    }
  }
  const value: unknown = typeof input === 'string' ? JSON.parse(input) : input;
  assertNotAborted(options.signal);

  if (!value || typeof value !== 'object')
    throw new TypeError('GeoJSON input must be an object or JSON string.');
  const collection = value as Record<string, unknown>;
  if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
    throw new TypeError('Expected a GeoJSON FeatureCollection.');
  }
  const features = collection.features.map((feature, index): GeoJSONFeature => {
    if (index % 250 === 0) assertNotAborted(options.signal);
    if (!feature || typeof feature !== 'object')
      throw new TypeError(`Feature at index ${index} must be an object.`);
    const candidate = feature as Record<string, unknown>;
    if (candidate.type !== 'Feature')
      throw new TypeError(`Feature at index ${index} has an invalid type.`);
    if (candidate.geometry !== null && !validateGeometry(candidate.geometry)) {
      throw new TypeError(`Feature at index ${index} has invalid or unsupported geometry.`);
    }
    const properties =
      candidate.properties === null || candidate.properties === undefined
        ? null
        : typeof candidate.properties === 'object' && !Array.isArray(candidate.properties)
          ? (candidate.properties as Record<string, unknown>)
          : (() => {
              throw new TypeError(
                `Feature at index ${index} properties must be an object or null.`,
              );
            })();
    return {
      type: 'Feature',
      ...(typeof candidate.id === 'string' || typeof candidate.id === 'number'
        ? { id: candidate.id }
        : {}),
      geometry: candidate.geometry as GeoJSONGeometry | null,
      properties,
    };
  });
  return { type: 'FeatureCollection', features };
}

function isAllowedSourceUrl(raw: string): boolean {
  if (!raw.trim()) return false;
  if (raw.startsWith('/')) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateDatasetManifest(value: unknown): asserts value is DatasetManifest {
  if (!value || typeof value !== 'object')
    throw new TypeError('Dataset manifest must be an object.');
  const manifest = value as Record<string, unknown>;
  for (const key of [
    'id',
    'version',
    'schemaVersion',
    'generatedAt',
    'license',
    'attribution',
  ] as const) {
    if (typeof manifest[key] !== 'string' || manifest[key].trim() === '')
      throw new TypeError(`Manifest field '${key}' is required.`);
  }
  if (
    !Array.isArray(manifest.sourceUrls) ||
    !manifest.sourceUrls.every((item) => typeof item === 'string' && isAllowedSourceUrl(item))
  ) {
    throw new TypeError(
      'Manifest sourceUrls must be an array of valid http(s) URLs or relative paths.',
    );
  }
  if (
    !['synthetic', 'observed', 'curated', 'inferred', 'simulated'].includes(
      String(manifest.dataKind),
    )
  ) {
    throw new TypeError('Manifest dataKind is invalid.');
  }
}

export * from './snapshot.js';
export * from './worker.js';

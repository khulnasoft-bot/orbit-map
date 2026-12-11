import {
  DEFAULT_MAX_GEOJSON_BYTES,
  parseGeoJSON,
  validateDatasetManifest,
  type GeoJSONFeature,
  type GeoJSONFeatureCollection,
  type ParseGeoJSONOptions,
} from './index.js';

export interface ParseGeoJSONAsyncOptions extends ParseGeoJSONOptions {
  /** Number of features validated per event-loop slice when running asynchronously on main thread. */
  readonly chunkSize?: number;
  /** Optional Web Worker script URL when running in a browser environment. */
  readonly workerUrl?: string | URL;
}

export type DataWorkerRequest =
  | {
      readonly id: string;
      readonly kind: 'parseGeoJSON';
      readonly payload: string | unknown;
      readonly maxBytes?: number;
    }
  | {
      readonly id: string;
      readonly kind: 'validateManifest';
      readonly payload: unknown;
    };

export type DataWorkerResponse =
  | {
      readonly id: string;
      readonly ok: true;
      readonly result: GeoJSONFeatureCollection | true;
    }
  | {
      readonly id: string;
      readonly ok: false;
      readonly error: string;
    };

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function createAbortError(signal?: AbortSignal): Error {
  return signal?.reason instanceof Error
    ? signal.reason
    : new DOMException('GeoJSON worker parsing was aborted.', 'AbortError');
}

function runWorkerRequest(
  request: DataWorkerRequest,
  workerUrl: string | URL,
  signal?: AbortSignal,
) {
  return new Promise<GeoJSONFeatureCollection>((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError(signal));
      return;
    }
    const worker = new Worker(workerUrl, { type: 'module' });
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
      worker.terminate();
    };
    const onAbort = () => {
      cleanup();
      reject(createAbortError(signal));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    worker.addEventListener('message', (event: MessageEvent<DataWorkerResponse>) => {
      if (event.data.id !== request.id) return;
      cleanup();
      if (event.data.ok) {
        resolve(event.data.result as GeoJSONFeatureCollection);
      } else {
        reject(new Error(event.data.error));
      }
    });
    worker.addEventListener('error', (event) => {
      cleanup();
      reject(new Error(event.message || 'Data worker execution failed.'));
    });
    worker.postMessage(request);
  });
}

/**
 * Pure worker message handler suitable for `self.addEventListener('message', ...)` inside Web Workers.
 */
export function handleDataWorkerMessage(request: DataWorkerRequest): DataWorkerResponse {
  try {
    if (request.kind === 'parseGeoJSON') {
      const result = parseGeoJSON(request.payload, { maxBytes: request.maxBytes });
      return { id: request.id, ok: true, result };
    }
    validateDatasetManifest(request.payload);
    return { id: request.id, ok: true, result: true };
  } catch (error: unknown) {
    return {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Cancellable, non-blocking GeoJSON parser.
 * Uses a dedicated Web Worker when `workerUrl` and `Worker` are available, otherwise validates
 * features in cooperative async chunks so large collections remain responsive and cancellable.
 */
export async function parseGeoJSONAsync(
  input: string | unknown,
  options: ParseGeoJSONAsyncOptions = {},
): Promise<GeoJSONFeatureCollection> {
  if (options.signal?.aborted) {
    throw createAbortError(options.signal);
  }
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_GEOJSON_BYTES;
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    throw new RangeError('maxBytes must be a positive finite number.');
  }
  const chunkSize = options.chunkSize ?? 500;
  if (!Number.isInteger(chunkSize) || chunkSize < 1) {
    throw new RangeError('chunkSize must be a positive integer.');
  }

  if (options.workerUrl && typeof Worker !== 'undefined') {
    const request: DataWorkerRequest = {
      id: `geojson-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      kind: 'parseGeoJSON',
      payload: input,
      maxBytes,
    };
    return runWorkerRequest(request, options.workerUrl, options.signal);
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
  if (options.signal?.aborted) {
    throw createAbortError(options.signal);
  }
  if (!value || typeof value !== 'object') {
    throw new TypeError('GeoJSON input must be an object or JSON string.');
  }
  const rawCollection = value as Record<string, unknown>;
  if (rawCollection.type !== 'FeatureCollection' || !Array.isArray(rawCollection.features)) {
    throw new TypeError('Expected a GeoJSON FeatureCollection.');
  }

  const validatedFeatures: GeoJSONFeature[] = [];
  for (let start = 0; start < rawCollection.features.length; start += chunkSize) {
    if (options.signal?.aborted) {
      throw createAbortError(options.signal);
    }
    const slice = rawCollection.features.slice(start, start + chunkSize);
    const parsedSlice = parseGeoJSON(
      { type: 'FeatureCollection', features: slice },
      { maxBytes: Number.MAX_SAFE_INTEGER, signal: options.signal },
    );
    validatedFeatures.push(...parsedSlice.features);
    if (start + chunkSize < rawCollection.features.length) {
      await yieldToEventLoop();
    }
  }

  return { type: 'FeatureCollection', features: validatedFeatures };
}

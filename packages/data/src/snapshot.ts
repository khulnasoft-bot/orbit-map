import { validateDatasetManifest, type DatasetManifest } from './index.js';

export interface SnapshotRecord {
  readonly id: string;
}

export interface DatasetSnapshot<TRecord extends SnapshotRecord = SnapshotRecord> {
  readonly manifest: DatasetManifest;
  readonly digest: string;
  readonly count: number;
  readonly recordsById: Readonly<Record<string, TRecord>>;
}

export interface DatasetSnapshotDiff {
  readonly addedIds: readonly string[];
  readonly removedIds: readonly string[];
  readonly modifiedIds: readonly string[];
  readonly unchangedCount: number;
  readonly digestChanged: boolean;
}

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys
    .filter((key) => obj[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${canonicalStringify(obj[key])}`)
    .join(',')}}`;
}

/** Deterministic 64-bit FNV-1a digest over canonical JSON, safe in both browser and Node. */
export function computeCanonicalDigest(value: unknown): string {
  const input = canonicalStringify(value);
  let hashA = 0x811c9dc5;
  let hashB = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    hashA = Math.imul(hashA ^ code, 0x01000193) >>> 0;
    hashB = Math.imul(hashB ^ (code + i), 0x85ebca6b) >>> 0;
  }
  return `${hashA.toString(16).padStart(8, '0')}${hashB.toString(16).padStart(8, '0')}`;
}

export function createDatasetSnapshot<TRecord extends SnapshotRecord>(
  manifest: DatasetManifest,
  records: readonly TRecord[],
): DatasetSnapshot<TRecord> {
  validateDatasetManifest(manifest);
  const recordsById: Record<string, TRecord> = {};
  const sortedIds: string[] = [];

  for (const record of records) {
    if (!record.id.trim()) {
      throw new TypeError('Snapshot record id must be non-empty.');
    }
    if (Object.prototype.hasOwnProperty.call(recordsById, record.id)) {
      throw new TypeError(`Duplicate snapshot record id: ${record.id}`);
    }
    recordsById[record.id] = record;
    sortedIds.push(record.id);
  }
  sortedIds.sort();

  const orderedRecords = sortedIds.map((id) => recordsById[id]);
  const digest = computeCanonicalDigest({
    id: manifest.id,
    version: manifest.version,
    schemaVersion: manifest.schemaVersion,
    records: orderedRecords,
  });

  return {
    manifest,
    digest,
    count: sortedIds.length,
    recordsById,
  };
}

export function diffDatasetSnapshots<TRecord extends SnapshotRecord>(
  previous: DatasetSnapshot<TRecord>,
  next: DatasetSnapshot<TRecord>,
): DatasetSnapshotDiff {
  const addedIds: string[] = [];
  const removedIds: string[] = [];
  const modifiedIds: string[] = [];
  let unchangedCount = 0;

  for (const id of Object.keys(next.recordsById)) {
    if (!Object.prototype.hasOwnProperty.call(previous.recordsById, id)) {
      addedIds.push(id);
    } else if (
      computeCanonicalDigest(previous.recordsById[id]) !==
      computeCanonicalDigest(next.recordsById[id])
    ) {
      modifiedIds.push(id);
    } else {
      unchangedCount += 1;
    }
  }

  for (const id of Object.keys(previous.recordsById)) {
    if (!Object.prototype.hasOwnProperty.call(next.recordsById, id)) {
      removedIds.push(id);
    }
  }

  addedIds.sort();
  removedIds.sort();
  modifiedIds.sort();

  return {
    addedIds,
    removedIds,
    modifiedIds,
    unchangedCount,
    digestChanged: previous.digest !== next.digest,
  };
}

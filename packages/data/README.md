# @orbit-map/data

GeoJSON parsing, validation, worker-compatible async parsing, snapshots, and dataset manifest primitives.

## Supported formats

- **GeoJSON**: `FeatureCollection` containing `Point`, `MultiPoint`, `LineString`, `MultiLineString`, `Polygon`, `MultiPolygon`, and `GeometryCollection` geometries, with bounded coordinate validation, `maxBytes` size limits (5 MiB default), and `AbortSignal` cancellation (`parseGeoJSON` and non-blocking `parseGeoJSONAsync` / `handleDataWorkerMessage`).
- **TopoJSON**: Explicitly deferred post-`0.1.0` so the GeoJSON ingestion and provenance pipeline remains small, strict, and deterministic first.
- **Dataset Manifests**: Validated at runtime by `validateDatasetManifest` against the schema in `dataset-manifest.schema.json`.
- **Snapshots & Diffs**: Deterministic canonical digests (`computeCanonicalDigest`), `createDatasetSnapshot`, and `diffDatasetSnapshots`.

Status: pre-release `0.1.0`. See the root README and `AGENTS.md` for repository-wide conventions.

# Changelog

All notable changes to OrbitMap will be documented here.

## Unreleased

- Initial monorepo scaffold.
- Core map lifecycle, `bindEvents` renderer hook, capability metadata, and typed renderer/layer contracts.
- Three.js globe adapter with camera controller (`setPose`/`fitPositions`/`reset`), raycast feature picking, theme/effects switching, `prefers-reduced-motion` support, and WebGL context-loss recovery.
- Batched `PointsLayer`, `ArcsLayer`, `PathsLayer`, `PolygonsLayer`, `LabelsLayer` (`declutterLabels`), and `RingsLayer` with per-feature colors, picking index maps, and leak-free `updateData`/`setStyle` resource disposal.
- Geographic Douglas-Peucker simplification (`simplifyPositions`), hemisphere culling (`filterVisiblePositions`), and `computeGeoBounds`.
- Network multi-hop subgraph traversal, feature search, semantic type colors, and selection highlighting.
- GeoJSON `maxBytes` / `AbortSignal` guards, Dataset Manifest JSON Schema, and deterministic dataset snapshot/diffing (`createDatasetSnapshot`, `diffDatasetSnapshots`).
- Synthetic 1k/10k/100k benchmark fixtures (`scripts/benchmark.mjs`), package export verification (`scripts/verify-packages.mjs`), and `low` render quality profile.
- Synthetic network-atlas application with feature search, details panel, guided tour, theme/effects toggles, local JSON/GeoJSON import, PNG export, and WebGL fallback.

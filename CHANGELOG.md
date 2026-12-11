# Changelog

All notable changes to OrbitMap will be documented here.

## Unreleased

- Initial monorepo scaffold.
- Core map lifecycle, `bindEvents` renderer hook, capability metadata, and typed renderer/layer contracts.
- Three.js globe adapter with camera controller (`setPose`/`fitPositions`/`reset`/`subscribe`), raycast feature picking, theme/effects switching, `prefers-reduced-motion` support, WebGL context-loss recovery, and deterministic NDC projection baseline tests.
- Batched `PointsLayer`, `ArcsLayer`, `PathsLayer` (with optional `simplifyToleranceDegrees` and `visibleFromPosition` hemisphere culling preserving `getOriginalData()`), `PolygonsLayer`, `LabelsLayer` (`declutterLabels`), `RingsLayer`, zero-allocation `ParticlesLayer`, and color-ramped `HeatmapLayer`.
- Geographic Douglas-Peucker simplification (`simplifyPositions`), hemisphere culling (`filterVisiblePositions`), and `computeGeoBounds`.
- Camera-distance LOD selection (`LodLevel`, `DEFAULT_LOD_LEVELS`, `selectLodForDistance`) wired into `NetworkLayer.applyLodForDistance` and `apps/network-atlas`.
- Network multi-hop subgraph traversal, feature search, semantic type colors, and selection highlighting.
- GeoJSON `maxBytes` / `AbortSignal` guards, worker-compatible `parseGeoJSONAsync` / `handleDataWorkerMessage`, Dataset Manifest JSON Schema, and deterministic dataset snapshot/diffing (`createDatasetSnapshot`, `diffDatasetSnapshots`).
- Synthetic 1k/10k/100k benchmark fixtures (`scripts/benchmark.mjs`), headless Chromium WebGL/SwiftShader baseline, golden PNG pixel-diff visual regression baseline (`tests/visual-baseline/globe-canvas-980x734.png`), automated browser verification (`scripts/verify-browser.mjs`), package export verification (`scripts/verify-packages.mjs`), `npm pack` consumer tarball smoke test (`scripts/smoke-pack.mjs`), `npm publish --dry-run` verification, `package-lock.json`, Node 22/24 + Chromium/Firefox/macOS-WebKit CI workflow, runnable Vite example projects (`examples/basic-globe`, `examples/network-connections`), and automated renderer context-loss / reduced-motion / `low` quality profile tests.
- Synthetic network-atlas application with feature search, Recharts peer latency visualization, details panel, guided tour, theme/effects toggles, local JSON/GeoJSON import, PNG export, responsive `390px` mobile header/drawer layout, WebGL context-restored UI recovery, and WebGL fallback.

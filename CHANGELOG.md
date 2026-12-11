# Changelog

All notable changes to OrbitMap will be documented here.

## Unreleased

- Initial monorepo scaffold.
- Added a reusable hardware-GPU baseline harness (`pnpm run measure:gpu`) capturing frame p50/p95/FPS, CPU, memory, GPU renderer, and live WebGL allocation counts, with regression tests and a hardware-results template in `docs/architecture/performance-budgets.md`; no physical GPU baseline has been captured yet.
- Added emulated iOS/Android touch verification to the CI browser matrix (`devices['iPhone 15']` on WebKit and `devices['Pixel 7']` on Chromium), covering drawer taps, theme toggle, feature selection, canvas touch state, and zero overflow; documented tested profiles and the remaining physical-device validation gap in `docs/responsive-mobile-testing.md`.
- Completed the CI browser matrix: build now runs before typecheck/tests on clean checkouts, Firefox runs under Xvfb for software WebGL, WebKit's exact context-loss console warning is explicitly allowlisted, and browser-specific policy regression tests (`pnpm run test:browser-matrix`) cover all three engines. CI run `48714635928` passed Chromium, Firefox, and WebKit.
- Migrated the workspace from npm to pnpm: pinned Node `22.12.0` (`.nvmrc`, `engines.node >=22.12.0`) and pnpm `10.34.9` (`packageManager`, Corepack, `.npmrc` `engine-strict`), `pnpm-workspace.yaml` with `workspace:*` internal deps, a committed `pnpm-lock.yaml`, CI using `pnpm install --frozen-lockfile`, and a deterministic `pnpm run verify:toolchain` check; stale `package-lock.json` and `bun.lock` removed.
- Core map lifecycle, `bindEvents` renderer hook, capability metadata, and typed renderer/layer contracts.
- Three.js globe adapter with camera controller (`setPose`/`fitPositions`/`reset`/`subscribe`), raycast feature picking, theme/effects switching, `prefers-reduced-motion` support, WebGL context-loss recovery, and deterministic NDC projection baseline tests.
- Batched `PointsLayer`, `ArcsLayer`, `PathsLayer` (with optional `simplifyToleranceDegrees` and `visibleFromPosition` hemisphere culling preserving `getOriginalData()`), `PolygonsLayer`, `LabelsLayer` (`declutterLabels`), `RingsLayer`, zero-allocation `ParticlesLayer`, and color-ramped `HeatmapLayer`.
- Geographic Douglas-Peucker simplification (`simplifyPositions`), hemisphere culling (`filterVisiblePositions`), and `computeGeoBounds`.
- Camera-distance LOD selection (`LodLevel`, `DEFAULT_LOD_LEVELS`, `selectLodForDistance`) wired into `NetworkLayer.applyLodForDistance` and `apps/network-atlas`.
- Network multi-hop subgraph traversal, feature search, semantic type colors, and selection highlighting.
- GeoJSON `maxBytes` / `AbortSignal` guards, worker-compatible `parseGeoJSONAsync` / `handleDataWorkerMessage`, Dataset Manifest JSON Schema, and deterministic dataset snapshot/diffing (`createDatasetSnapshot`, `diffDatasetSnapshots`).
- Synthetic 1k/10k/100k benchmark fixtures (`scripts/benchmark.mjs`), headless Chromium WebGL/SwiftShader baseline, golden PNG pixel-diff visual regression baseline (`tests/visual-baseline/globe-canvas-980x734.png`), automated browser verification (`scripts/verify-browser.mjs`), package export verification (`scripts/verify-packages.mjs`), `pnpm pack` consumer tarball smoke test (`scripts/smoke-pack.mjs`), `pnpm publish --dry-run` verification, `pnpm-lock.yaml`, pinned Node 22.12.0/24.22.2 + Chromium/Firefox/macOS-WebKit CI workflow, runnable Vite example projects (`examples/basic-globe`, `examples/network-connections`), and automated renderer context-loss / reduced-motion / `low` quality profile tests.
- Synthetic network-atlas application with feature search, Recharts peer latency visualization, details panel, guided tour, theme/effects toggles, local JSON/GeoJSON import, PNG export, responsive `390px` mobile header/drawer layout, WebGL context-restored UI recovery, and WebGL fallback.

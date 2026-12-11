# OrbitMap Task Checklist

Status convention: `[ ]` not started, `[-]` in progress, `[x]` verified complete. Do not mark a task complete until its acceptance evidence exists.

## P0 — Foundation

- [-] P0-01 Confirm project/package naming and registry availability (`npm view` on `registry.npmjs.org` returned `E404 Not Found` for `orbit-map` and all 11 `@orbit-map/*` packages on `2026-12-11`; npm org registration and trademark clearance remain manual).
- [x] P0-02 Confirm repository owner, URL, license, and release contact (repository URL `https://github.com/khulnasoft/orbit-map.git`, bugs, homepage, and security contact `security@orbit-map.dev` configured across manifests and `SECURITY.md`).
- [x] P0-03 Install pinned Node/package-manager toolchain and commit lockfile (Node `22.12.0` pinned in `.nvmrc` with `engines.node >=22.12.0`; pnpm `10.34.9` pinned via `packageManager` and installed via Corepack, with `.npmrc` `engine-strict` and `pnpm-workspace.yaml`; internal deps use `workspace:*`; `pnpm-lock.yaml` committed at `lockfileVersion: 9.0` and clean `pnpm install --frozen-lockfile` verified; `pnpm run verify:toolchain` checks manifests, CI and lockfile consistency; CI pins Node `22.12.0`/`24.22.2` and pnpm `10.34.9`; stale `package-lock.json` and `bun.lock` removed).
- [x] P0-04 Install dependencies and verify clean workspace install (verified via `install_applet_dependencies` across all 12 workspaces).
- [x] P0-05 Verify every package builds from a clean checkout (verified via `pnpm run build` building all 11 packages in topological order plus `apps/network-atlas`).
- [x] P0-06 Add CI matrix for supported Node LTS/browser targets (`.github/workflows/ci.yml` defines a pinned Node `["22.12.0", "24.22.2"]` LTS `quality` matrix using pnpm `10.34.9` and `pnpm install --frozen-lockfile`, plus a `browser-e2e` matrix for `ubuntu-latest` Chromium, `ubuntu-latest` Firefox under Xvfb, and `macos-latest` WebKit; CI run `48714635928` passed all five jobs, including all three browsers).
- [x] P0-07 Add Changesets release workflow and npm provenance configuration (`.changeset/config.json` and `.github/workflows/release.yml` configured with pnpm workspaces, `pnpm exec changeset publish`, and `NPM_CONFIG_PROVENANCE=true`).

## P1 — Geospatial foundation

- [x] P1-01 Specify public coordinate conventions and units (`GeoPosition`, `Cartesian3`, `geoToCartesian`, `EARTH_MEAN_RADIUS_METERS`, and `normalizeLongitude` documented in `docs/architecture/overview.md` and `packages/geo/README.md`).
- [x] P1-02 Add latitude/longitude validation and longitude normalization tests (`validateGeoPosition`, `normalizeLongitude` verified in `packages/geo/src/coordinates.test.ts`).
- [x] P1-03 Add WGS84-to-unit-sphere conversion tests (`geoToCartesian` origin, altitude, polar, and non-trivial coordinate tests pass).
- [x] P1-04 Add inverse conversion tests (`cartesianToGeo` round-trip test passes within 8 decimal places).
- [x] P1-05 Implement stable spherical interpolation, including near-equal and antipodal points (`interpolateGreatCircle` near-equal, coincident, and antipodal fallback verified in `packages/geo/src/geodesic.test.ts`).
- [x] P1-06 Add great-circle distance and arc sampling (`haversineDistance` and `interpolateGreatCircle` verified in `packages/geo/src/geodesic.test.ts`).
- [x] P1-07 Add dateline, polar, zero-length and invalid-input fixtures (dateline, polar, zero-length, antipodal, and invalid-input tests pass in `coordinates.test.ts` and `geodesic.test.ts`).

## P2 — Core and renderer

- [x] P2-01 Complete map state machine and error states (`MapInstance` lifecycle including `failed`, `error` event, post-destroy rejection, and event forwarding verified in `packages/core/src/map.test.ts`).
- [x] P2-02 Verify mount/destroy idempotency and cleanup (verified in `packages/core/src/map.test.ts` and `packages/renderer-three/src/three-renderer.test.ts`).
- [x] P2-03 Add renderer capability detection and descriptive WebGL failure (`ThreeRendererAdapter.capabilities` and actionable WebGL error verified in `packages/renderer-three/src/three-renderer.test.ts`).
- [x] P2-04 Add context-lost/context-restored handling (`webglcontextlost` / `webglcontextrestored` pause/recovery, error emission, and listener cleanup verified in `packages/renderer-three/src/three-renderer.test.ts`; live Safari/WebKit browser check tracked under `P7-06`).
- [x] P2-05 Add camera state API and deterministic camera tests (`CameraController` + `computeFitPose` implemented across `@orbit-map/controls` and `@orbit-map/renderer-three`; deterministic tests pass in `packages/controls/src/index.test.ts`).
- [x] P2-06 Add visual regression baseline for the globe (deterministic Three.js NDC projection tests in `projection-baseline.test.ts` plus committed golden PNG `tests/visual-baseline/globe-canvas-980x734.png` and automated RGBA pixel-diff check in `scripts/verify-browser.mjs` passing at `0.00%` diff).

## P3 — Layer system

- [x] P3-01 Formalize layer lifecycle and ownership rules (`MapLayer` contract in `@orbit-map/core` and unmount/dispose lifecycle verified in `packages/layers/src/*.test.ts`).
- [x] P3-02 Implement batched points with feature-index mapping (`PointsLayer` batches positions and vertex colors into `BufferGeometry` with `orbitMapFeatureIds` / `getFeatureIdAt` mapping).
- [x] P3-03 Implement batched arcs and route geometry (`ArcsLayer` and `PathsLayer` batch all segments into single `LineSegments` `BufferGeometry` objects with picking index maps).
- [x] P3-04 Implement path and polygon layers (`PathsLayer` and `PolygonsLayer` implemented and verified in `paths-layer.test.ts` and `extra-layers.test.ts`).
- [x] P3-05 Implement labels, decluttering and picking (`LabelsLayer`, deterministic `declutterLabels`, and 3D raycast picking implemented and verified).
- [x] P3-06 Implement rings, particles and heatmaps (`RingsLayer`, zero-allocation `ParticlesLayer`, and color-ramped `HeatmapLayer` implemented and verified in `packages/layers/src/extra-layers.test.ts`).
- [x] P3-07 Test visibility toggles and repeated updates for resource leaks (visibility toggles, `updateData()`, `setStyle()`, and geometry/material disposal verified across layer test suites).

## P4 — Network domain

- [x] P4-01 Complete node, edge, cable, landing-point and facility models (`NetworkNode`, `NetworkConnection`, `NetworkDataset` defined in `packages/network/src/model.ts`).
- [x] P4-02 Validate unique IDs and edge endpoint references (`validateNetworkDataset` verified in `packages/network/src/network.test.ts`).
- [x] P4-03 Keep physical, logical and simulated connectivity distinct (`submarine` requires route geometry, `backbone`/`terrestrial`/`peering` and `DataConfidence` are distinct).
- [x] P4-04 Add graph traversal and connected-feature selection (`getConnectedNodeIds`, `getNodeConnections`, `getConnectedSubgraph`, and `searchNetworkFeatures` verified in `network.test.ts`).
- [x] P4-05 Add network layer selection/highlighting and legend semantics (`NetworkLayer` type colors, `setSelectedFeature` subgraph highlighting, and UI legend verified).

## P5 — Data pipeline

- [x] P5-01 Complete GeoJSON Feature/FeatureCollection parsing (`parseGeoJSON` verified for all 7 GeoJSON geometry types + null geometry in `packages/data/src/index.test.ts`).
- [x] P5-02 Add TopoJSON support or explicitly defer it with documentation (TopoJSON explicitly deferred post-`0.1.0` in `packages/data/README.md`).
- [x] P5-03 Define dataset manifest schema and JSON Schema (`DatasetManifest` validator and `packages/data/dataset-manifest.schema.json` present).
- [x] P5-04 Add license/attribution validation gate (`validateDatasetManifest` requires `license`, `attribution`, and safe `sourceUrls`, verified in `packages/data/src/index.test.ts`).
- [x] P5-05 Add dataset snapshot/versioning and diff model (`createDatasetSnapshot`, `computeCanonicalDigest`, and `diffDatasetSnapshots` verified in `packages/data/src/snapshot.test.ts`).
- [x] P5-06 Add safe file import limits and cancellation (`maxBytes` 5 MiB default limit and `AbortSignal` cancellation verified in `packages/data/src/index.test.ts`).

## P6 — Application

- [x] P6-01 Complete layer sidebar and visibility settings (sidebar and node/connection visibility toggles implemented in `apps/network-atlas/src/App.tsx`).
- [x] P6-02 Add search, details panel and feature selection (search filter, node list, 3D globe picking, and connected-links details panel implemented in `apps/network-atlas`).
- [x] P6-03 Add theme/effects controls and legend (dark/light theme, atmosphere, auto-rotate toggles, and feature legend implemented).
- [x] P6-04 Add guided tour and camera bookmarks (tour stops, Prev/Play-Pause/Next controls, and smooth fly-to implemented in `apps/network-atlas/src/App.tsx`).
- [x] P6-05 Add data import, export and source attribution UI (local `.json`/`.geojson` import with 5 MiB guard, PNG export via `@orbit-map/export`, restore demo, and provenance card implemented).
- [-] P6-06 Add responsive/mobile interaction behavior (CSS breakpoints, wrapping mobile topbar, collapsible mobile controls drawer, `touch-action: none` canvas handling, `390x844` zero-overflow check, and emulated iPhone 15/WebKit + Pixel 7/Chromium touch checks passing in CI run `48716592594`; physical iOS Safari and Android Chrome hardware validation remains blocked by device availability — see `docs/responsive-mobile-testing.md`).

## P7 — Performance and reliability

- [x] P7-01 Create repeatable 1k/10k/100k feature benchmark fixtures (`generateSyntheticPointFeatures` / `generateSyntheticArcFeatures` and `scripts/benchmark.mjs` verified).
- [-] P7-02 Record baseline FPS, CPU, memory and GPU resource counts (Node.js CPU timings, zero-retention counts, and headless Chromium/SwiftShader `p50`/`p95`/heap baseline recorded in `docs/architecture/performance-budgets.md`; reusable `pnpm run measure:gpu` harness with frame/CPU/memory/WebGL-allocation counters added; physical hardware GPU capture remains blocked by device availability — results table pending).
- [x] P7-03 Add LOD, geometry simplification and spatial filtering (`simplifyPositions`, `filterVisiblePositions`, `computeGeoBounds`, `selectLodForDistance` / `DEFAULT_LOD_LEVELS`, `PathsLayer` `simplifyToleranceDegrees`, `PointsLayer`/`PathsLayer` `visibleFromPosition` hemisphere culling preserving `getOriginalData()`, `CameraController.subscribe`, `NetworkLayer.applyLodForDistance`, and reactive camera LOD in `apps/network-atlas` verified across unit tests).
- [x] P7-04 Move expensive parsing/geometry work to workers (`parseGeoJSONAsync` cancellable chunked parser + `handleDataWorkerMessage` worker handler verified in `packages/data/src/worker.test.ts`).
- [x] P7-05 Test reduced-motion and low-quality profiles (`qualityProfile: 'low'` pixel ratio/antialias caps and `prefers-reduced-motion` auto-rotate/snap verified in `packages/renderer-three/src/three-renderer.test.ts`).
- [x] P7-06 Test Safari/WebKit and WebGL context recovery (headless Chromium `WEBGL_lose_context` loss, `preventDefault()` handling, animation pause, `error` event emission, `webglcontextrestored` recovery, and `ready` event UI/render restoration verified in `three-renderer.test.ts` and `verify-browser.mjs`; Safari/WebKit WebGL behavior and low-memory caveats documented in `docs/architecture/safari-webgl-context-loss.md`).

## P8 — Publishing

- [x] P8-01 Add API docs and runnable examples for each public package (`docs/specifications/public-api.md`, package READMEs, runnable Vite apps in `examples/basic-globe` & `examples/network-connections`, and the static documentation portal in `apps/docs` covering all 11 publishable packages and architecture guides fully implemented and built).
- [x] P8-02 Add package README, keywords, provenance and export validation (`scripts/verify-packages.mjs` validates all 11 packages' ESM exports, types, `dist/` artifacts, `sideEffects`, `README.md`, and `LICENSE`).
- [x] P8-03 Verify license files and third-party notices (root `LICENSE`, `NOTICE`, and per-package `LICENSE` files present).
- [x] P8-04 Run pack/install smoke test for every publishable package (`pnpm run smoke:pack` runs `pnpm pack` across all 11 packages, unpacks tarballs into an isolated consumer directory, and verifies ESM imports).
- [-] P8-05 Publish `0.1.0` prerelease and verify consumer installation (`pnpm --filter './packages/*' publish --dry-run --no-git-checks --force` verified tarball contents for all 11 `@orbit-map/*` packages; live registry publish requires `NPM_TOKEN` and npm org ownership).

## Workspace & build verification

- [x] S-01 Install workspace dependencies and commit lockfile (dependencies installed across all 13 pnpm workspace projects; `pnpm-lock.yaml` generated at `lockfileVersion: 9.0`; clean `pnpm install --frozen-lockfile` from the committed lockfile verified under the pinned toolchain).
- [x] S-02 Run `pnpm run format:check` (verified passing via Prettier after formatting).
- [x] S-03 Run `pnpm run typecheck` (all 12 workspaces pass strict `tsc --noEmit`).
- [x] S-04 Run `pnpm run test` (Vitest passes: 16 test files, 59 tests across `network-atlas`, `controls`, `core`, `data`, `geo`, `layers`, `network`, `renderer-three`).
- [x] S-05 Run `pnpm run build` (all 11 packages compile to `dist/` and `apps/network-atlas` Vite production build succeeds).
- [x] S-06 Run app and verify globe in a real browser/WebGL environment (`pnpm run verify:browser` passes in headless Chromium/SwiftShader with active WebGL 2 canvas, Recharts latency chart, `WEBGL_lose_context` recovery, and `390x844` mobile drawer checks).
- [x] S-07 Replace placeholder repository/contact metadata before public release (`repository`, `bugs`, `homepage`, and security contact configured).
- [x] S-08 Verify pinned toolchain (`pnpm run verify:toolchain` passed: Node 24.22.2 satisfies `>=22.12.0`, running pnpm 10.34.9 matches `packageManager`, CI pins and pnpm lockfile are aligned).
- [x] S-09 Verify browser matrix and browser-specific regressions (`pnpm run test:browser-matrix` passes 9 policy tests; CI run `48716592594` passed all seven jobs, including Chromium, Firefox under Xvfb, WebKit, and emulated iPhone 15 / Pixel 7 device profiles; Firefox headed WebGL and the exact WebKit context-loss warning are covered by `scripts/browser-matrix.mjs`).
- [x] S-10 Verify emulated mobile device profiles (CI run `48716592594` passed touch, drawer, theme toggle, feature tap, canvas, and zero-overflow checks for `devices['iPhone 15']` on WebKit 27.2 and `devices['Pixel 7']` on Chrome for Testing 160.0.8195.19; tested profiles recorded in `docs/responsive-mobile-testing.md`).
- [x] S-11 Verify GPU baseline harness logic (`pnpm run test:gpu-harness` passes 4 tests covering percentiles, p50/p95/FPS summaries, CLI validation, and removal of software WebGL flags for hardware runs; headless `gpu-harness-smoke` passed in CI run `48718306318` with 41 frame samples, p50 `16.70 ms`, p95 `50.00 ms`, heap `10.11 MB` on SwiftShader — instrumentation smoke only, not a hardware baseline).

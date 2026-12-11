# OrbitMap Task Checklist

Status convention: `[ ]` not started, `[-]` in progress, `[x]` verified complete. Do not mark a task complete until its acceptance evidence exists.

## P0 — Foundation
- [ ] P0-01 Confirm project/package naming and registry availability.
- [ ] P0-02 Confirm repository owner, URL, license, and release contact.
- [ ] P0-03 Install pinned Node/pnpm toolchain and generate/commit `pnpm-lock.yaml` (not generated in scaffold build environment).
- [ ] P0-04 Install dependencies and verify clean workspace install.
- [ ] P0-05 Verify every package builds from a clean checkout.
- [ ] P0-06 Add CI matrix for supported Node LTS/browser targets.
- [ ] P0-07 Add Changesets release workflow and npm provenance configuration.

## P1 — Geospatial foundation
- [ ] P1-01 Specify public coordinate conventions and units.
- [ ] P1-02 Add latitude/longitude validation and longitude normalization tests.
- [ ] P1-03 Add WGS84-to-unit-sphere conversion tests.
- [ ] P1-04 Add inverse conversion tests.
- [ ] P1-05 Implement stable spherical interpolation, including near-equal and antipodal points.
- [ ] P1-06 Add great-circle distance and arc sampling.
- [ ] P1-07 Add dateline, polar, zero-length and invalid-input fixtures.

## P2 — Core and renderer
- [ ] P2-01 Complete map state machine and error states.
- [ ] P2-02 Verify mount/destroy idempotency and cleanup.
- [ ] P2-03 Add renderer capability detection and descriptive WebGL failure.
- [ ] P2-04 Add context-lost/context-restored handling.
- [ ] P2-05 Add camera state API and deterministic camera tests.
- [ ] P2-06 Add visual regression baseline for the globe.

## P3 — Layer system
- [ ] P3-01 Formalize layer lifecycle and ownership rules.
- [ ] P3-02 Implement batched points with feature-index mapping.
- [ ] P3-03 Implement batched arcs and route geometry.
- [ ] P3-04 Implement path and polygon layers.
- [ ] P3-05 Implement labels, decluttering and picking.
- [ ] P3-06 Implement rings, particles and heatmaps.
- [ ] P3-07 Test visibility toggles and repeated updates for resource leaks.

## P4 — Network domain
- [ ] P4-01 Complete node, edge, cable, landing-point and facility models.
- [ ] P4-02 Validate unique IDs and edge endpoint references.
- [ ] P4-03 Keep physical, logical and simulated connectivity distinct.
- [ ] P4-04 Add graph traversal and connected-feature selection.
- [ ] P4-05 Add network layer selection/highlighting and legend semantics.

## P5 — Data pipeline
- [ ] P5-01 Complete GeoJSON Feature/FeatureCollection parsing.
- [ ] P5-02 Add TopoJSON support or explicitly defer it with documentation.
- [ ] P5-03 Define dataset manifest schema and JSON Schema.
- [ ] P5-04 Add license/attribution validation gate.
- [ ] P5-05 Add dataset snapshot/versioning and diff model.
- [ ] P5-06 Add safe file import limits and cancellation.

## P6 — Application
- [ ] P6-01 Complete layer sidebar and visibility settings.
- [ ] P6-02 Add search, details panel and feature selection.
- [ ] P6-03 Add theme/effects controls and legend.
- [ ] P6-04 Add guided tour and camera bookmarks.
- [ ] P6-05 Add data import, export and source attribution UI.
- [ ] P6-06 Add responsive/mobile interaction behavior.

## P7 — Performance and reliability
- [ ] P7-01 Create repeatable 1k/10k/100k feature benchmark fixtures.
- [ ] P7-02 Record baseline FPS, CPU, memory and GPU resource counts.
- [ ] P7-03 Add LOD, geometry simplification and spatial filtering.
- [ ] P7-04 Move expensive parsing/geometry work to workers.
- [ ] P7-05 Test reduced-motion and low-quality profiles.
- [ ] P7-06 Test Safari/WebKit and WebGL context recovery.

## P8 — Publishing
- [ ] P8-01 Add API docs and runnable examples for each public package.
- [ ] P8-02 Add package README, keywords, provenance and export validation.
- [ ] P8-03 Verify license files and third-party notices.
- [ ] P8-04 Run pack/install smoke test for every publishable package.
- [ ] P8-05 Publish `0.1.0` prerelease and verify consumer installation.

## Scaffold verification (this delivery)
- [ ] S-01 Run `pnpm install` and generate lockfile.
- [ ] S-02 Run `pnpm format:check`.
- [ ] S-03 Run `pnpm typecheck`.
- [ ] S-04 Run `pnpm test`.
- [ ] S-05 Run `pnpm build`.
- [ ] S-06 Run app and verify globe in a real browser/WebGL environment.
- [ ] S-07 Replace placeholder repository/contact metadata before public release.

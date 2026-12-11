# OrbitMap Implementation Plan

## Project objective

Ship a reusable browser-first 3D geospatial engine and a network-atlas application that demonstrates its capabilities. The system must be useful for generic geographic data and must not become an HE-only clone.

## Product boundaries

### OrbitMap Engine

Owns map lifecycle, geographic math, rendering abstractions, data contracts, visualization layers, controls, themes, adapters, events, framework integrations, and exports.

### OrbitMap Network Atlas

Consumes the engine packages. Owns network-specific views, application shell, search, network dataset browsing, tour content, and application state. It must not bypass public library APIs to reach renderer internals.

## Non-goals for the first public release

- Reproducing HE brand assets, code, or proprietary datasets.
- Providing a live global network inventory.
- Presenting simulated traffic as real measured traffic.
- Replacing a GIS platform or full digital-twin system.
- Requiring a hosted tile service, account, or API key.
- Supporting every renderer in v0.1.0.

## Locked technical decisions

| Concern           | Decision                                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Language          | TypeScript, strict mode                                                                                                                   |
| Runtime           | Browser-first; Node used for tooling and tests                                                                                            |
| Package manager   | pnpm 10.34.9 workspaces (`packageManager`, `pnpm-workspace.yaml`); all CI jobs use the same version with `pnpm install --frozen-lockfile` |
| Task runner       | Topological npm workspace scripts (`turbo.json` retained)                                                                                 |
| Renderer          | Three.js adapter first; public core remains renderer-neutral                                                                              |
| Globe model       | Unit sphere internally; public positions in degrees and meters                                                                            |
| Geographic inputs | GeoJSON-compatible structures; TopoJSON later                                                                                             |
| Network model     | Explicit nodes, physical connections and logical relationships                                                                            |
| UI                | React app; React integration is optional                                                                                                  |
| Web Components    | Optional custom element adapter                                                                                                           |
| Tests             | Vitest + browser-level Playwright (to be added)                                                                                           |
| Publishing        | Scoped ESM packages with Changesets                                                                                                       |
| Default data      | Synthetic, attributed examples only                                                                                                       |

## Package dependency direction

```text
core       geo        controls       themes       data
  ^          ^            ^             ^           ^
  |          |            |             |           |
renderer-three ---> layers <--- network |           |
        ^            ^       ^          |           |
        |            |       |          |           |
      react       elements   atlas app  export <-----+
```

Rules: `core` has no dependency on renderer/UI packages. `geo`, `data`, `themes`, and `controls` remain renderer-neutral. `layers` currently targets Three.js objects through its adapter-facing contract; if a second renderer is implemented, split renderer-specific layer implementations into a dedicated adapter package rather than leaking Three.js types into `core`.

---

## Current implementation status

| Phase                     | Status                | Summary of verified state                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Phase 0 — Foundation      | In progress           | Monorepo uses pnpm workspaces with a committed `pnpm-lock.yaml` (`lockfileVersion: 9.0`, clean frozen install verified), pinned Node 22.12.0 / pnpm 10.34.9 (`verify:toolchain`), Node `["22.12.0", "24.22.2"]` + Chromium/Firefox-under-Xvfb/macOS-WebKit CI matrix (`pnpm install --frozen-lockfile`, all five jobs passing in run `48714635928`), release workflow (`npm_config_provenance`), Prettier, `build`-before-`typecheck`, `test` (59/59), browser-policy tests (8/8), `verify:packages`, `verify:browser`, `smoke:pack`, and `E404` check; org/owner remain open. |
| Phase 1 — Geospatial math | Complete (v0.1 scope) | `@orbit-map/geo` implements validation, normalization, unit-sphere conversions, haversine distance, great-circle SLERP, Douglas-Peucker simplification, and spatial filtering (15 tests passing).                                                                                                                                                                                                                                                                                                                                                                              |
| Phase 2 — Core & renderer | Complete (v0.1 scope) | `@orbit-map/core` state machine (`MapInstance`), `@orbit-map/controls` `computeFitPose` & LOD (4 tests), and `@orbit-map/renderer-three` camera controller, picking, `qualityProfile`, reduced-motion, context-loss/recovery, NDC tests, and golden PNG pixel-diff regression (`0.00%` diff) pass.                                                                                                                                                                                                                                                                             |
| Phase 3 — Layer engine    | Complete (v0.1 scope) | `PointsLayer`, `ArcsLayer`, `PathsLayer` (with `simplifyToleranceDegrees` and `visibleFromPosition`), `PolygonsLayer`, `LabelsLayer` (`declutterLabels`), `RingsLayer`, `ParticlesLayer`, and `HeatmapLayer` implemented with clean disposal (13 tests passing).                                                                                                                                                                                                                                                                                                               |
| Phase 4 — Network domain  | Complete (v0.1 scope) | Models, validation, multi-hop `getConnectedSubgraph`, `searchNetworkFeatures`, semantic type colors, and `NetworkLayer` (`setSelectedFeature`, `applyLodForDistance`) implemented (4 tests passing).                                                                                                                                                                                                                                                                                                                                                                           |
| Phase 5 — Data pipeline   | Complete (v0.1 scope) | `parseGeoJSON` / `parseGeoJSONAsync` (all 7 geometries, `maxBytes`, `AbortSignal`, worker handler), `validateDatasetManifest`, JSON Schema, TopoJSON deferral docs, and deterministic snapshot/diffing implemented (10 tests passing).                                                                                                                                                                                                                                                                                                                                         |
| Phase 6 — Network Atlas   | In progress           | `apps/network-atlas` passes headless Chromium WebGL, pixel baseline diff, Recharts latency chart, theme toggle, context recovery, and `390x844` responsive mobile drawer verification; emulated iPhone 15/WebKit and Pixel 7/Chromium touch profiles pass in CI run `48716592594`; physical touch device check remains.                                                                                                                                                                                                                                                        |
| Phase 7 — Performance     | In progress           | 1k/10k/100k CPU benchmarks, Chromium/SwiftShader `p50`/`p95`/heap baseline, simplification, hemisphere filtering, dynamic LOD (`P7-03`), worker parser (`P7-04`), reduced-motion / `low` profile (`P7-05`), and Chromium `WEBGL_lose_context` recovery pass; hardware GPU FPS and Safari/WebKit execution remain.                                                                                                                                                                                                                                                              |
| Phase 8 — Publishing      | In progress           | Package manifests, `exports`, `verify:packages`, `smoke:pack`, `pnpm publish --dry-run` (all 11 packages), `LICENSE`/`NOTICE`, `docs/specifications/public-api.md`, runnable Vite examples, and `.changeset/config.json` complete; doc site & `NPM_TOKEN` live publish remain.                                                                                                                                                                                                                                                                                                 |

---

## Phase 0 — Foundation and contracts

**Outcome:** a reproducible monorepo with package boundaries, governance, CI, and documented contracts.

### Tasks

- Establish workspace, package names, pinned Node/pnpm toolchain, TS configs, build graph, test runner.
- Define the feature ID policy, coordinate convention, units, error strategy, event names, and lifecycle semantics.
- Add ADRs for renderer boundary, dataset provenance, and package layering.
- Add synthetic fixture data only.
- Create clean-install/clean-build CI.

### Acceptance criteria

- Fresh clone installs with the pinned toolchain and no manual file edits.
- All packages have explicit exports and build commands.
- `core` dependency graph contains no Three.js, React, or DOM renderer code.
- Architecture diagrams and public types agree.
- CI fails on type errors, failed tests, or build failures.

## Phase 1 — Geospatial math

**Outcome:** well-tested geographic primitives independent of rendering.

### Tasks

- Validate latitude in `[-90, 90]`; normalize or reject longitude outside `[-180, 180]` according to explicit API mode.
- Convert geodetic latitude/longitude/altitude to unit-sphere Cartesian coordinates.
- Provide inverse conversion and document the sphere/ellipsoid approximation.
- Implement haversine distance and robust spherical linear interpolation.
- Implement great-circle path sampling with dateline-safe behavior.
- Define tolerances and tests for poles, antimeridian, coincident and near-antipodal positions.

### Acceptance criteria

- Deterministic unit tests cover valid boundaries and invalid inputs.
- Conversion round-trips are within the documented angular tolerance.
- Great-circle sampling has monotonic, bounded segment lengths for test fixtures.
- No renderer dependency exists in `geo`.

## Phase 2 — Core lifecycle and renderer adapter

**Outcome:** the application can mount, resize, render and destroy a globe through a stable core API.

### Tasks

- Implement map states: `created`, `mounting`, `ready`, `destroying`, `destroyed`, `failed`.
- Define renderer and layer contracts, event emitter, error objects and teardown ordering.
- Implement Three.js scene, camera, globe sphere, grid, atmosphere, orbit controls and animation loop.
- Add WebGL capability/error reporting and context-loss recovery.
- Add device pixel ratio and resize policy.

### Acceptance criteria

- Mounting with no WebGL reports an actionable error.
- Destroying twice is safe; adding a layer after destroy is rejected.
- Resize observer and animation loop are removed on destroy.
- Renderer resources are disposed and canvas removed from its host.
- `core` remains importable in a non-browser test environment.

## Phase 3 — Visualization layer engine

**Outcome:** reusable, typed geographic visualization primitives.

### Tasks

- Points/markers: batch positions, feature metadata, size/color styles, visibility.
- Arcs: great-circle/elevated schematic links for connections without physical route geometry.
- Paths: supplied geographic line geometry for physical routes; preserve source geometry.
- Polygons: boundary and fill support with antimeridian handling.
- Labels: priorities, visibility distance, collision/declutter policy.
- Picking: resolve renderer hit to stable feature ID.
- Effects: rings, particles and heatmaps as optional modules.

### Acceptance criteria

- Each layer supports create, mount, update, visibility, unmount and dispose.
- Repeated mount/unmount cycles do not increase retained renderer resources.
- Feature metadata is retrievable from a pick result.
- Batched implementations are used for high-cardinality point/line data.
- Style updates do not require recreating unrelated map layers.

## Phase 4 — Network topology domain

**Outcome:** network features can be modeled and visualized without corrupting geographic semantics.

### Tasks

- Model POPs, data centers, landing points, IXPs, routers, cable systems, physical circuits and logical peering separately. Require supplied route geometry for submarine cable paths; endpoint-only links are schematic arcs, not physical cable geometry.
- Validate unique IDs, endpoint references, geometry and status fields.
- Implement graph traversal and connected-component queries.
- Build composite network layers from point/path/arc primitives.
- Add selection highlighting, connection focus, and layer legend metadata.

### Acceptance criteria

- Missing endpoints and duplicate identifiers fail validation with actionable messages.
- Physical cable, terrestrial circuit and logical peer relation have distinct discriminants.
- Selecting a node can return its connected links and neighboring nodes.
- Demo data is explicitly synthetic and cannot be mistaken for a real provider inventory.

## Phase 5 — Data ingestion and provenance

**Outcome:** datasets are importable, validated, reproducible, and attributable.

### Tasks

- Parse GeoJSON FeatureCollections and supported geometry types.
- Define a versioned dataset manifest schema.
- Add source/license/attribution/retrievedAt/checksum metadata.
- Add safe file import size limits, cancellation and validation errors.
- Add snapshot versioning and diff summaries.
- Defer TopoJSON until the GeoJSON path is stable, or implement through a dedicated parser.

### Acceptance criteria

- Invalid geometry and malformed manifests are rejected before rendering.
- Every bundled dataset has a complete manifest.
- Dataset import does not fetch arbitrary URLs by default.
- Snapshot versions are deterministic for unchanged source content.
- License and attribution appear in application UI and exported data.

## Phase 6 — Network Atlas application

**Outcome:** an interactive, understandable network map with HE-inspired capabilities and original product identity.

### Tasks

- Build responsive sidebar, map canvas, details panel, legend and status controls.
- Add layer visibility controls for POPs, facilities, backbone links and cables.
- Add label/effect/theme controls and reset settings.
- Add search, selected-feature details, camera fly-to and guided tour.
- Add import/export and visible dataset provenance.
- Add keyboard navigation and reduced-motion support.

### Acceptance criteria

- The application runs without an API key or remote service.
- All visible toggles have an observable effect.
- Selecting a network node highlights its related edges.
- Every demo layer has a legend and source note.
- Responsive behavior works at desktop and narrow mobile viewport sizes.

## Phase 7 — Performance and reliability

**Outcome:** predictable performance on defined hardware profiles.

### Tasks

- Establish benchmark scenarios at 1k, 10k and 100k features.
- Measure load time, frame time, CPU time, memory and GPU resource count.
- Add instancing, batching, simplification, viewport filtering and LOD.
- Move data validation and geometry generation into workers where needed.
- Implement quality/performance profiles and reduced-motion behavior.
- Add WebGL context lost/restored tests and leak tests.

### Acceptance criteria

- Benchmarks are reproducible and include browser/device/feature profile.
- No universal FPS claims; publish measured baselines and known constraints.
- Resource counts return to baseline after layer removal and map destruction.
- Large data processing can be cancelled and does not freeze the UI thread beyond documented limits.

## Phase 8 — Publishing and ecosystem

**Outcome:** third-party developers can install, understand, and use the packages.

### Tasks

- Complete docs, API references, tutorials and examples.
- Add package metadata, export maps, side-effect declarations and license files.
- Add Changesets, npm provenance, release workflow, pack/install smoke tests.
- Publish prerelease and consume it from a clean example project.
- Define support policy, deprecation policy and compatibility matrix.

### Acceptance criteria

- All public packages install independently from the registry.
- Tree-shaking works for documented entry points.
- React and Web Component packages are optional.
- Every export has API docs and at least one tested example.
- Provenance and third-party notices are included in release artifacts.

---

## Definition of v0.1.0

The first release is a usable 3D globe engine with camera controls, coordinate math, points, arcs, basic paths, events, themes, a React wrapper, a Web Component wrapper, docs, and a demo. Advanced heatmaps, live data streams, multiple renderer backends, terrain, 3D buildings, and very large topology optimization are explicitly post-v0.1.0 unless required to make the MVP reliable.

## Definition of done for every phase

1. Implementation merged behind documented contracts.
2. Unit and integration tests added and passing.
3. Typecheck and package build passing.
4. Performance and teardown implications reviewed.
5. Docs and changelog updated.
6. Task checklist updated with evidence.
7. Open risks and deferred scope recorded.

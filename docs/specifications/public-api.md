# Public API Contract — 0.1.0 Pre-Release

The `0.1.0` public API spans the modular `@orbit-map/*` workspace packages and preserves renderer neutrality in core, geo, controls, data, and themes.

## `@orbit-map/core`

- `createMap(options, renderer)` creates and mounts a core `MapInstance` (`status`: `created` -> `mounting` -> `ready`, `destroying` -> `destroyed`, or `failed`).
- `MapInstance.addLayer(layer)` mounts a layer and registers it by stable ID (rejects duplicate IDs or post-destroy calls).
- `MapInstance.removeLayer(id)` unmounts and disposes a registered layer.
- `MapInstance.setLayerVisibility(id, visible)` updates layer visibility.
- `MapInstance.getLayer(id)` returns a registered layer when present.
- `MapInstance.on(event, handler)` subscribes to lifecycle/layer/feature/error events (`ready`, `layer:add`, `layer:remove`, `feature:click`, `feature:hover`, `error`, `destroy`) and returns an unsubscribe function.
- `MapInstance.destroy()` is idempotent and releases owned map, renderer, and layer resources.
- `RendererCapabilities` reports `{ webgl, webgl2, reducedMotionPreferred }`.

## `@orbit-map/geo`

- `validateGeoPosition(pos)` and `normalizeLongitude(lng)` validate latitude `[-90, 90]` and normalize longitude to `[-180, 180)`.
- `geoToCartesian(pos, radius)` and `cartesianToGeo(vec)` convert between WGS84-style degrees/meters and unit-sphere coordinates.
- `haversineDistance(a, b, radius)` and `interpolateGreatCircle(a, b, segments)` compute spherical great-circle metrics and dateline-safe paths.
- `simplifyPositions(points, toleranceDegrees)` applies Douglas-Peucker simplification while preserving endpoints; `filterVisiblePositions(points, cameraPos, maxAngularDistanceDegrees)` and `computeGeoBounds(points)` support hemisphere culling and bounds calculation.

## `@orbit-map/controls`

- `CameraPose` and `CameraController` (`getPose`, `setPose`, `fitPositions`, `reset`, `subscribe`, `dispose`).
- `computeFitPose(positions, options)` computes deterministic camera framing poses.
- `LodLevel`, `DEFAULT_LOD_LEVELS`, and `selectLodForDistance(distance, levels?)` select distance-based simplification tolerances and arc segment counts.

## `@orbit-map/renderer-three`

- `ThreeRendererAdapter` implements `RendererAdapter<Object3D>` with WebGL 2 detection, `qualityProfile` (`standard` | `low`), `prefers-reduced-motion`, WebGL context loss/restoration handling, raycast picking, and `cameraController.subscribe()`.
- `createThreeMap(options)` and `createThreeSession(options)` mount and wire a Three.js globe session.

## `@orbit-map/layers`

- Batched visualization layers implementing `MapLayer<Object3D>`: `PointsLayer`, `ArcsLayer`, `PathsLayer` (supports `simplifyToleranceDegrees` and `visibleFromPosition` while preserving `getOriginalData()`), `PolygonsLayer`, `LabelsLayer` (with deterministic `declutterLabels`), `RingsLayer`, zero-allocation `ParticlesLayer`, and color-ramped `HeatmapLayer`.
- Synthetic benchmark helpers: `generateSyntheticPointFeatures` and `generateSyntheticArcFeatures`.

## `@orbit-map/network`

- Explicit typed topology models (`NetworkNode`, `NetworkConnection`, `NetworkDataset`), `validateNetworkDataset`, `getConnectedNodeIds`, `getNodeConnections`, `getConnectedSubgraph`, and `searchNetworkFeatures`.
- `NetworkLayer` composite layer with `setNodesVisible`, `setConnectionsVisible`, `setSelectedFeature`, `applyLodForDistance`, and `getCurrentLod`.

## `@orbit-map/data`, `@orbit-map/themes`, `@orbit-map/export`, `@orbit-map/react`, `@orbit-map/elements`

- `@orbit-map/data`: `parseGeoJSON`, `parseGeoJSONAsync`, `handleDataWorkerMessage`, `validateDatasetManifest` (with `maxBytes` & `AbortSignal`), `createDatasetSnapshot`, and `diffDatasetSnapshots`.
- `@orbit-map/themes`: `darkTheme` and `lightTheme` presets.
- `@orbit-map/export`: `exportCanvasImage` and `exportDatasetJSON`.
- `@orbit-map/react`: optional `<GlobeMap />` React component.
- `@orbit-map/elements`: optional `<orbit-map-globe>` Web Component.

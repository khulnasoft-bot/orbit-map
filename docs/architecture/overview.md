# Architecture Overview

OrbitMap is a layered TypeScript monorepo. Domain models and geographic math are separated from renderer and framework adapters.

## Runtime flow

1. Application calls `createThreeMap()` (or another renderer-specific factory).
2. Factory constructs a renderer adapter and passes it to `createMap()` in core.
3. Core owns map state, layer registry, lifecycle, and map-level events.
4. Layer implementations receive an adapter-provided render context and own only the objects/resources they add.
5. Data loaders validate external data before it reaches a renderer layer.
6. Application UI consumes feature events and domain objects, not Three.js internals.

## Dependency rules

- Domain packages: `geo`, `data`, `themes`, `controls`, and network data contracts.
- Core package: orchestration and interfaces only.
- Renderer package: Three.js scene/camera/animation/controls and resource lifecycle.
- Layer package: reusable visual primitives for the supported adapter contract.
- Integration packages: React and Web Components, both optional.
- Application: composes all packages and provides product UI.

## Coordinate conventions

Public `GeoPosition` fields are decimal degrees: latitude north-positive, longitude east-positive. `altitude` is meters above the modeled surface. `geoToCartesian` maps positions to a unit sphere (or caller-specified radius); render radius and altitude scaling are renderer configuration, not domain units. Spherical geodesic functions approximate the Earth with a documented mean radius (`EARTH_MEAN_RADIUS_METERS`); use an ellipsoidal geodesic library for survey-grade calculations.

## Lifecycle

The intended lifecycle is `created → mounting → ready → destroying → destroyed`, with `failed` reachable from mounting. Destroy is idempotent. A renderer owns DOM/GPU state; core owns layer registration and event state; each layer owns its allocated geometry/materials/textures. Teardown must be deterministic and tested.

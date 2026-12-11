# AGENTS.md — OrbitMap Engineering Rules

## Mission

Build a dependable, reusable 3D geospatial visualization library and its first network-atlas application. The library must be useful outside the network-map use case. Treat the application as a consumer of public packages, not as the owner of engine internals.

## Required working protocol

1. Read `README.md`, `PLAN.md`, `TASKS.md`, relevant specifications, and the package's existing tests before editing.
2. Identify the phase, task IDs, dependencies, acceptance criteria, and affected packages before implementation.
3. Inspect the existing implementation. Do not replace working code merely to match a preferred style.
4. Make the smallest coherent change that satisfies the task and preserves public contracts.
5. Add or update tests in the same change as implementation.
6. Run the narrowest relevant tests, then the full quality gates when practical.
7. Update `TASKS.md`, `PLAN.md` status, package docs, and changelog when behavior or public APIs change.
8. Report exact commands, results, skipped checks, and known limitations. Never claim a check passed unless it was executed successfully.

## Architecture invariants

- `@orbit-map/core` MUST NOT import Three.js, React, browser UI frameworks, or application code.
- Renderer-specific objects MUST remain inside renderer adapters and renderer-aware layer packages.
- Public APIs MUST be typed, documented, and independent of private renderer implementation details.
- Geographic coordinates use WGS84-style latitude/longitude in degrees at public boundaries. Internal renderer coordinates are implementation details.
- Public longitude normalization and antimeridian behavior MUST be documented and tested.
- Network entities (nodes, physical links, logical peering, cable systems) MUST remain semantically distinct.
- Data provenance, license, attribution, and retrieval time MUST accompany imported datasets.
- No external map service, API key, remote texture, or tile provider is mandatory for the default demo.
- A layer MUST release all geometry, material, texture, event listeners, and GPU resources it owns.
- `destroy()` MUST be idempotent. Mount/unmount and add/remove operations MUST not leak resources.
- No hidden analytics, telemetry, external requests, or collection of user data.

## Code quality

- TypeScript strict mode is mandatory. Avoid `any`; use `unknown` plus validation at boundaries.
- Prefer small modules, explicit exports, stable names, and dependency inversion.
- Avoid circular workspace dependencies.
- Do not add a dependency for a trivial utility. Every dependency needs a documented reason.
- Do not put framework-specific code in `core`, `geo`, `data`, or `network` domain models.
- Validate untrusted input. Reject invalid coordinates, duplicate IDs, missing edge endpoints, and malformed geometry with actionable errors.
- Use deterministic tests; do not depend on live network services.
- Handle WebGL unavailability with an actionable error or UI state. Do not silently render a blank canvas.
- Honor `prefers-reduced-motion`; make auto-rotation and animation configurable and off when reduced motion is requested unless explicitly overridden.
- Keep public APIs backward-compatible within a minor release. Document breaking changes and use major versions for `1.x+` breaking changes.

## Performance rules

- Prefer `BufferGeometry`, instancing, batching, and typed arrays for large feature collections.
- Avoid one mesh/material per feature when batching is feasible.
- Do not allocate vectors, geometries, or closures inside hot render loops without measurement.
- Route calculations and expensive parsing should be worker-compatible and cancellable.
- Implement visibility culling, simplification, and level-of-detail only with measurable acceptance tests.
- Track renderer resource counters and test cleanup.
- Never assert a frame-rate guarantee without naming the device/browser, dataset size, visual profile, and measurement method.

## Data and security rules

- Treat network topology, routing feeds, facility inventories, and operator data as potentially sensitive and/or licensed.
- Use synthetic data in fixtures and demo defaults.
- Never commit credentials, private API keys, customer topology, or real sensitive infrastructure inventories.
- Validate imported URLs and file sizes at application boundaries; do not fetch arbitrary source URLs from untrusted dataset manifests.
- Preserve original source identifiers when transformations permit it.
- Do not present inferred or simulated traffic as measured live traffic.

## Package conventions

- All public packages use the `@orbit-map/*` scope and ESM output.
- Packages publish only built files and documented assets.
- Dependencies between OrbitMap packages use `workspace:*`.
- Framework integrations are optional peer dependencies.
- Every package needs a README, package manifest, build, typecheck, and test command (a package may use a documented no-test placeholder only until its first behavior exists).
- Exports must be explicit. Do not publish internal files accidentally.

## Completion definition

A task is complete only when:

- implementation matches the specification;
- edge cases and failure modes are covered by tests;
- public types and docs are updated;
- no unrelated files or generated artifacts are included;
- relevant quality gates pass;
- acceptance criteria are checked in `TASKS.md`;
- remaining risks or skipped validation are stated honestly.

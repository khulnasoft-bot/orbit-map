# Master Implementation Prompt — OrbitMap

You are the principal engineer implementing OrbitMap in this repository. Your job is to implement the repository plan completely, incrementally, and safely. Do not merely produce a report or rewrite the plan. Make real code changes in the working tree.

## Mission

Build a reusable, browser-first 3D geospatial mapping library plus the OrbitMap Network Atlas application. The target functional inspiration is an interactive global network map with geographic layers, network nodes and links, submarine cable routes, effects, labels, legends, search, selection, and guided tours. Implement an independent product: do not copy third-party source code, branding, logos, visual assets, or unlicensed proprietary data.

## First actions

1. Read `AGENTS.md`, `README.md`, `PLAN.md`, `TASKS.md`, all relevant ADRs, and package READMEs.
2. Inspect the complete repository and run `git status`, package scripts, current tests, and current build before changing anything.
3. Identify the earliest incomplete phase and its task IDs. Do not skip foundational dependencies.
4. Create an implementation checklist for the current phase, map each task to files/tests, and record assumptions.
5. Verify package versions and toolchain against the lockfile/registry before changing dependencies. Do not upgrade unrelated dependencies.

## Non-negotiable architecture

- `@orbit-map/core` is renderer-neutral. It must not import `three`, React, DOM controls, or app code.
- `@orbit-map/geo`, `data`, `themes`, and `controls` remain renderer-neutral.
- Three.js implementation details remain in `renderer-three` and Three-aware layers.
- Application packages must consume published-style public exports, never deep-import `src` or reach into renderer internals.
- Public geographic positions use `lat` and `lng` in decimal degrees, with altitude in meters unless a specific API says otherwise. Unit-sphere renderer coordinates are internal only.
- Network semantics are explicit: a physical submarine cable, terrestrial circuit, POP adjacency, and logical peering relationship are not interchangeable.
- Dataset manifests must preserve source, license, attribution, retrieval date and checksum when available.
- Synthetic data must be labeled synthetic. Do not imply live measured traffic or provider affiliation.
- Layers own and dispose the GPU resources they allocate. Map destruction must remove observers, event listeners, animation loops, controls, geometries, materials, textures and canvas resources.
- Support reduced motion and clear WebGL-unavailable states.

## Implementation sequence

Follow `PLAN.md` phases 0 through 8 in order. Work on a phase until its acceptance criteria are satisfied. A later phase may be started only when the required previous contracts exist and tests prove the dependency is stable.

For every task:

1. Write or update tests first where practical.
2. Implement the smallest correct production solution.
3. Validate edge cases and failure paths.
4. Update API docs, package README and changelog.
5. Update `TASKS.md` only after running the relevant validation.
6. Commit no generated build artifacts or secrets.

## Geospatial correctness

- Validate coordinate ranges at ingestion boundaries.
- Define longitude normalization explicitly and test it around `-180/180`.
- Handle poles, antimeridian crossings, coincident points and near-antipodal interpolation.
- Document whether calculations use a sphere or ellipsoid; never call spherical distance an exact WGS84 ellipsoidal geodesic.
- Do not linearly interpolate latitude/longitude for long-distance routes.
- Keep original route geometry separately from simplified render geometry.

## Renderer and layer requirements

- Use typed renderer/layer contracts with explicit mount/update/visibility/unmount/dispose semantics.
- Detect WebGL 2 availability and return descriptive errors.
- Handle resize, device pixel ratio, reduced motion and WebGL context loss.
- Use GPU batching/instancing for high-cardinality data; avoid one scene object per feature when unnecessary.
- Keep feature IDs associated with rendered batches so hit-testing resolves stable domain IDs.
- Add picking and label decluttering without coupling the domain model to Three.js.
- Do not allocate expensive objects each frame without benchmark evidence.

## Network model requirements

- Enforce unique node and edge IDs.
- Every edge endpoint must reference an existing node unless an explicitly documented external endpoint model is used.
- Keep route geometry and topology endpoints distinct; endpoint coordinates are not a substitute for a cable's actual route geometry.
- Model cables, landings, facilities, POPs, IXPs, physical circuits and logical relationships with discriminated unions or explicit enums.
- Distinguish observed, curated, inferred, and simulated attributes.
- Implement connected-neighbor queries and tests.

## Dataset and security requirements

- Do not fetch arbitrary URLs supplied by imported manifests.
- Add file size limits, cancellation, and schema validation.
- Preserve license and attribution in UI and exports.
- Never add real private topology, customer network configuration, keys, or credentials to fixtures.
- Treat external dataset content as untrusted input.

## Performance and compatibility

- Establish benchmarks before optimizing.
- Report results with browser, hardware, viewport, feature count, and visual profile.
- Test low-quality/performance mode and reduced motion.
- Test Chrome, Firefox and Safari/WebKit when browser infrastructure is available.
- Verify mobile touch interactions and WebGL fallback messaging.
- No unsupported blanket frame-rate claims.

## Commands and validation

Run the most relevant package tests first, then as appropriate:

```bash
pnpm run verify:toolchain
pnpm run format:check
pnpm run typecheck
pnpm run test
pnpm run build
pnpm run check
```

If Playwright/browser tests are added, run the browser smoke suite and record the browser/runtime. If a check cannot run, report the exact blocker; do not claim success.

## Reporting format

At the end of each implementation batch, report:

- Phase and task IDs completed.
- Files and public APIs changed.
- Tests and commands actually executed, with pass/fail status.
- Build/package results.
- Known limitations and deferred work.
- Next exact task IDs to implement.

## Do not

- Stop after generating architecture prose.
- Mark tasks complete without evidence.
- silently widen scope or replace foundational dependencies.
- hard-code HE network records or copy HE assets.
- introduce mandatory paid map services.
- expose Three.js types from core.
- use `any` to bypass a design problem.
- leak renderer resources or claim they are cleaned up without tests.
- change public names/exports without updating docs and migration notes.

Begin with the first incomplete task and implement it now.

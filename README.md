# OrbitMap

**OrbitMap** is an independent, reusable 3D geospatial visualization engine and a network-atlas application built on top of it. It is inspired by the interaction patterns of global network maps, but it does not copy Hurricane Electric branding, proprietary data, or assets.

> Status: scaffold / pre-release. APIs may change before `1.0.0`.

## Products

- **OrbitMap Engine** — framework-independent map lifecycle, typed feature contracts, geospatial math, layer system, and renderer adapters.
- **OrbitMap Network Atlas** — the first production-style application, using network POPs, data centers, backbone links, and submarine cable paths.

## Repository layout

```text
apps/                 runnable applications
packages/             independently buildable libraries
datasets/              versioned, attributed example datasets
docs/                  architecture, specifications, ADRs, API notes
examples/              minimal integration examples
scripts/               repository maintenance scripts
tests/                 cross-package test plans and fixtures
AGENTS.md              coding and agent operating rules
PLAN.md                phase-by-phase implementation plan
TASKS.md               executable task checklist
IMPLEMENTATION_PROMPT.md  master implementation prompt
```

## Requirements

- Node.js `>=22.12.0` (the repository pins `22.12.0` in [`.nvmrc`](./.nvmrc); CI also verifies `24.22.2`)
- pnpm `10.34.9` (pinned by `packageManager` and installed via Corepack; `.npmrc` enables `engine-strict`)
- A browser with WebGL 2 support for the Three.js renderer

## Quick start

```bash
corepack enable
corepack prepare pnpm@10.34.9 --activate
pnpm install --frozen-lockfile
pnpm dev
```

Open the Vite URL printed by the dev server. The first demo uses synthetic, clearly labeled network data; no external API key or map tile provider is required. The pnpm workspaces lockfile ([`pnpm-lock.yaml`](./pnpm-lock.yaml), `lockfileVersion: 9.0`) is committed, all CI jobs install with `pnpm install --frozen-lockfile`, and `pnpm run verify:toolchain` checks that local manifests, CI pins, and the lockfile agree. See [SCAFFOLD-STATUS.md](./SCAFFOLD-STATUS.md) for validation boundaries and remaining implementation work.

## Quality gates

```bash
pnpm run verify:toolchain
pnpm install --frozen-lockfile
pnpm run build                 # first: workspace types resolve through dist/
pnpm run format:check
pnpm run typecheck
pnpm run test
pnpm run test:browser-matrix   # browser-specific policy regression tests
pnpm run test:gpu-harness      # hardware baseline harness logic (no GPU required)
# toolchain + build + typecheck + tests + package verification in one command
pnpm run check
```

The CI `browser-e2e` matrix runs the full browser verification on Chromium, Firefox, WebKit, and emulated iPhone 15 / Pixel 7 device profiles; `workflow_dispatch` can re-run that matrix on demand. Device coverage and the remaining physical-hardware validation gap are documented in [docs/responsive-mobile-testing.md](./docs/responsive-mobile-testing.md).

## Package map

| Package                     | Responsibility                                    |
| --------------------------- | ------------------------------------------------- |
| `@orbit-map/core`           | Map lifecycle, events, renderer/layer contracts   |
| `@orbit-map/geo`            | Coordinate conversion and spherical geometry      |
| `@orbit-map/renderer-three` | Three.js renderer adapter and globe scene         |
| `@orbit-map/layers`         | Reusable points and arc layers                    |
| `@orbit-map/controls`       | Renderer-neutral camera contracts                 |
| `@orbit-map/data`           | GeoJSON parsing and validation                    |
| `@orbit-map/themes`         | Typed visual themes                               |
| `@orbit-map/network`        | Network graph models, validation, composite layer |
| `@orbit-map/react`          | React integration                                 |
| `@orbit-map/elements`       | Web Component integration                         |
| `@orbit-map/export`         | Canvas image export                               |

## Licensing and data provenance

The code in this repository is MIT-licensed unless a file states otherwise. Dataset license and attribution are independent of the code license. Every imported dataset must carry a manifest recording source, license, attribution, retrieval date, and checksum where practical. Do not scrape or redistribute third-party network datasets without confirming their terms.

## Naming and trademark note

OrbitMap is a working project name and must receive a trademark/package-name clearance before commercial launch. Hurricane Electric and HE are third-party marks; this project is not affiliated with or endorsed by them.

## Contributing

Read [AGENTS.md](./AGENTS.md), [CONTRIBUTING.md](./CONTRIBUTING.md), [PLAN.md](./PLAN.md), and [docs/architecture/overview.md](./docs/architecture/overview.md) before making architectural changes.

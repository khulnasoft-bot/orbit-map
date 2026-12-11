# @orbit-map/layers

Three.js-backed reusable point and arc visualization layers.

Status: pre-release `0.1.0`. See the root README and `AGENTS.md` for repository-wide conventions.

Exports include `PointsLayer`, `ArcsLayer` for schematic great-circle links, and `PathsLayer` for supplied geographic route geometry. A route layer never fabricates a physical route from two endpoints.

## Peer requirements

Install the matching Three.js runtime and TypeScript declarations in the consuming application: `three@^0.187.0` and `@types/three@^0.187.0`. Framework packages may have additional peer requirements listed in `package.json`.

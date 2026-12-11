# ADR 0001: Renderer adapter boundary

- Status: Accepted
- Decision: Keep renderer lifecycle behind `RendererAdapter` in `@orbit-map/core`; implement Three.js in `@orbit-map/renderer-three`.
- Reason: Preserve renderer independence of map orchestration and permit future backends without changing core public concepts.
- Consequence: Renderer-specific layer packages may depend on Three.js, but core may not. `core` APIs use generic render-object types and renderer-neutral events.

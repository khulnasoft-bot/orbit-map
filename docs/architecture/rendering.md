# Rendering Specification

## Renderer contract

A renderer mounts into an element, exposes a typed layer context, resizes, optionally updates per frame, and destroys every resource it owns. Renderer adapters may expose capability metadata and camera operations through optional interfaces.

## Layer contract

A layer has a stable ID and type. It can mount, update, change visibility, unmount, and dispose. Mount/unmount must be safe under documented lifecycle rules. The layer must not remove objects it does not own.

## Three.js implementation

The first implementation uses Three.js WebGL 2 through `WebGLRenderer`. A future `WebGPURenderer` experiment must remain behind the same adapter interface until API support and browser coverage are proven. Do not expose WebGPU-specific types from core.

## Performance profile

- Batch points/lines using BufferGeometry and instancing where appropriate.
- Use camera-distance-based label/geometry LOD.
- Apply frustum and geographic visibility filtering.
- Avoid per-feature scene nodes for high-volume datasets.
- Keep original geographic data distinct from simplified render geometry.
- Release GPU resources on removal and destruction.

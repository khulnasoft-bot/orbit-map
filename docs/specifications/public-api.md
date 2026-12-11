# Public API Contract — Initial

The initial public API is intentionally small and subject to 0.x evolution.

- `createMap(options, renderer)` creates and mounts a core map instance.
- `MapInstance.addLayer(layer)` mounts a layer and registers it by stable ID.
- `MapInstance.removeLayer(id)` unmounts and disposes a registered layer.
- `MapInstance.setLayerVisibility(id, visible)` updates layer visibility.
- `MapInstance.getLayer(id)` returns a registered layer when present.
- `MapInstance.on(event, handler)` subscribes to lifecycle/layer/feature events and returns an unsubscribe function.
- `MapInstance.destroy()` is idempotent and releases owned map resources.
- `createThreeMap(options)` is a convenience factory in `@orbit-map/renderer-three`.

A future stable API must provide asynchronous mount failures, structured error codes, camera operations, query/picking, layer updates and renderer capability metadata. Do not promise those methods until implemented and tested.

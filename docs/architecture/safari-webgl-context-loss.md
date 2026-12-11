# Safari and WebKit WebGL Context Loss & Recovery

This document outlines the WebGL context loss and restoration handling behavior across browsers, with specific focus on Safari and WebKit (macOS, iOS, iPadOS).

## Lifecycle and Event Flow

1. **Context Loss (`webglcontextlost`)**:
   - Triggered by GPU crashes, driver resets, low system memory pressure (especially common on mobile Safari / iOS), or explicit extension calls (`WEBGL_lose_context`).
   - The handler calls `event.preventDefault()` to inform WebKit that the context loss is handled and the application intends to attempt restoration.
   - The render loop is immediately paused (`cancelAnimationFrame`), preventing dead-render cycles and OpenGL state errors.
   - An `error` event is emitted through the map adapter (`{ error: Error(...) }`), allowing application UI to display a user-friendly recovery banner without crashing or locking up the UI thread.

2. **Context Restoration (`webglcontextrestored`)**:
   - Emitted by WebKit when the GPU context is successfully recreated by the browser/OS compositor.
   - The renderer automatically resumes the render loop (`requestAnimationFrame`) and re-initializes rendering.
   - A `ready` event (`{ status: 'ready' }`) is emitted, allowing the application to restore view states, re-bind textures/geometries if needed, and clear warning banners.

## Safari / WebKit Caveats & Implementation Notes

- **Memory Pressure on iOS/iPadOS**: Safari on mobile platforms aggressively reclaims WebGL contexts when the browser tab is backgrounded or when system memory runs low. Under extreme memory exhaustion, Safari may fail to restore the context (`webglcontextrestored` never fires), requiring a full page reload.
- **`preventDefault()` Requirement**: WebKit strictly requires `event.preventDefault()` inside the `webglcontextlost` event listener. Without it, Safari marks the context as permanently lost and will not fire `webglcontextrestored`.
- **Extension Support**: Safari 16.4+ fully supports the `WEBGL_lose_context` extension, enabling programmatic testing of context loss and recovery in WebKit and headless test runners.
- **Power Management & Dual GPU Switching**: On macOS multi-GPU systems (e.g., integrated Intel/Apple Silicon + discrete AMD/GPU), switching between power states can trigger a temporary WebGL context loss. OrbitMap's robust context restoration listener ensures seamless continuity when the compositor finishes reallocating GPU resources.

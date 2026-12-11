# Performance Budgets (Targets to Measure, Not Guarantees)

The first benchmark suite must record results before setting release gates. Required scenarios:

| Scenario | Feature profile          | Measurements                               |
| -------- | ------------------------ | ------------------------------------------ |
| Small    | 1k points + 1k links     | initial render, p50/p95 frame time, memory |
| Medium   | 10k points + 10k links   | camera interaction, CPU/GPU usage, memory  |
| Large    | 100k points + 100k links | load/cancel behavior, LOD, memory ceiling  |

Every report records browser version, OS, GPU, viewport, DPR, profile (quality/performance), dataset generator seed, and test duration. Define acceptance thresholds only after measuring representative target hardware. Avoid universal claims such as "60 FPS on all devices".

## Recorded CPU geometry-batching baseline (Node.js)

Measured via `pnpm run benchmark` (`scripts/benchmark.mjs`) on Node.js `v22.23.5` (`linux-x64`), synthetic fixture seed `42`, `ArcsLayer` segments `16`, headless render context (CPU buffer build + unmount cleanup only; browser GPU frame times remain to be measured):

| Scenario          | `PointsLayer.mount` | Point vertices | `ArcsLayer.mount` | Arc vertices | Retained objects after unmount |
| ----------------- | ------------------- | -------------- | ----------------- | ------------ | ------------------------------ |
| Small (`1,000`)   | `4.52 ms`           | `1,000`        | `65.17 ms`        | `32,000`     | `0`                            |
| Medium (`10,000`) | `9.05 ms`           | `10,000`       | `239.27 ms`       | `320,000`    | `0`                            |
| Large (`100,000`) | `28.23 ms`          | `100,000`      | `1803.63 ms`      | `3,200,000`  | `0`                            |

## Recorded browser WebGL baseline (headless Chromium + SwiftShader)

Measured in headless Chromium (`playwright-cli`) against `apps/network-atlas` (`orbit-map.synthetic-network`, 6 nodes + 5 connections), viewport `1280x800`, `DPR=1`, `standard` quality profile, `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` CPU software WebGL 2 rasterizer:

- Sample window: 59 `requestAnimationFrame` intervals
- Frame time: `avg 114.12 ms`, `p50 116.70 ms`, `p95 133.40 ms` (`~8.8 FPS` under software SwiftShader rasterization; hardware GPU FPS on physical devices remains to be measured)
- JS heap used (`performance.memory`): `40.15 MB`

## Hardware GPU baseline harness (ready; no hardware result recorded yet)

`pnpm run measure:gpu` captures frame-time p50/p95/average and FPS, CPU task/script/layout durations (Chromium CDP) or long-task totals, JS heap, unmasked GPU renderer/vendor, and live WebGL allocation counters (buffers, textures, programs, shaders, framebuffers) for any served OrbitMap page. It starts the built app's Vite preview unless `--url` is supplied. The harness removes Chromium's SwiftShader flags, so run it headed on a machine with a hardware GPU:

```bash
pnpm add -Dw playwright
pnpm exec playwright install chromium
pnpm run build
pnpm run measure:gpu -- --browser=chromium --scenario=demo --duration-ms=10000 --headed \
  --output=/tmp/gpu-hardware-chromium.json
```

Other flags: `--browser=firefox|webkit`, `--url=<served app>`, `--profile=<name>`, `--scenario=<label>`, `--duration-ms=<positive number>`. Harness logic is covered by `pnpm run test:gpu-harness`.

**Status:** no physical hardware GPU was available in the agent or CI environment on 2026-12-11. CI run `48718306318` passed the `gpu-harness-smoke` job with headless Chromium/SwiftShader (41 frame samples, p50 `16.70 ms`, p95 `50.00 ms`, JS heap `10.11 MB`) to verify the instrumentation only; those numbers are software-rasterized and must not be reported as hardware results. P7-02 remains open until the table below is filled from a real device.

### Hardware results table (fill after running on representative hardware)

| Device / OS                        | GPU (unmasked renderer) | Browser / version | Viewport / DPR | Scenario / profile | Frame p50 ms | Frame p95 ms | FPS (p50) | CPU task ms | Heap MB | Live GPU buffers / textures / programs |
| ---------------------------------- | ----------------------- | ----------------- | -------------- | ------------------ | ------------ | ------------ | --------- | ----------- | ------- | -------------------------------------- |
| Pending — no physical GPU measured |                         |                   |                |                    |              |              |           |             |         |                                        |

Compare each completed row with the software baselines above and with the required scenarios table at the top of this document. Record deltas rather than setting a universal FPS gate; define thresholds only after representative hardware has been measured.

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

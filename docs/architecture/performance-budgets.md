# Performance Budgets (Targets to Measure, Not Guarantees)

The first benchmark suite must record results before setting release gates. Required scenarios:

| Scenario | Feature profile          | Measurements                               |
| -------- | ------------------------ | ------------------------------------------ |
| Small    | 1k points + 1k links     | initial render, p50/p95 frame time, memory |
| Medium   | 10k points + 10k links   | camera interaction, CPU/GPU usage, memory  |
| Large    | 100k points + 100k links | load/cancel behavior, LOD, memory ceiling  |

Every report records browser version, OS, GPU, viewport, DPR, profile (quality/performance), dataset generator seed, and test duration. Define acceptance thresholds only after measuring representative target hardware. Avoid universal claims such as "60 FPS on all devices".

## Recorded CPU geometry-batching baseline (Node.js)

Measured via `npm run benchmark` (`scripts/benchmark.mjs`) on Node.js `v22.23.5` (`linux-x64`), synthetic fixture seed `42`, `ArcsLayer` segments `16`, headless render context (CPU buffer build + unmount cleanup only; browser GPU frame times remain to be measured):

| Scenario          | `PointsLayer.mount` | Point vertices | `ArcsLayer.mount` | Arc vertices | Retained objects after unmount |
| ----------------- | ------------------- | -------------- | ----------------- | ------------ | ------------------------------ |
| Small (`1,000`)   | `4.52 ms`           | `1,000`        | `65.17 ms`        | `32,000`     | `0`                            |
| Medium (`10,000`) | `9.05 ms`           | `10,000`       | `239.27 ms`       | `320,000`    | `0`                            |
| Large (`100,000`) | `28.23 ms`          | `100,000`      | `1803.63 ms`      | `3,200,000`  | `0`                            |

# Performance Budgets (Targets to Measure, Not Guarantees)

The first benchmark suite must record results before setting release gates. Required scenarios:

| Scenario | Feature profile | Measurements |
|---|---|---|
| Small | 1k points + 1k links | initial render, p50/p95 frame time, memory |
| Medium | 10k points + 10k links | camera interaction, CPU/GPU usage, memory |
| Large | 100k points + 100k links | load/cancel behavior, LOD, memory ceiling |

Every report records browser version, OS, GPU, viewport, DPR, profile (quality/performance), dataset generator seed, and test duration. Define acceptance thresholds only after measuring representative target hardware. Avoid universal claims such as "60 FPS on all devices".

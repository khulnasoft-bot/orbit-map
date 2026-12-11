# Contributing

1. Open or identify an issue with a clear outcome and acceptance criteria.
2. Create a focused branch: `feat/<area>-<short-name>`, `fix/...`, `docs/...`, or `perf/...`.
3. Follow `AGENTS.md` and the relevant phase in `PLAN.md`.
4. Add deterministic tests and update docs for changed public behavior.
5. Use the pinned toolchain (`.nvmrc`, `packageManager` in `package.json`) and run `pnpm run check` before requesting review. If a check cannot run, include the reason and exact partial results.
6. Use Conventional Commits, for example `feat(layers): add batched point rendering`.
7. Keep PRs focused; split unrelated changes into separate PRs.

## API changes

Public API changes require an updated API reference, migration note when needed, and a Changesets entry before release. Do not make renderer internals part of the public API accidentally.

## Dataset changes

Dataset PRs must include a manifest, source URL, license, attribution, retrieval date, and validation report. Do not submit confidential topology or unlicensed bulk copies.

# Scripts

Repository maintenance scripts belong here. Scripts must be deterministic, have explicit inputs, validate destructive operations, and never delete files outside the repository root.

All scripts are invoked through root package scripts (`pnpm run ...`). `verify:browser` additionally needs Playwright installed in the workspace root (`pnpm add -Dw playwright && pnpm exec playwright install --with-deps chromium`); CI installs it in the browser job only.

`browser-matrix.mjs` holds the browser-specific policy used by `verify:browser`: Chromium uses software WebGL and the golden pixel baseline, Firefox runs headed under Xvfb on Linux to obtain a WebGL context, and WebKit is allowed one exact context-loss console warning. `browser-matrix.test.mjs` (`pnpm run test:browser-matrix`) guards these rules so cross-engine regressions fail without a browser run.

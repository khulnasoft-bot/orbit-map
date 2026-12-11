# Scripts

Repository maintenance scripts belong here. Scripts must be deterministic, have explicit inputs, validate destructive operations, and never delete files outside the repository root.

All scripts are invoked through root package scripts (`pnpm run ...`). `verify:browser` additionally needs Playwright installed in the workspace root (`pnpm add -Dw playwright && pnpm exec playwright install --with-deps chromium`); CI installs it in the browser job only.

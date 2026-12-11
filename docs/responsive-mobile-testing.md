# Responsive and mobile touch verification

## Automated device-profile coverage

The CI `browser-e2e` matrix runs the same `verify:browser` suite with Playwright device descriptors. Evidence: CI run `48716592594` (2026-12-11), Playwright `1.66.0`, Node `22.12.0`, all seven jobs successful.

| Profile   | Playwright device descriptor                            | Engine / build                                      | Runner          | Result |
| --------- | ------------------------------------------------------- | --------------------------------------------------- | --------------- | ------ |
| iPhone 15 | `devices['iPhone 15']` (393x852, DPR 3, mobile, touch)  | WebKit 27.2 (`webkit v2405`)                        | `macos-latest`  | Pass   |
| Pixel 7   | `devices['Pixel 7']` (412x915, DPR 2.75, mobile, touch) | Chrome for Testing 160.0.8195.19 (`chromium v1259`) | `ubuntu-latest` | Pass   |

Each device-profile job verifies:

- active WebGL canvas with non-zero dimensions and `touch-action: none`;
- a touch/coarse-pointer emulation signal (WebKit does not expose `navigator.maxTouchPoints`);
- zero horizontal overflow before opening the drawer, while it is open, after feature selection, and after closing it;
- taps that open and close the controls drawer and toggle the light theme;
- a tap on `Dhaka POP` that selects the feature and renders its two latency bars;
- WebGL context loss/restore recovery and no unexpected page or console errors.

Reproduce locally after installing Playwright:

```bash
pnpm add -Dw playwright
pnpm exec playwright install --with-deps chromium webkit
pnpm run verify:browser -- --browser=webkit --device=iphone-15
pnpm run verify:browser -- --browser=chromium --device=pixel-7
```

## Physical hardware validation (still pending)

Emulation is not a substitute for real devices. The following must be checked manually before P6-06 can be closed:

- iPhone Safari on a physical device: tap to open/close the controls drawer, tap the theme toggle, tap a network feature, drag/pinch the globe, and confirm no layout overflow.
- Android Chrome on a physical device: the same checks.

Record for each device: model, OS version, browser version, viewport, each check's pass/fail result, and notes or screenshots.

No physical iOS or Android device was available in the agent or CI environment on 2026-12-11. The emulated checks above are evidence of responsive behavior under representative device profiles only; physical-device results remain unrecorded.

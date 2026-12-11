import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SUPPORTED_BROWSERS,
  assertSupportedBrowser,
  browserLaunchOptions,
  isSupportedBrowser,
  selectBrowserMode,
  usesPixelBaseline,
} from './browser-matrix.mjs';

describe('browser matrix policy', () => {
  it('accepts exactly the three CI browsers', () => {
    assert.deepEqual(SUPPORTED_BROWSERS, ['chromium', 'firefox', 'webkit']);
    for (const browser of SUPPORTED_BROWSERS) {
      assert.equal(isSupportedBrowser(browser), true);
      assert.doesNotThrow(() => assertSupportedBrowser(browser));
    }
    assert.equal(isSupportedBrowser('safari'), false);
    assert.throws(() => assertSupportedBrowser('safari'), /Unsupported browser/);
  });

  it('uses software WebGL only for Chromium', () => {
    assert.deepEqual(browserLaunchOptions('chromium').args, [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
    ]);
    assert.deepEqual(browserLaunchOptions('firefox'), {});
    assert.deepEqual(browserLaunchOptions('webkit'), {});
    assert.throws(() => browserLaunchOptions('safari'), /Unsupported browser/);
  });

  it('compares pixels only against the Chromium baseline', () => {
    assert.equal(usesPixelBaseline('chromium'), true);
    assert.equal(usesPixelBaseline('firefox'), false);
    assert.equal(usesPixelBaseline('webkit'), false);
    assert.throws(() => usesPixelBaseline('safari'), /Unsupported browser/);
  });

  it('prefers the playwright package for every browser', () => {
    for (const browser of SUPPORTED_BROWSERS) {
      assert.equal(
        selectBrowserMode({ browser, hasPlaywrightPackage: true, hasPlaywrightCli: true }),
        'playwright',
      );
      assert.equal(
        selectBrowserMode({ browser, hasPlaywrightPackage: true, hasPlaywrightCli: false }),
        'playwright',
      );
    }
  });

  it('allows the playwright-cli fallback only for Chromium', () => {
    assert.equal(
      selectBrowserMode({
        browser: 'chromium',
        hasPlaywrightPackage: false,
        hasPlaywrightCli: true,
      }),
      'playwright-cli',
    );
    assert.throws(
      () =>
        selectBrowserMode({
          browser: 'firefox',
          hasPlaywrightPackage: false,
          hasPlaywrightCli: true,
        }),
      /fallback only supports chromium/,
    );
    assert.throws(
      () =>
        selectBrowserMode({
          browser: 'webkit',
          hasPlaywrightPackage: false,
          hasPlaywrightCli: true,
        }),
      /fallback only supports chromium/,
    );
  });

  it('fails with an actionable error when no Playwright is available', () => {
    assert.throws(
      () =>
        selectBrowserMode({
          browser: 'chromium',
          hasPlaywrightPackage: false,
          hasPlaywrightCli: false,
        }),
      /Neither playwright package nor playwright-cli binary/,
    );
  });
});

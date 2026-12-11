import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEVICE_PROFILES,
  SUPPORTED_BROWSERS,
  allowedConsoleErrors,
  assertDeviceBrowserMatches,
  assertSupportedBrowser,
  browserLaunchOptions,
  isSupportedBrowser,
  resolveDeviceProfile,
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

  it('uses software WebGL only for headless Chromium', () => {
    assert.deepEqual(browserLaunchOptions('chromium').args, [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
    ]);
    assert.deepEqual(browserLaunchOptions('firefox', { platform: 'linux', hasDisplay: false }), {});
    assert.deepEqual(browserLaunchOptions('webkit'), {});
    assert.throws(() => browserLaunchOptions('safari'), /Unsupported browser/);
  });

  it('launches Firefox headed only on Linux with a display', () => {
    assert.deepEqual(browserLaunchOptions('firefox', { platform: 'linux', hasDisplay: true }), {
      headless: false,
    });
    assert.deepEqual(browserLaunchOptions('firefox', { platform: 'darwin', hasDisplay: true }), {});
    assert.deepEqual(
      browserLaunchOptions('chromium', { platform: 'linux', hasDisplay: true }).args,
      ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
    );
  });

  it('allows only the exact WebKit context-loss console warning', () => {
    assert.deepEqual(allowedConsoleErrors('chromium'), []);
    assert.deepEqual(allowedConsoleErrors('firefox'), []);
    const webkitAllowlist = allowedConsoleErrors('webkit');
    assert.equal(webkitAllowlist.length, 1);
    assert.ok(
      webkitAllowlist[0].test(
        'WebGL: INVALID_OPERATION: delete: object does not belong to this context',
      ),
    );
    assert.equal(webkitAllowlist[0].test('WebGL: another unrelated error'), false);
    assert.throws(() => allowedConsoleErrors('safari'), /Unsupported browser/);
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

  it('defines representative iOS and Android profiles with matching engines', () => {
    assert.deepEqual(Object.keys(DEVICE_PROFILES), ['iphone-15', 'pixel-7']);
    assert.deepEqual(resolveDeviceProfile('iphone-15'), {
      device: 'iPhone 15',
      browser: 'webkit',
      platform: 'darwin',
    });
    assert.deepEqual(resolveDeviceProfile('pixel-7'), {
      device: 'Pixel 7',
      browser: 'chromium',
      platform: 'linux',
    });
    assert.doesNotThrow(() =>
      assertDeviceBrowserMatches(resolveDeviceProfile('iphone-15'), 'webkit'),
    );
    assert.doesNotThrow(() =>
      assertDeviceBrowserMatches(resolveDeviceProfile('pixel-7'), 'chromium'),
    );
    assert.throws(
      () => assertDeviceBrowserMatches(resolveDeviceProfile('pixel-7'), 'firefox'),
      /requires chromium/,
    );
    assert.throws(() => resolveDeviceProfile('ipad'), /Unknown device profile/);
  });
});

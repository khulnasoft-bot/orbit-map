// Pure, browser-specific policy shared by the CI browser matrix and its regression tests.
// Kept free of Playwright imports so it can be tested without a browser installation.

export const SUPPORTED_BROWSERS = ['chromium', 'firefox', 'webkit'];

// Emulated device profiles stand in for physical devices; they do not replace hardware validation.
export const DEVICE_PROFILES = {
  'iphone-15': { device: 'iPhone 15', browser: 'webkit', platform: 'darwin' },
  'pixel-7': { device: 'Pixel 7', browser: 'chromium', platform: 'linux' },
};

export function resolveDeviceProfile(slug) {
  const profile = DEVICE_PROFILES[slug];
  if (!profile) {
    throw new Error(
      `Unknown device profile '${String(slug)}'. Expected one of ${Object.keys(DEVICE_PROFILES).join(', ')}.`,
    );
  }
  return profile;
}

export function assertDeviceBrowserMatches(profile, browser) {
  if (profile.browser !== browser) {
    throw new Error(
      `Device profile '${profile.device}' requires ${profile.browser}, received ${browser}.`,
    );
  }
}

export function isSupportedBrowser(browser) {
  return SUPPORTED_BROWSERS.includes(browser);
}

export function assertSupportedBrowser(browser) {
  if (!isSupportedBrowser(browser)) {
    throw new Error(
      `Unsupported browser '${String(browser)}'. Expected one of ${SUPPORTED_BROWSERS.join(', ')}.`,
    );
  }
}

export function browserLaunchOptions(
  browser,
  { platform = process.platform, hasDisplay = Boolean(process.env.DISPLAY) } = {},
) {
  assertSupportedBrowser(browser);
  // Chromium needs software WebGL in headless CI.
  if (browser === 'chromium') {
    return { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'] };
  }
  // Headless Firefox on Linux refuses WebGL contexts; headed Firefox under Xvfb gets Mesa's llvmpipe.
  if (browser === 'firefox' && platform === 'linux' && hasDisplay) {
    return { headless: false };
  }
  return {};
}

export function allowedConsoleErrors(browser) {
  assertSupportedBrowser(browser);
  // WebKit logs this WebGL warning when a context is deliberately lost and restored by the e2e check.
  // Keep the pattern exact so unrelated WebGL errors still fail the matrix.
  return browser === 'webkit'
    ? [/^WebGL: INVALID_OPERATION: delete: object does not belong to this context$/]
    : [];
}

export function usesPixelBaseline(browser) {
  assertSupportedBrowser(browser);
  // The committed golden PNG was captured with Chromium/SwiftShader; other engines are not pixel-comparable.
  return browser === 'chromium';
}

export function selectBrowserMode({ browser, hasPlaywrightPackage, hasPlaywrightCli }) {
  assertSupportedBrowser(browser);
  if (hasPlaywrightPackage) return 'playwright';
  if (hasPlaywrightCli && browser === 'chromium') return 'playwright-cli';
  if (hasPlaywrightCli) {
    throw new Error(
      `playwright-cli fallback only supports chromium in this environment (requested: ${browser}).`,
    );
  }
  throw new Error('Neither playwright package nor playwright-cli binary is available.');
}

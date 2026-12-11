// Pure, browser-specific policy shared by the CI browser matrix and its regression tests.
// Kept free of Playwright imports so it can be tested without a browser installation.

export const SUPPORTED_BROWSERS = ['chromium', 'firefox', 'webkit'];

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

export function browserLaunchOptions(browser) {
  assertSupportedBrowser(browser);
  // Chromium needs software WebGL in headless CI; Firefox and WebKit use their native WebGL stacks.
  return browser === 'chromium'
    ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'] }
    : {};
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

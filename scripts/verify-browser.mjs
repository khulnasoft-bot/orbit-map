import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

import {
  allowedConsoleErrors,
  assertDeviceBrowserMatches,
  assertSupportedBrowser,
  browserLaunchOptions,
  resolveDeviceProfile,
  selectBrowserMode,
  usesPixelBaseline,
} from './browser-matrix.mjs';

const BASELINE_PATH = path.resolve('tests/visual-baseline/globe-canvas-980x734.png');
const MAX_CHANNEL_DELTA = 16;
const MAX_DIFF_RATIO = 0.02;

function hasBinary(cmd) {
  const result = spawnSync('which', [cmd], { encoding: 'utf8' });
  return result.status === 0;
}

function parseArg(prefix) {
  const arg = process.argv.find((item) => item.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : null;
}

const targetBrowser = parseArg('--browser=') ?? process.env.ORBIT_BROWSER ?? 'chromium';
assertSupportedBrowser(targetBrowser);
const deviceSlug = parseArg('--device=');
const deviceProfile = deviceSlug ? resolveDeviceProfile(deviceSlug) : null;
if (deviceProfile) assertDeviceBrowserMatches(deviceProfile, targetBrowser);
const updateBaseline = process.argv.includes('--update-baseline');
const explicitUrl = parseArg('--url=');

async function waitForServer(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Retry until ready.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

function startPreviewServer(port = 4173) {
  const proc = spawn(
    process.execPath,
    [
      './node_modules/vite/bin/vite.js',
      'preview',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--strictPort',
    ],
    {
      cwd: 'apps/network-atlas',
      detached: true,
      stdio: 'ignore',
    },
  );
  proc.unref();
  return {
    url: `http://127.0.0.1:${port}`,
    stop: () => {
      if (proc.pid) {
        try {
          process.kill(-proc.pid, 'SIGTERM');
        } catch {
          // Process may have already exited.
        }
      }
    },
  };
}

function runCli(session, args) {
  const res = spawnSync('playwright-cli', [`-s=${session}`, ...args], {
    encoding: 'utf8',
    timeout: 30000,
  });
  if (res.status !== 0) {
    throw new Error(
      `playwright-cli ${args.join(' ')} failed (${res.status}): ${res.stderr || res.stdout}`,
    );
  }
  return res.stdout;
}

function extractJsonResult(output) {
  const marker = '### Result\n';
  const start = output.indexOf(marker);
  if (start === -1) {
    throw new Error(`Unexpected playwright-cli output (missing ### Result):\n${output}`);
  }
  const rest = output.slice(start + marker.length);
  const end = rest.indexOf('\n### ');
  const jsonText = (end === -1 ? rest : rest.slice(0, end)).trim();
  return JSON.parse(jsonText);
}

function buildPixelDiffBrowserScript(baselineDataUrl) {
  return `async () => {
    const c = document.querySelector('canvas.orbit-map-canvas');
    if (!c) throw new Error('Missing globe canvas');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const liveDataUrl = c.toDataURL('image/png');
    const loadImage = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to decode PNG image'));
        img.src = src;
      });
    const [goldenImg, liveImg] = await Promise.all([
      loadImage(${JSON.stringify(baselineDataUrl)}),
      loadImage(liveDataUrl),
    ]);
    if (goldenImg.width !== liveImg.width || goldenImg.height !== liveImg.height) {
      return {
        dimensionMismatch: true,
        golden: [goldenImg.width, goldenImg.height],
        live: [liveImg.width, liveImg.height],
        diffRatio: 1
      };
    }
    const w = goldenImg.width;
    const h = goldenImg.height;
    const gCanvas = document.createElement('canvas');
    gCanvas.width = w;
    gCanvas.height = h;
    const gCtx = gCanvas.getContext('2d');
    gCtx.drawImage(goldenImg, 0, 0);
    const lCanvas = document.createElement('canvas');
    lCanvas.width = w;
    lCanvas.height = h;
    const lCtx = lCanvas.getContext('2d');
    lCtx.drawImage(liveImg, 0, 0);
    const gData = gCtx.getImageData(0, 0, w, h).data;
    const lData = lCtx.getImageData(0, 0, w, h).data;
    let diffPixels = 0;
    const totalPixels = w * h;
    for (let i = 0; i < gData.length; i += 4) {
      if (
        Math.abs(gData[i] - lData[i]) > ${MAX_CHANNEL_DELTA} ||
        Math.abs(gData[i + 1] - lData[i + 1]) > ${MAX_CHANNEL_DELTA} ||
        Math.abs(gData[i + 2] - lData[i + 2]) > ${MAX_CHANNEL_DELTA}
      ) {
        diffPixels += 1;
      }
    }
    return {
      dimensionMismatch: false,
      width: w,
      height: h,
      diffPixels,
      totalPixels,
      diffRatio: diffPixels / totalPixels
    };
  }`;
}

async function saveOrVerifyCanvasBaseline(evaluateFn, liveDataUrl) {
  if (updateBaseline || !existsSync(BASELINE_PATH)) {
    const base64 = liveDataUrl.replace(/^data:image\/png;base64,/, '');
    await mkdir(path.dirname(BASELINE_PATH), { recursive: true });
    await writeFile(BASELINE_PATH, Buffer.from(base64, 'base64'));
    console.log(`Saved visual baseline PNG at ${path.relative(process.cwd(), BASELINE_PATH)}`);
    return { diffRatio: 0, updated: true };
  }

  const baselineBytes = await readFile(BASELINE_PATH);
  const baselineDataUrl = `data:image/png;base64,${baselineBytes.toString('base64')}`;
  const diff = await evaluateFn(buildPixelDiffBrowserScript(baselineDataUrl));
  assert.equal(
    diff.dimensionMismatch,
    false,
    `Visual baseline dimension mismatch: ${JSON.stringify(diff)}`,
  );
  assert.ok(
    diff.diffRatio <= MAX_DIFF_RATIO,
    `Visual baseline pixel diff ${(diff.diffRatio * 100).toFixed(2)}% exceeds ${(MAX_DIFF_RATIO * 100).toFixed(2)}% threshold (${diff.diffPixels}/${diff.totalPixels} pixels).`,
  );
  return { diffRatio: diff.diffRatio, updated: false };
}

async function runWithPlaywrightCli(targetUrl) {
  if (targetBrowser !== 'chromium') {
    throw new Error(
      `playwright-cli fallback only supports chromium in this environment (requested: ${targetBrowser}).`,
    );
  }
  const session = `orbit-verify-${process.pid}`;
  runCli(session, ['open', targetUrl]);
  try {
    runCli(session, ['resize', '1280', '800']);
    const canvasInfo = extractJsonResult(
      runCli(session, [
        'eval',
        `async () => {
          const c = document.querySelector('canvas.orbit-map-canvas');
          if (!c) return { missing: true };
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const gl = c.getContext('webgl2') || c.getContext('webgl');
          return {
            missing: false,
            width: c.width,
            height: c.height,
            webgl2: typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
            hasWebgl: Boolean(gl),
            touchAction: getComputedStyle(c).touchAction,
            dataUrl: c.toDataURL('image/png'),
            status: document.querySelector('.top-status')?.textContent ?? ''
          };
        }`,
      ]),
    );
    assert.equal(canvasInfo.missing, false, 'Expected orbit-map-canvas element');
    assert.equal(canvasInfo.hasWebgl, true, 'Expected active WebGL context');
    assert.ok(canvasInfo.width > 0 && canvasInfo.height > 0, 'Expected non-zero canvas dimensions');
    assert.equal(canvasInfo.touchAction, 'none', 'Expected touch-action: none on globe canvas');
    assert.ok(canvasInfo.dataUrl.length > 10000, 'Expected non-blank rendered WebGL canvas');
    assert.match(canvasInfo.status, /^Ready/);

    const visual = await saveOrVerifyCanvasBaseline(
      async (script) => extractJsonResult(runCli(session, ['eval', script])),
      canvasInfo.dataUrl,
    );

    const selection = extractJsonResult(
      runCli(session, [
        'eval',
        `async () => {
          const btn = Array.from(document.querySelectorAll('button.feature-item')).find((b) =>
            b.textContent?.includes('Dhaka POP'),
          );
          btn?.click();
          await new Promise((r) => setTimeout(r, 150));
          return {
            heading: document.querySelector('.details-card h2')?.textContent ?? null,
            hasChartSvg: Boolean(document.querySelector('.details-card svg.recharts-surface')),
            chartBars: document.querySelectorAll('.details-card svg .recharts-bar-rectangle').length
          };
        }`,
      ]),
    );
    assert.equal(selection.heading, 'Dhaka POP (synthetic)');
    assert.equal(selection.hasChartSvg, true, 'Expected Recharts SVG in details card');
    assert.equal(selection.chartBars, 2, 'Expected 2 connected peer latency bars for Dhaka POP');

    const contextRecovery = extractJsonResult(
      runCli(session, [
        'eval',
        `async () => {
          const c = document.querySelector('canvas.orbit-map-canvas');
          const gl = c.getContext('webgl2') || c.getContext('webgl');
          const ext = gl?.getExtension('WEBGL_lose_context');
          if (!ext) return { supported: false };
          ext.loseContext();
          await new Promise((r) => setTimeout(r, 120));
          const lostStatus = document.querySelector('.top-status')?.textContent ?? '';
          ext.restoreContext();
          await new Promise((r) => setTimeout(r, 180));
          const restoredStatus = document.querySelector('.top-status')?.textContent ?? '';
          return { supported: true, lostStatus, restoredStatus, restoredAlive: !gl.isContextLost() };
        }`,
      ]),
    );
    if (contextRecovery.supported) {
      assert.match(contextRecovery.lostStatus, /context was lost/i);
      assert.match(contextRecovery.restoredStatus, /^Ready/);
      assert.equal(contextRecovery.restoredAlive, true);
    }

    runCli(session, ['resize', '390', '844']);
    const mobile = extractJsonResult(
      runCli(session, [
        'eval',
        `async () => {
          const toggle = document.querySelector('.mobile-menu-toggle');
          toggle?.click();
          await new Promise((r) => setTimeout(r, 100));
          return {
            innerWidth: window.innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
            expanded: toggle?.getAttribute('aria-expanded'),
            sidebarOpen: document.getElementById('atlas-sidebar')?.classList.contains('is-mobile-open') ?? false
          };
        }`,
      ]),
    );
    assert.ok(
      mobile.scrollWidth <= mobile.innerWidth,
      `Mobile horizontal overflow: ${mobile.scrollWidth} > ${mobile.innerWidth}`,
    );
    assert.equal(mobile.expanded, 'true');
    assert.equal(mobile.sidebarOpen, true);
    return visual;
  } finally {
    try {
      runCli(session, ['close']);
    } catch {
      // Ignore close cleanup failures.
    }
  }
}

async function runDeviceTouchChecks(page, profile) {
  const label = profile.device;
  const initial = await page.evaluate(() => ({
    maxTouchPoints: navigator.maxTouchPoints,
    coarsePointer: window.matchMedia('(pointer: coarse)').matches,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  // WebKit does not expose navigator.maxTouchPoints under emulation; either signal is sufficient.
  assert.ok(
    initial.maxTouchPoints > 0 || initial.coarsePointer,
    `${label}: expected touch support (${JSON.stringify(initial)})`,
  );
  assert.ok(initial.innerWidth > 0 && initial.innerHeight > 0, `${label}: expected a viewport`);
  assert.ok(
    initial.scrollWidth <= initial.innerWidth,
    `${label}: horizontal overflow ${initial.scrollWidth} > ${initial.innerWidth}`,
  );

  await page.locator('.mobile-menu-toggle').tap();
  const opened = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    expanded: document.querySelector('.mobile-menu-toggle')?.getAttribute('aria-expanded'),
    sidebarOpen:
      document.getElementById('atlas-sidebar')?.classList.contains('is-mobile-open') ?? false,
  }));
  assert.equal(opened.expanded, 'true', `${label}: controls drawer did not open on tap`);
  assert.equal(opened.sidebarOpen, true, `${label}: controls drawer is not visible`);
  assert.ok(
    opened.scrollWidth <= opened.innerWidth,
    `${label}: horizontal overflow with drawer open ${opened.scrollWidth} > ${opened.innerWidth}`,
  );

  await page.getByLabel('Light theme').tap();
  const themeClass = await page.locator('main.app-shell').getAttribute('class');
  assert.match(themeClass ?? '', /theme-light/, `${label}: theme toggle did not respond to tap`);

  await page.getByRole('button', { name: /Dhaka POP/ }).tap();
  await page.waitForSelector('.details-card svg.recharts-surface');
  const bars = await page.locator('.details-card svg .recharts-bar-rectangle').count();
  assert.equal(bars, 2, `${label}: expected 2 connected peer latency bars after tap`);

  const canvasBox = await page.locator('canvas.orbit-map-canvas').boundingBox();
  assert.ok(canvasBox, `${label}: missing globe canvas`);
  await page.touchscreen.tap(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 2);
  const afterCanvasTap = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas.orbit-map-canvas');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return {
      status: document.querySelector('.top-status')?.textContent ?? '',
      touchAction: getComputedStyle(canvas).touchAction,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  });
  assert.match(afterCanvasTap.status, /^Ready/, `${label}: canvas tap left the map in a bad state`);
  assert.equal(
    afterCanvasTap.touchAction,
    'none',
    `${label}: expected touch-action: none on canvas`,
  );
  assert.ok(
    afterCanvasTap.scrollWidth <= afterCanvasTap.innerWidth,
    `${label}: horizontal overflow after canvas tap`,
  );

  await page.locator('.mobile-menu-toggle').tap();
  const closed = await page.evaluate(() => ({
    expanded: document.querySelector('.mobile-menu-toggle')?.getAttribute('aria-expanded'),
    sidebarOpen:
      document.getElementById('atlas-sidebar')?.classList.contains('is-mobile-open') ?? false,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.equal(closed.expanded, 'false', `${label}: controls drawer did not close on tap`);
  assert.equal(closed.sidebarOpen, false, `${label}: controls drawer remains visible`);
  assert.ok(
    closed.scrollWidth <= closed.innerWidth,
    `${label}: horizontal overflow with drawer closed`,
  );
}

async function runWithPlaywrightPackage(targetUrl) {
  const pw = await import('playwright');
  const launcher = pw[targetBrowser];
  if (!launcher) {
    throw new Error(`Playwright does not provide a '${targetBrowser}' launcher.`);
  }
  const browser = await launcher.launch(browserLaunchOptions(targetBrowser));
  const pageErrors = [];
  const consoleErrors = [];
  try {
    const descriptor = deviceProfile ? pw.devices?.[deviceProfile.device] : undefined;
    if (deviceProfile && !descriptor) {
      throw new Error(`Playwright does not provide a '${deviceProfile.device}' device descriptor.`);
    }
    const page = await browser.newPage(descriptor ?? { viewport: { width: 1280, height: 800 } });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas.orbit-map-canvas');
    const canvasInfo = await page.evaluate(async () => {
      const c = document.querySelector('canvas.orbit-map-canvas');
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      return {
        width: c.width,
        height: c.height,
        hasWebgl: Boolean(gl),
        touchAction: getComputedStyle(c).touchAction,
        dataUrl: c.toDataURL('image/png'),
        status: document.querySelector('.top-status')?.textContent ?? '',
      };
    });
    assert.equal(canvasInfo.hasWebgl, true);
    assert.ok(canvasInfo.width > 0 && canvasInfo.height > 0);
    assert.equal(canvasInfo.touchAction, 'none');
    assert.ok(canvasInfo.dataUrl.length > 10000);
    assert.match(canvasInfo.status, /^Ready/);

    const visual =
      usesPixelBaseline(targetBrowser) && !deviceProfile
        ? await saveOrVerifyCanvasBaseline(
            (script) => page.evaluate(`(${script})()`),
            canvasInfo.dataUrl,
          )
        : { diffRatio: 0, updated: false };

    // On emulated devices the sidebar starts closed; runDeviceTouchChecks opens it and taps the feature.
    if (!deviceProfile) {
      await page.getByRole('button', { name: /Dhaka POP/ }).click();
      await page.waitForSelector('.details-card svg.recharts-surface');
      const bars = await page.locator('.details-card svg .recharts-bar-rectangle').count();
      assert.equal(bars, 2);
    }

    const recovery = await page.evaluate(async () => {
      const c = document.querySelector('canvas.orbit-map-canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const ext = gl?.getExtension('WEBGL_lose_context');
      if (!ext) return { supported: false };
      ext.loseContext();
      await new Promise((r) => setTimeout(r, 120));
      const lostStatus = document.querySelector('.top-status')?.textContent ?? '';
      ext.restoreContext();
      await new Promise((r) => setTimeout(r, 180));
      const restoredStatus = document.querySelector('.top-status')?.textContent ?? '';
      return { supported: true, lostStatus, restoredStatus, restoredAlive: !gl.isContextLost() };
    });
    if (recovery.supported) {
      assert.match(recovery.lostStatus, /context was lost/i);
      assert.match(recovery.restoredStatus, /^Ready/);
      assert.equal(recovery.restoredAlive, true);
    }

    if (deviceProfile) {
      await runDeviceTouchChecks(page, deviceProfile);
    } else {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.locator('.mobile-menu-toggle').click();
      const mobile = await page.evaluate(() => ({
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        expanded: document.querySelector('.mobile-menu-toggle')?.getAttribute('aria-expanded'),
        sidebarOpen:
          document.getElementById('atlas-sidebar')?.classList.contains('is-mobile-open') ?? false,
      }));
      assert.ok(mobile.scrollWidth <= mobile.innerWidth);
      assert.equal(mobile.expanded, 'true');
      assert.equal(mobile.sidebarOpen, true);
    }
    assert.deepEqual(pageErrors, []);
    const expectedConsoleErrors = allowedConsoleErrors(targetBrowser);
    const unexpectedConsoleErrors = consoleErrors.filter(
      (message) => !expectedConsoleErrors.some((pattern) => pattern.test(message.trim())),
    );
    assert.deepEqual(unexpectedConsoleErrors, []);
    return visual;
  } finally {
    await browser.close();
  }
}

const server = explicitUrl ? null : startPreviewServer(4173);
const targetUrl = explicitUrl ?? server.url;

try {
  await waitForServer(targetUrl);
  let hasPlaywrightPackage = false;
  try {
    await import('playwright');
    hasPlaywrightPackage = true;
  } catch {
    hasPlaywrightPackage = false;
  }

  const mode = selectBrowserMode({
    browser: targetBrowser,
    hasPlaywrightPackage,
    hasPlaywrightCli: hasBinary('playwright-cli'),
  });
  const visual =
    mode === 'playwright'
      ? await runWithPlaywrightPackage(targetUrl)
      : await runWithPlaywrightCli(targetUrl);

  const profileLabel = deviceProfile ? ` ${deviceProfile.device} (emulated device profile)` : '';
  console.log(
    `Browser WebGL, pixel baseline (${(visual.diffRatio * 100).toFixed(2)}% diff), Recharts chart, context recovery, and mobile checks passed on ${targetBrowser}${profileLabel} for ${targetUrl}.`,
  );
} finally {
  server?.stop();
}

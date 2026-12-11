#!/usr/bin/env node
// Reusable browser performance harness. Run it on representative physical hardware with a real GPU;
// headless/software rendering is only a smoke test and must not be reported as a hardware baseline.

import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { assertSupportedBrowser, browserLaunchOptions } from './browser-matrix.mjs';

export function percentile(values, quantile) {
  if (!Array.isArray(values) || values.length === 0) return null;
  if (quantile < 0 || quantile > 1) throw new Error(`Quantile ${quantile} is outside [0, 1].`);
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil(quantile * sorted.length);
  return sorted[Math.max(0, Math.min(sorted.length - 1, rank - 1))];
}

export function summarizeFrameTimes(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const round = (value) => Number(value.toFixed(2));
  const avg = values.reduce((total, value) => total + value, 0) / values.length;
  const p50 = percentile(values, 0.5);
  return {
    samples: values.length,
    avgMs: round(avg),
    p50Ms: round(p50),
    p95Ms: round(percentile(values, 0.95)),
    fpsFromP50: round(1000 / p50),
  };
}

export function parseArgs(argv) {
  const args = {
    browser: 'chromium',
    scenario: 'demo',
    durationMs: 5000,
    output: null,
    url: null,
    profile: 'standard',
    headed: false,
  };
  for (const token of argv) {
    // pnpm run <script> -- <args> passes the separator through to the script.
    if (token === '--') continue;
    if (token === '--headed') {
      args.headed = true;
      continue;
    }
    const match = /^--([^=]+)=(.*)$/.exec(token);
    if (!match) throw new Error(`Unknown argument '${token}'.`);
    const [, name, value] = match;
    switch (name) {
      case 'browser':
        args.browser = value;
        break;
      case 'scenario':
        args.scenario = value;
        break;
      case 'duration-ms':
        args.durationMs = Number(value);
        break;
      case 'output':
        args.output = value;
        break;
      case 'url':
        args.url = value;
        break;
      case 'profile':
        args.profile = value;
        break;
      default:
        throw new Error(`Unknown argument '--${name}'.`);
    }
  }
  assertSupportedBrowser(args.browser);
  if (!Number.isFinite(args.durationMs) || args.durationMs <= 0) {
    throw new Error('--duration-ms must be a positive number.');
  }
  return args;
}

export function hardwareLaunchOptions(browser, { headless = false } = {}) {
  assertSupportedBrowser(browser);
  // The verification matrix forces SwiftShader for Chromium; hardware measurement must not.
  const options = browserLaunchOptions(browser, {
    platform: process.platform,
    hasDisplay: Boolean(process.env.DISPLAY),
  });
  // Headless Chromium needs SwiftShader to create a WebGL context; headed hardware runs must not use it.
  if (browser === 'chromium' && !headless) delete options.args;
  return { ...options, headless };
}

function startPreviewServer(port) {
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
    { cwd: 'apps/network-atlas', detached: true, stdio: 'ignore' },
  );
  proc.unref();
  return {
    url: `http://127.0.0.1:${port}`,
    stop: () => {
      if (proc.pid) {
        try {
          process.kill(-proc.pid, 'SIGTERM');
        } catch {
          // Already stopped.
        }
      }
    },
  };
}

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

// Running before page scripts: count live WebGL GPU allocations without app changes.
function gpuCounterInitScript() {
  const created = {};
  const deleted = {};
  const prototypes = [
    window.WebGLRenderingContext?.prototype,
    window.WebGL2RenderingContext?.prototype,
  ].filter(Boolean);
  for (const prototype of prototypes) {
    for (const kind of [
      'Buffer',
      'Texture',
      'Program',
      'Shader',
      'Framebuffer',
      'Renderbuffer',
      'VertexArray',
    ]) {
      const createName = `create${kind}`;
      const deleteName = `delete${kind}`;
      const create = prototype[createName];
      const remove = prototype[deleteName];
      if (typeof create === 'function') {
        prototype[createName] = function (...args) {
          const object = create.apply(this, args);
          if (object) created[kind] = (created[kind] ?? 0) + 1;
          return object;
        };
      }
      if (typeof remove === 'function') {
        prototype[deleteName] = function (...args) {
          if (args[0]) deleted[kind] = (deleted[kind] ?? 0) + 1;
          return remove.apply(this, args);
        };
      }
    }
  }
  window.__orbitGpuCounters = { created, deleted };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { chromium, firefox, webkit } = await import('playwright');
  const launcher = { chromium, firefox, webkit }[args.browser];
  const browser = await launcher.launch(
    hardwareLaunchOptions(args.browser, { headless: !args.headed }),
  );
  const server = args.url ? null : startPreviewServer(4183);
  const targetUrl = args.url ?? server.url;
  try {
    await waitForServer(targetUrl);
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.addInitScript(gpuCounterInitScript);

    let cdp = null;
    let beforeMetrics = null;
    if (args.browser === 'chromium') {
      cdp = await context.newCDPSession(page);
      await cdp.send('Performance.enable');
      const metrics = (await cdp.send('Performance.getMetrics')).metrics;
      beforeMetrics = Object.fromEntries(metrics.map((metric) => [metric.name, metric.value]));
    }

    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas.orbit-map-canvas');
    await page.evaluate(() => {
      window.__orbitLongTasks = [];
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            window.__orbitLongTasks.push({ startMs: entry.startTime, durationMs: entry.duration });
          }
        }).observe({ entryTypes: ['longtask'] });
      } catch {
        // longtask entries are not supported in every engine.
      }
    });

    const environment = await page.evaluate(() => {
      const canvas = document.querySelector('canvas.orbit-map-canvas');
      const gl = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      return {
        userAgent: navigator.userAgent,
        dpr: window.devicePixelRatio,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        gpu: {
          webgl2:
            typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
          vendor: info ? gl.getParameter(info.UNMASKED_VENDOR_WEBGL) : null,
          renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null,
        },
      };
    });

    const frameTimes = await page.evaluate(async (durationMs) => {
      const samples = [];
      await new Promise((resolve) => {
        const started = performance.now();
        let previous = 0;
        const tick = (now) => {
          if (previous) samples.push(now - previous);
          previous = now;
          if (now - started >= durationMs) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return samples;
    }, args.durationMs);

    const memory = await page.evaluate(async () => {
      const result = { usedJsHeapMB: null, uaSpecificMemoryMB: null };
      if (performance.memory) result.usedJsHeapMB = performance.memory.usedJSHeapSize / 1048576;
      if (typeof performance.measureUserAgentSpecificMemory === 'function') {
        try {
          const measurement = await performance.measureUserAgentSpecificMemory();
          result.uaSpecificMemoryMB = measurement.bytes / 1048576;
        } catch {
          // Requires cross-origin isolation; leave null when unavailable.
        }
      }
      return result;
    });

    const longTasks = await page.evaluate(() => window.__orbitLongTasks);
    const gpuResources = await page.evaluate(() => {
      const raw = window.__orbitGpuCounters ?? { created: {}, deleted: {} };
      const live = {};
      for (const kind of new Set([...Object.keys(raw.created), ...Object.keys(raw.deleted)])) {
        live[kind] = Math.max(0, (raw.created[kind] ?? 0) - (raw.deleted[kind] ?? 0));
      }
      return { created: raw.created, deleted: raw.deleted, live };
    });

    let cpu = {
      longTaskCount: longTasks.length,
      longTaskDurationMs: Number(
        longTasks.reduce((sum, task) => sum + task.durationMs, 0).toFixed(2),
      ),
    };
    if (cdp && beforeMetrics) {
      const metrics = (await cdp.send('Performance.getMetrics')).metrics;
      const afterMetrics = Object.fromEntries(metrics.map((metric) => [metric.name, metric.value]));
      cpu = {
        ...cpu,
        taskDurationMs: Number(
          ((afterMetrics.TaskDuration - beforeMetrics.TaskDuration) * 1000).toFixed(2),
        ),
        scriptDurationMs: Number(
          ((afterMetrics.ScriptDuration - beforeMetrics.ScriptDuration) * 1000).toFixed(2),
        ),
        layoutDurationMs: Number(
          ((afterMetrics.LayoutDuration - beforeMetrics.LayoutDuration) * 1000).toFixed(2),
        ),
      };
    }

    const report = {
      generatedAt: new Date().toISOString(),
      scenario: args.scenario,
      targetUrl,
      settings: {
        durationMs: args.durationMs,
        browser: args.browser,
        browserVersion: browser.version(),
        headless: !args.headed,
        qualityProfile: args.profile,
        node: process.version,
        os: `${process.platform}-${process.arch}`,
        displayAvailable: Boolean(process.env.DISPLAY),
      },
      environment,
      frame: summarizeFrameTimes(frameTimes),
      cpu,
      memory,
      gpuResources,
    };

    if (args.output) {
      const outputPath = path.resolve(args.output);
      await mkdir(path.dirname(outputPath), { recursive: true });
      await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
      console.log(`Wrote GPU baseline report to ${outputPath}`);
    }
    console.log(
      JSON.stringify(
        { settings: report.settings, gpu: environment.gpu, frame: report.frame, cpu, memory },
        null,
        2,
      ),
    );
  } finally {
    await browser.close();
    server?.stop();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}

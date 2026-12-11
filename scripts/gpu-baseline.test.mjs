import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  hardwareLaunchOptions,
  parseArgs,
  percentile,
  summarizeFrameTimes,
} from './measure-gpu-baseline.mjs';

describe('GPU baseline harness', () => {
  it('computes nearest-rank percentiles without mutating inputs', () => {
    const values = [5, 1, 3, 2, 4];
    assert.equal(percentile(values, 0.5), 3);
    assert.equal(percentile(values, 0.95), 5);
    assert.equal(percentile([], 0.5), null);
    assert.deepEqual(values, [5, 1, 3, 2, 4]);
    assert.throws(() => percentile(values, 1.5), /outside/);
  });

  it('summarizes frame times with p50/p95 and FPS', () => {
    const summary = summarizeFrameTimes([10, 20, 30, 40, 100]);
    assert.deepEqual(summary, {
      samples: 5,
      avgMs: 40,
      p50Ms: 30,
      p95Ms: 100,
      fpsFromP50: 33.33,
    });
    assert.equal(summarizeFrameTimes([]), null);
  });

  it('parses flags with safe defaults and actionable errors', () => {
    const defaults = parseArgs([]);
    assert.equal(defaults.browser, 'chromium');
    assert.equal(defaults.scenario, 'demo');
    assert.equal(defaults.durationMs, 5000);
    assert.equal(defaults.headed, false);

    const parsed = parseArgs([
      '--browser=webkit',
      '--scenario=medium',
      '--duration-ms=2500',
      '--output=/tmp/report.json',
      '--headed',
    ]);
    assert.equal(parsed.browser, 'webkit');
    assert.equal(parsed.scenario, 'medium');
    assert.equal(parsed.durationMs, 2500);
    assert.equal(parsed.output, '/tmp/report.json');
    assert.equal(parsed.headed, true);
    assert.deepEqual(parseArgs(['--', '--browser=webkit']), {
      ...defaults,
      browser: 'webkit',
    });

    assert.throws(() => parseArgs(['--browser=safari']), /Unsupported browser/);
    assert.throws(() => parseArgs(['--duration-ms=0']), /positive number/);
    assert.throws(() => parseArgs(['--bogus=1']), /Unknown argument/);
  });

  it('removes software WebGL flags for hardware measurement', () => {
    const options = hardwareLaunchOptions('chromium', { headless: false });
    assert.equal(options.args, undefined);
    assert.equal(options.headless, false);
    const headless = hardwareLaunchOptions('chromium', { headless: true });
    assert.equal(headless.headless, true);
    assert.deepEqual(headless.args, [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
    ]);
    assert.deepEqual(hardwareLaunchOptions('webkit'), { headless: false });
  });
});

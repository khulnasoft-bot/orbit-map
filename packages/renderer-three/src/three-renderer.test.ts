import { describe, expect, it } from 'vitest';
import { ThreeRendererAdapter } from './three-renderer.js';

describe('ThreeRendererAdapter', () => {
  it('reports capability metadata, quality profiles, and throws an actionable error when WebGL is unavailable', () => {
    const adapter = new ThreeRendererAdapter({ qualityProfile: 'low' });
    expect(adapter.capabilities.webgl).toBe(false);
    expect(adapter.getQualityProfile()).toBe('low');
    expect(() => adapter.mount({ clientWidth: 100, clientHeight: 100 } as HTMLElement)).toThrow(
      /WebGL is unavailable/,
    );
  });

  it('supports idempotent destroy before mount', () => {
    const adapter = new ThreeRendererAdapter();
    expect(() => adapter.destroy()).not.toThrow();
    expect(() => adapter.destroy()).not.toThrow();
  });
});

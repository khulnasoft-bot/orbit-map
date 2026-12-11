import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => {
  const rendererCtorCalls: Array<Record<string, unknown>> = [];
  const controlsInstances: Array<{
    autoRotate: boolean;
    autoRotateSpeed: number;
    enableDamping: boolean;
    dampingFactor: number;
    minDistance: number;
    maxDistance: number;
    update: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
    emitChange: () => void;
  }> = [];
  const rendererInstances: Array<{
    domElement: {
      className: string;
      style: { cursor: string };
      setAttribute: ReturnType<typeof vi.fn>;
      addEventListener: ReturnType<typeof vi.fn>;
      removeEventListener: ReturnType<typeof vi.fn>;
      getBoundingClientRect: ReturnType<typeof vi.fn>;
      remove: ReturnType<typeof vi.fn>;
    };
    setPixelRatio: ReturnType<typeof vi.fn>;
    setSize: ReturnType<typeof vi.fn>;
    render: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
    outputColorSpace: unknown;
  }> = [];
  return { rendererCtorCalls, controlsInstances, rendererInstances };
});

vi.mock('three', async () => {
  const actual = await vi.importActual<typeof import('three')>('three');
  class MockWebGLRenderer {
    domElement: {
      className: string;
      style: { cursor: string };
      setAttribute: ReturnType<typeof vi.fn>;
      addEventListener: ReturnType<typeof vi.fn>;
      removeEventListener: ReturnType<typeof vi.fn>;
      getBoundingClientRect: ReturnType<typeof vi.fn>;
      remove: ReturnType<typeof vi.fn>;
    };
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    render = vi.fn();
    dispose = vi.fn();
    outputColorSpace: unknown = null;

    constructor(opts: Record<string, unknown>) {
      hoisted.rendererCtorCalls.push(opts);
      const listeners = new Map<string, Set<(event: Event) => void>>();
      this.domElement = {
        className: '',
        style: { cursor: '' },
        setAttribute: vi.fn(),
        addEventListener: vi.fn((type: string, fn: (event: Event) => void) => {
          if (!listeners.has(type)) listeners.set(type, new Set());
          listeners.get(type)!.add(fn);
        }),
        removeEventListener: vi.fn((type: string, fn: (event: Event) => void) => {
          listeners.get(type)?.delete(fn);
        }),
        getBoundingClientRect: vi.fn(() => ({ left: 0, top: 0, width: 400, height: 300 })),
        remove: vi.fn(),
        // Helper exposed on mock element for dispatching synthetic events in tests:
        ...({
          __listeners: listeners,
        } as Record<string, unknown>),
      };
      hoisted.rendererInstances.push(this);
    }
  }
  return {
    ...actual,
    WebGLRenderer: MockWebGLRenderer,
  };
});

vi.mock('three/examples/jsm/controls/OrbitControls.js', () => {
  class MockOrbitControls {
    autoRotate = false;
    autoRotateSpeed = 0;
    enableDamping = false;
    dampingFactor = 0;
    minDistance = 0;
    maxDistance = 0;
    update = vi.fn();
    dispose = vi.fn();
    private readonly listeners = new Map<string, Set<() => void>>();
    addEventListener = vi.fn((type: string, fn: () => void) => {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type)!.add(fn);
    });
    removeEventListener = vi.fn((type: string, fn: () => void) => {
      this.listeners.get(type)?.delete(fn);
    });
    emitChange = (): void => {
      for (const fn of this.listeners.get('change') ?? []) {
        fn();
      }
    };
    constructor() {
      hoisted.controlsInstances.push(this);
    }
  }
  return { OrbitControls: MockOrbitControls };
});

import { ThreeRendererAdapter } from './three-renderer.js';

function stubBrowserEnvironment(options: { reducedMotion: boolean; devicePixelRatio?: number }) {
  let rafId = 0;
  const requestAnimationFrame = vi.fn(() => {
    rafId += 1;
    return rafId;
  });
  const cancelAnimationFrame = vi.fn();
  const disconnect = vi.fn();
  const observe = vi.fn();

  vi.stubGlobal('WebGL2RenderingContext', function WebGL2RenderingContext() {});
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = observe;
      disconnect = disconnect;
    },
  );
  vi.stubGlobal('window', {
    devicePixelRatio: options.devicePixelRatio ?? 2,
    requestAnimationFrame,
    cancelAnimationFrame,
    matchMedia: vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? options.reducedMotion : false,
    })),
  });

  return { requestAnimationFrame, cancelAnimationFrame, disconnect, observe };
}

function dispatchCanvasEvent(
  domElement: unknown,
  type: string,
  event: Record<string, unknown> = {},
): void {
  const listeners = (domElement as { __listeners: Map<string, Set<(e: unknown) => void>> })
    .__listeners;
  for (const fn of listeners.get(type) ?? []) {
    fn(event);
  }
}

describe('ThreeRendererAdapter', () => {
  beforeEach(() => {
    hoisted.rendererCtorCalls.length = 0;
    hoisted.controlsInstances.length = 0;
    hoisted.rendererInstances.length = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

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

  it('handles WebGL context loss and restoration and tears down listeners cleanly on destroy', () => {
    const env = stubBrowserEnvironment({ reducedMotion: false, devicePixelRatio: 2 });
    const events: Array<{ name: string; payload: unknown }> = [];
    const adapter = new ThreeRendererAdapter({ qualityProfile: 'standard', autoRotate: true });
    adapter.bindEvents((name, payload) => {
      events.push({ name, payload });
    });

    const container = {
      clientWidth: 640,
      clientHeight: 480,
      appendChild: vi.fn(),
    } as unknown as HTMLElement;

    adapter.mount(container);
    expect(adapter.capabilities.webgl2).toBe(true);
    expect(env.observe).toHaveBeenCalledWith(container);
    expect(env.requestAnimationFrame).toHaveBeenCalledTimes(1);

    const renderer = hoisted.rendererInstances[0]!;
    const preventDefault = vi.fn();
    dispatchCanvasEvent(renderer.domElement, 'webglcontextlost', { preventDefault });

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(env.cancelAnimationFrame).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(1);
    expect(events[0]!.name).toBe('error');

    dispatchCanvasEvent(renderer.domElement, 'webglcontextrestored');
    expect(env.requestAnimationFrame).toHaveBeenCalledTimes(2);
    expect(events).toHaveLength(2);
    expect(events[1]!.name).toBe('ready');

    adapter.destroy();
    adapter.destroy();
    expect(env.disconnect).toHaveBeenCalledTimes(1);
    expect(renderer.domElement.removeEventListener).toHaveBeenCalledTimes(5);
    expect(renderer.domElement.remove).toHaveBeenCalledTimes(1);
    expect(renderer.dispose).toHaveBeenCalledTimes(1);
    expect(hoisted.controlsInstances[0]!.dispose).toHaveBeenCalledTimes(1);
  });

  it('enforces low quality profile pixel ratio cap and honors prefers-reduced-motion', () => {
    stubBrowserEnvironment({ reducedMotion: true, devicePixelRatio: 3 });
    const adapter = new ThreeRendererAdapter({
      qualityProfile: 'low',
      autoRotate: true,
    });
    const container = {
      clientWidth: 800,
      clientHeight: 600,
      appendChild: vi.fn(),
    } as unknown as HTMLElement;

    adapter.mount(container);
    expect(adapter.capabilities.reducedMotionPreferred).toBe(true);
    expect(hoisted.rendererCtorCalls[0]).toMatchObject({
      antialias: false,
      powerPreference: 'low-power',
    });
    expect(hoisted.rendererInstances[0]!.setPixelRatio).toHaveBeenCalledWith(1);
    expect(hoisted.controlsInstances[0]!.autoRotate).toBe(false);

    // Camera transition should snap immediately when reduced motion is preferred.
    adapter
      .getCamera()
      .setPose({ target: { lat: 20, lng: 45 }, distance: 2.5 }, { durationMs: 600 });
    const pose = adapter.getCamera().getPose();
    expect(pose.target.lat).toBeCloseTo(20, 4);
    expect(pose.target.lng).toBeCloseTo(45, 4);
    expect(pose.distance).toBeCloseTo(2.5, 4);

    adapter.destroy();
  });

  it('notifies camera subscribers on setPose and OrbitControls change and cleans up on unsubscribe or destroy', () => {
    stubBrowserEnvironment({ reducedMotion: true, devicePixelRatio: 1 });
    const adapter = new ThreeRendererAdapter();
    const container = {
      clientWidth: 800,
      clientHeight: 600,
      appendChild: vi.fn(),
    } as unknown as HTMLElement;

    adapter.mount(container);

    const poses: number[] = [];
    const unsubscribe = adapter.getCamera().subscribe?.((pose) => {
      poses.push(pose.distance);
    });

    adapter.getCamera().setPose({ target: { lat: 10, lng: 20 }, distance: 4.5 }, { durationMs: 0 });
    expect(poses).toHaveLength(1);
    expect(poses[0]).toBeCloseTo(4.5, 4);

    hoisted.controlsInstances[0]!.emitChange();
    expect(poses).toHaveLength(2);

    unsubscribe?.();
    hoisted.controlsInstances[0]!.emitChange();
    expect(poses).toHaveLength(2);

    const afterDestroyPoses: number[] = [];
    adapter.getCamera().subscribe?.((pose) => {
      afterDestroyPoses.push(pose.distance);
    });
    adapter.destroy();
    expect(hoisted.controlsInstances[0]!.removeEventListener).toHaveBeenCalledWith(
      'change',
      expect.any(Function),
    );
    hoisted.controlsInstances[0]!.emitChange();
    expect(afterDestroyPoses).toHaveLength(0);
  });
});

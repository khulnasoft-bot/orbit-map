import {
  AmbientLight,
  BackSide,
  Color,
  DirectionalLight,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  computeFitPose,
  DEFAULT_CAMERA_POSE,
  type CameraController,
  type CameraPose,
} from '@orbit-map/controls';
import type {
  MapEventMap,
  MapEventName,
  RenderContext,
  RendererAdapter,
  RendererCapabilities,
} from '@orbit-map/core';
import { cartesianToGeo, geoToCartesian, type GeoPosition } from '@orbit-map/geo';
import { darkTheme, type GlobeTheme } from '@orbit-map/themes';

export type RenderQualityProfile = 'standard' | 'low';

export interface ThreeRendererOptions {
  readonly theme?: GlobeTheme;
  readonly atmosphere?: boolean;
  readonly autoRotate?: boolean;
  readonly pixelRatioCap?: number;
  readonly qualityProfile?: RenderQualityProfile;
  readonly initialPose?: CameraPose;
}

interface ActiveTransition {
  readonly startPos: Vector3;
  readonly endPos: Vector3;
  readonly startTime: number;
  readonly durationMs: number;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function resolveFeatureIdFromIntersection(object: Object3D, index?: number): string | null {
  const userData = object.userData as {
    orbitMapFeatureId?: unknown;
    orbitMapFeatureIds?: unknown;
  };
  if (typeof userData.orbitMapFeatureId === 'string') {
    return userData.orbitMapFeatureId;
  }
  if (Array.isArray(userData.orbitMapFeatureIds) && typeof index === 'number') {
    const candidate = userData.orbitMapFeatureIds[index];
    return typeof candidate === 'string' ? candidate : null;
  }
  return null;
}

export class ThreeRendererAdapter implements RendererAdapter<Object3D> {
  readonly context: RenderContext<Object3D>;
  private renderer: WebGLRenderer | null = null;
  private scene: Scene | null = null;
  private camera: PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private globeMaterial: MeshStandardMaterial | null = null;
  private gridMaterial: MeshBasicMaterial | null = null;
  private atmosphereMesh: Mesh | null = null;
  private atmosphereMaterial: MeshBasicMaterial | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private animationFrame = 0;
  private mounted = false;
  private contextLost = false;
  private container: HTMLElement | null = null;
  private theme: GlobeTheme;
  private emitEvent:
    | (<TName extends MapEventName<Object3D>>(
        name: TName,
        event: MapEventMap<Object3D>[TName],
      ) => void)
    | null = null;

  private readonly userObjects: Object3D[] = [];
  private readonly raycaster = new Raycaster();
  private readonly pointerNdc = new Vector2();
  private readonly transitionScratch = new Vector3();
  private activeTransition: ActiveTransition | null = null;
  private pointerDownPos: { x: number; y: number } | null = null;
  private lastHoveredFeatureId: string | null = null;
  private cleanupListeners: (() => void) | null = null;
  private readonly cameraListeners = new Set<(pose: CameraPose) => void>();

  private readonly cameraController: CameraController = {
    getPose: () => this.getCameraPose(),
    setPose: (pose, opts) => this.setCameraPose(pose, opts),
    fitPositions: (positions, opts) => {
      const pose = computeFitPose(positions, { padding: opts?.padding });
      this.setCameraPose(pose, { durationMs: opts?.durationMs });
    },
    reset: (opts) => {
      this.setCameraPose(this.options.initialPose ?? DEFAULT_CAMERA_POSE, opts);
    },
    subscribe: (listener) => {
      this.cameraListeners.add(listener);
      return () => {
        this.cameraListeners.delete(listener);
      };
    },
    dispose: () => {
      this.activeTransition = null;
      this.cameraListeners.clear();
    },
  };

  constructor(private readonly options: ThreeRendererOptions = {}) {
    this.theme = options.theme ?? darkTheme;
    this.context = {
      addObject: (object) => {
        this.requireScene().add(object);
        this.userObjects.push(object);
      },
      removeObject: (object) => {
        this.scene?.remove(object);
        const index = this.userObjects.indexOf(object);
        if (index >= 0) this.userObjects.splice(index, 1);
      },
    };
  }

  get capabilities(): RendererCapabilities {
    const webgl = typeof WebGLRenderingContext !== 'undefined';
    const webgl2 = typeof WebGL2RenderingContext !== 'undefined';
    return {
      webgl: webgl || webgl2,
      webgl2,
      reducedMotionPreferred: prefersReducedMotion(),
    };
  }

  bindEvents(
    emit: <TName extends MapEventName<Object3D>>(
      name: TName,
      event: MapEventMap<Object3D>[TName],
    ) => void,
  ): void {
    this.emitEvent = emit;
  }

  getCamera(): CameraController {
    return this.cameraController;
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.renderer?.domElement ?? null;
  }

  setTheme(theme: GlobeTheme): void {
    this.theme = theme;
    if (this.scene) this.scene.background = new Color(theme.background);
    if (this.globeMaterial) this.globeMaterial.color.set(theme.ocean);
    if (this.gridMaterial) this.gridMaterial.color.set(theme.grid);
    if (this.atmosphereMaterial) this.atmosphereMaterial.color.set(theme.atmosphere);
  }

  setAtmosphereVisible(visible: boolean): void {
    if (this.atmosphereMesh) this.atmosphereMesh.visible = visible;
  }

  setAutoRotate(enabled: boolean): void {
    if (this.controls) this.controls.autoRotate = enabled;
  }

  getQualityProfile(): RenderQualityProfile {
    return this.options.qualityProfile ?? 'standard';
  }

  mount(container: HTMLElement): void {
    if (this.mounted) throw new Error('ThreeRendererAdapter is already mounted.');
    if (
      typeof WebGLRenderingContext === 'undefined' &&
      typeof WebGL2RenderingContext === 'undefined'
    ) {
      throw new Error(
        'WebGL is unavailable in this environment. Use a browser with WebGL 2 enabled.',
      );
    }

    const isLowQuality = this.getQualityProfile() === 'low';
    this.container = container;
    this.scene = new Scene();
    this.scene.background = new Color(this.theme.background);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new PerspectiveCamera(42, width / height, 0.01, 100);
    const initialPose = this.options.initialPose ?? DEFAULT_CAMERA_POSE;
    const initialCartesian = geoToCartesian(initialPose.target, initialPose.distance);
    this.camera.position.set(initialCartesian.x, initialCartesian.y, initialCartesian.z);

    this.renderer = new WebGLRenderer({
      antialias: !isLowQuality,
      alpha: false,
      powerPreference: isLowQuality ? 'low-power' : 'high-performance',
      preserveDrawingBuffer: true,
    });
    const maxRatio = isLowQuality ? 1 : (this.options.pixelRatioCap ?? 2);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = SRGBColorSpace;
    const canvas = this.renderer.domElement;
    canvas.className = 'orbit-map-canvas';
    canvas.setAttribute('aria-label', 'Interactive 3D globe');
    container.appendChild(canvas);

    const globeGroup = new Group();
    this.globeMaterial = new MeshStandardMaterial({
      color: this.theme.ocean,
      roughness: 0.95,
      metalness: 0.02,
    });
    globeGroup.add(
      new Mesh(
        new SphereGeometry(1, isLowQuality ? 48 : 96, isLowQuality ? 32 : 64),
        this.globeMaterial,
      ),
    );

    this.gridMaterial = new MeshBasicMaterial({
      color: this.theme.grid,
      wireframe: true,
      transparent: true,
      opacity: 0.12,
    });
    globeGroup.add(new Mesh(new SphereGeometry(1.002, 24, 16), this.gridMaterial));

    this.atmosphereMaterial = new MeshBasicMaterial({
      color: this.theme.atmosphere,
      transparent: true,
      opacity: 0.1,
      side: BackSide,
      depthWrite: false,
    });
    this.atmosphereMesh = new Mesh(new SphereGeometry(1.035, 64, 48), this.atmosphereMaterial);
    this.atmosphereMesh.visible = this.options.atmosphere !== false;
    globeGroup.add(this.atmosphereMesh);

    this.scene.add(globeGroup);
    this.scene.add(new AmbientLight('#b8d8ee', 1.35));
    const keyLight = new DirectionalLight('#ffffff', 2.1);
    keyLight.position.set(3, 2, 4);
    this.scene.add(keyLight);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 8;
    const reducedMotion = prefersReducedMotion();
    this.controls.autoRotate = reducedMotion ? false : (this.options.autoRotate ?? false);
    this.controls.autoRotateSpeed = 0.35;

    this.raycaster.params.Points.threshold = 0.04;
    this.raycaster.params.Line.threshold = 0.03;

    const onPointerDown = (event: PointerEvent) => {
      this.pointerDownPos = { x: event.clientX, y: event.clientY };
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!this.pointerDownPos) return;
      const moved = Math.hypot(
        event.clientX - this.pointerDownPos.x,
        event.clientY - this.pointerDownPos.y,
      );
      this.pointerDownPos = null;
      if (moved > 5) return;
      const featureId = this.pickFeatureAtClientPoint(event.clientX, event.clientY);
      if (featureId) {
        this.emitEvent?.('feature:click', { featureId, originalEvent: event });
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      const featureId = this.pickFeatureAtClientPoint(event.clientX, event.clientY);
      if (featureId !== this.lastHoveredFeatureId) {
        this.lastHoveredFeatureId = featureId;
        canvas.style.cursor = featureId ? 'pointer' : '';
        this.emitEvent?.('feature:hover', { featureId, originalEvent: event });
      }
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      this.contextLost = true;
      window.cancelAnimationFrame(this.animationFrame);
      this.animationFrame = 0;
      this.emitEvent?.('error', {
        error: new Error('WebGL rendering context was lost. Waiting for browser restoration.'),
      });
    };

    const onContextRestored = () => {
      this.contextLost = false;
      if (this.mounted && this.animationFrame === 0) {
        this.scheduleRender();
      }
      this.emitEvent?.('ready', { status: 'ready' });
    };

    const onControlsChange = () => {
      this.notifyCameraListeners();
    };
    const controlsWithEvents = this.controls as OrbitControls & {
      addEventListener?: (type: string, fn: () => void) => void;
      removeEventListener?: (type: string, fn: () => void) => void;
    };
    controlsWithEvents.addEventListener?.('change', onControlsChange);

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    this.cleanupListeners = () => {
      controlsWithEvents.removeEventListener?.('change', onControlsChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
    };

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.mounted = true;
    this.scheduleRender();
  }

  resize(): void {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  destroy(): void {
    if (!this.mounted && !this.renderer) return;
    this.mounted = false;
    this.contextLost = false;
    this.activeTransition = null;
    window.cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
    this.cleanupListeners?.();
    this.cleanupListeners = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.controls?.dispose();
    this.controls = null;
    this.scene?.traverse((object) => {
      const renderable = object as typeof object & {
        geometry?: { dispose(): void };
        material?: Material | Material[];
      };
      renderable.geometry?.dispose();
      if (Array.isArray(renderable.material)) renderable.material.forEach((item) => item.dispose());
      else renderable.material?.dispose();
    });
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.globeMaterial = null;
    this.gridMaterial = null;
    this.atmosphereMesh = null;
    this.atmosphereMaterial = null;
    this.container = null;
    this.userObjects.length = 0;
    this.cameraListeners.clear();
    this.emitEvent = null;
  }

  private scheduleRender(): void {
    const render = (now: number) => {
      if (!this.mounted || this.contextLost || !this.renderer || !this.scene || !this.camera)
        return;
      if (this.activeTransition) {
        const elapsed = now - this.activeTransition.startTime;
        const t =
          this.activeTransition.durationMs <= 0
            ? 1
            : Math.min(1, elapsed / this.activeTransition.durationMs);
        const eased = 1 - (1 - t) ** 3;
        this.transitionScratch
          .copy(this.activeTransition.startPos)
          .lerp(this.activeTransition.endPos, eased);
        // Keep camera outside the globe surface during linear interpolation across the sphere.
        const startDist = this.activeTransition.startPos.length();
        const endDist = this.activeTransition.endPos.length();
        const targetDist = startDist + (endDist - startDist) * eased;
        if (this.transitionScratch.lengthSq() > 1e-8) {
          this.transitionScratch.setLength(targetDist);
        }
        this.camera.position.copy(this.transitionScratch);
        this.camera.lookAt(0, 0, 0);
        if (t >= 1) this.activeTransition = null;
      }
      this.controls?.update();
      this.renderer.render(this.scene, this.camera);
      this.animationFrame = window.requestAnimationFrame(render);
    };
    this.animationFrame = window.requestAnimationFrame(render);
  }

  private getCameraPose(): CameraPose {
    if (!this.camera) return this.options.initialPose ?? DEFAULT_CAMERA_POSE;
    const distance = Math.max(0.001, this.camera.position.length());
    const target = cartesianToGeo({
      x: this.camera.position.x,
      y: this.camera.position.y,
      z: this.camera.position.z,
    });
    return { target, distance, headingDegrees: 0, pitchDegrees: 0 };
  }

  private setCameraPose(pose: CameraPose, options: { readonly durationMs?: number } = {}): void {
    if (!this.camera) return;
    const distance = Math.min(8, Math.max(1.2, pose.distance));
    const cartesian = geoToCartesian(pose.target, distance);
    const endPos = new Vector3(cartesian.x, cartesian.y, cartesian.z);
    const durationMs = prefersReducedMotion() ? 0 : (options.durationMs ?? 550);
    if (durationMs <= 0) {
      this.activeTransition = null;
      this.camera.position.copy(endPos);
      this.camera.lookAt(0, 0, 0);
      this.controls?.update();
      this.notifyCameraListeners();
      return;
    }
    this.activeTransition = {
      startPos: this.camera.position.clone(),
      endPos,
      startTime: typeof performance !== 'undefined' ? performance.now() : 0,
      durationMs,
    };
    this.notifyCameraListeners();
  }

  private notifyCameraListeners(): void {
    if (this.cameraListeners.size === 0) return;
    const pose = this.getCameraPose();
    for (const listener of this.cameraListeners) {
      listener(pose);
    }
  }

  private pickFeatureAtClientPoint(clientX: number, clientY: number): string | null {
    if (!this.camera || !this.renderer || this.userObjects.length === 0) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.userObjects, true);
    for (const hit of hits) {
      if (!hit.object.visible) continue;
      // Ignore hits on the far hemisphere behind the globe sphere.
      if (hit.point.dot(this.camera.position) <= 0) continue;
      const featureId = resolveFeatureIdFromIntersection(hit.object, hit.index);
      if (featureId) return featureId;
    }
    return null;
  }

  private requireScene(): Scene {
    if (!this.scene) throw new Error('Renderer has not been mounted.');
    return this.scene;
  }
}

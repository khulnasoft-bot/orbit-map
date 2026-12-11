import {
  AmbientLight, BackSide, Color, DirectionalLight, Group, type Material, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, Scene, SphereGeometry, WebGLRenderer, SRGBColorSpace,
  type Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { RenderContext, RendererAdapter } from '@orbit-map/core';
import { darkTheme, type GlobeTheme } from '@orbit-map/themes';

export interface ThreeRendererOptions {
  readonly theme?: GlobeTheme;
  readonly atmosphere?: boolean;
  readonly autoRotate?: boolean;
  readonly pixelRatioCap?: number;
}

export class ThreeRendererAdapter implements RendererAdapter<Object3D> {
  readonly context: RenderContext<Object3D>;
  private renderer: WebGLRenderer | null = null;
  private scene: Scene | null = null;
  private camera: PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private animationFrame = 0;
  private mounted = false;
  private container: HTMLElement | null = null;
  private readonly theme: GlobeTheme;

  constructor(private readonly options: ThreeRendererOptions = {}) {
    this.theme = options.theme ?? darkTheme;
    this.context = {
      addObject: (object) => { this.requireScene().add(object); },
      removeObject: (object) => { this.scene?.remove(object); },
    };
  }

  mount(container: HTMLElement): void {
    if (this.mounted) throw new Error('ThreeRendererAdapter is already mounted.');
    if (typeof WebGLRenderingContext === 'undefined' && typeof WebGL2RenderingContext === 'undefined') {
      throw new Error('WebGL is unavailable in this environment. Use a browser with WebGL 2 enabled.');
    }
    this.container = container;
    this.scene = new Scene();
    this.scene.background = new Color(this.theme.background);
    this.camera = new PerspectiveCamera(42, Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight), 0.01, 100);
    this.camera.position.set(0, 0.35, 3.2);
    this.renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.options.pixelRatioCap ?? 2));
    this.renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.domElement.className = 'orbit-map-canvas';
    this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D globe');
    container.appendChild(this.renderer.domElement);

    const globeGroup = new Group();
    const globe = new Mesh(new SphereGeometry(1, 96, 64), new MeshStandardMaterial({
      color: this.theme.ocean, roughness: 0.95, metalness: 0.02,
    }));
    globeGroup.add(globe);
    this.addGrid(globeGroup);
    if (this.options.atmosphere !== false) {
      const atmosphere = new Mesh(new SphereGeometry(1.035, 64, 48), new MeshBasicMaterial({
        color: this.theme.atmosphere, transparent: true, opacity: 0.10, side: BackSide, depthWrite: false,
      }));
      globeGroup.add(atmosphere);
    }
    this.scene.add(globeGroup);
    this.scene.add(new AmbientLight('#b8d8ee', 1.35));
    const keyLight = new DirectionalLight('#ffffff', 2.1);
    keyLight.position.set(3, 2, 4);
    this.scene.add(keyLight);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 8;
    this.controls.autoRotate = this.options.autoRotate ?? false;
    this.controls.autoRotateSpeed = 0.35;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.mounted = true;
    const render = () => {
      if (!this.mounted || !this.renderer || !this.scene || !this.camera) return;
      this.controls?.update();
      this.renderer.render(this.scene, this.camera);
      this.animationFrame = window.requestAnimationFrame(render);
    };
    this.animationFrame = window.requestAnimationFrame(render);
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
    window.cancelAnimationFrame(this.animationFrame);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.controls?.dispose();
    this.controls = null;
    this.scene?.traverse((object) => {
      const renderable = object as typeof object & { geometry?: { dispose(): void }; material?: Material | Material[] };
      renderable.geometry?.dispose();
      if (Array.isArray(renderable.material)) renderable.material.forEach((item) => item.dispose());
      else renderable.material?.dispose();
    });
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.container = null;
  }

  private requireScene(): Scene {
    if (!this.scene) throw new Error('Renderer has not been mounted.');
    return this.scene;
  }

  private addGrid(group: Group): void {
    const material = new MeshBasicMaterial({ color: this.theme.grid, wireframe: true, transparent: true, opacity: 0.12 });
    const grid = new Mesh(new SphereGeometry(1.002, 24, 16), material);
    group.add(grid);
  }
}

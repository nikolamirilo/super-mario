// Application core: WebGL renderer, fixed-step game loop and scene manager.

import * as THREE from 'three';
import { keyboard } from '../input';

export const STEP_MS = 1000 / 60;

export interface SceneContext {
  renderer: THREE.WebGLRenderer;
  /** DOM overlay root; cleared automatically on scene switch. */
  ui: HTMLDivElement;
  switchScene(name: string, data?: unknown): void;
  viewWidth(): number;
  viewHeight(): number;
}

export interface GameSceneLike {
  /** Build the scene. */
  enter(ctx: SceneContext, data?: unknown): void;
  /** Tear down (3D resources + DOM + listeners). */
  exit(): void;
  /** Fixed-step update (60 Hz). time is total scene-managed ms. */
  update(time: number, delta: number): void;
  /** Returns what to draw this frame. */
  view(): { scene: THREE.Scene; camera: THREE.Camera } | null;
  /** Optional per-render hook (called once per rAF). */
  onResize?(w: number, h: number): void;
}

type SceneFactory = () => GameSceneLike;

export class App implements SceneContext {
  renderer: THREE.WebGLRenderer;
  ui: HTMLDivElement;

  private scenes = new Map<string, SceneFactory>();
  private current: GameSceneLike | null = null;
  private pendingSwitch: { name: string; data?: unknown } | null = null;
  private accumulator = 0;
  private lastFrame = 0;
  private time = 0;

  constructor(private container: HTMLElement, uiRoot: HTMLDivElement) {
    this.ui = uiRoot;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  register(name: string, factory: SceneFactory): void {
    this.scenes.set(name, factory);
  }

  switchScene(name: string, data?: unknown): void {
    this.pendingSwitch = { name, data };
  }

  viewWidth(): number {
    return this.container.clientWidth;
  }

  viewHeight(): number {
    return this.container.clientHeight;
  }

  start(name: string, data?: unknown): void {
    this.applySwitch(name, data);
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  private applySwitch(name: string, data?: unknown): void {
    const factory = this.scenes.get(name);
    if (!factory) throw new Error(`unknown scene: ${name}`);
    this.current?.exit();
    this.ui.innerHTML = '';
    this.ui.className = '';
    const scene = factory();
    this.current = scene;
    scene.enter(this, data);
    this.resize();
  }

  private resize(): void {
    const w = this.viewWidth();
    const h = this.viewHeight();
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h);
    const view = this.current?.view();
    if (view && view.camera instanceof THREE.PerspectiveCamera) {
      view.camera.aspect = w / h;
      view.camera.updateProjectionMatrix();
    }
    this.current?.onResize?.(w, h);
  }

  private frame(nowMs: number): void {
    requestAnimationFrame((t) => this.frame(t));

    let frameDelta = nowMs - this.lastFrame;
    this.lastFrame = nowMs;
    // avoid spiral-of-death after tab switches
    if (frameDelta > 250) frameDelta = 250;
    this.accumulator += frameDelta;

    while (this.accumulator >= STEP_MS) {
      this.accumulator -= STEP_MS;
      this.time += STEP_MS;
      keyboard.beginFrame();
      this.current?.update(this.time, STEP_MS);
      if (this.pendingSwitch) {
        const { name, data } = this.pendingSwitch;
        this.pendingSwitch = null;
        this.applySwitch(name, data);
        this.accumulator = 0;
        break;
      }
    }

    const view = this.current?.view();
    if (view) this.renderer.render(view.scene, view.camera);
  }
}

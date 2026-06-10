// DOM overlay HUD: score bar, intro banner, score popups, fade layer,
// touch controls and the pause menu.

import * as THREE from 'three';
import { audio } from '../audio';
import { saves } from '../save';
import { keyboard, resetTouch, touchState } from '../input';
import { session } from '../session';

const isTouchDevice = (): boolean =>
  'ontouchstart' in window || navigator.maxTouchPoints > 0;

export interface PauseActions {
  resume(): void;
  restart(): void;
  levelSelect(): void;
}

const COIN_SVG =
  '<svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8" cy="8" r="7" fill="#f8d020" stroke="#9a6c08" stroke-width="1.6"/><circle cx="8" cy="8" r="3.4" fill="none" stroke="#c89010" stroke-width="1.6"/></svg>';
const LIFE_SVG =
  '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M2 9a6 6 0 0 1 12 0z" fill="#e03c28" stroke="#7a2818" stroke-width="1"/><circle cx="5.4" cy="6.6" r="1.1" fill="#fff"/><circle cx="10.6" cy="6.6" r="1.1" fill="#fff"/><rect x="6" y="9" width="4" height="4.6" rx="1.6" fill="#f8d8a8"/></svg>';

export class Hud {
  private root: HTMLDivElement;
  private bar: HTMLDivElement;
  private scoreEl: HTMLSpanElement;
  private coinEl: HTMLSpanElement;
  private livesEl: HTMLSpanElement;
  private timeEl: HTMLSpanElement;
  private fadeEl: HTMLDivElement;
  private popupLayer: HTMLDivElement;
  private pauseEl: HTMLDivElement | null = null;
  private pauseIdx = 0;
  private pauseItems: HTMLButtonElement[] = [];
  private pauseActions: PauseActions | null = null;
  paused = false;

  private popups: { el: HTMLDivElement; x: number; y: number; born: number }[] = [];
  private v = new THREE.Vector3();

  constructor(parent: HTMLDivElement, levelName: string) {
    this.root = document.createElement('div');
    this.root.className = 'hud';
    parent.appendChild(this.root);

    this.bar = document.createElement('div');
    this.bar.className = 'hud-bar';
    this.bar.innerHTML =
      `<span class="hud-score">SCORE <b>000000</b></span>` +
      `<span class="hud-coins">${COIN_SVG}<b>x00</b></span>` +
      `<span class="hud-level">${levelName}</span>` +
      `<span class="hud-lives">${LIFE_SVG}<b>x0</b></span>` +
      `<span class="hud-time">TIME <b>000</b></span>`;
    this.root.appendChild(this.bar);
    this.scoreEl = this.bar.querySelector('.hud-score b')!;
    this.coinEl = this.bar.querySelector('.hud-coins b')!;
    this.livesEl = this.bar.querySelector('.hud-lives b')!;
    this.timeEl = this.bar.querySelector('.hud-time b')!;

    this.popupLayer = document.createElement('div');
    this.popupLayer.className = 'hud-popups';
    this.root.appendChild(this.popupLayer);

    this.fadeEl = document.createElement('div');
    this.fadeEl.className = 'fade-layer';
    this.root.appendChild(this.fadeEl);

    if (isTouchDevice()) this.buildTouchControls();
  }

  destroy(): void {
    resetTouch();
    this.root.remove();
  }

  // --- HUD values -----------------------------------------------------------

  update(): void {
    this.scoreEl.textContent = String(session.score).padStart(6, '0');
    this.coinEl.textContent = `x${String(session.coins).padStart(2, '0')}`;
    this.livesEl.textContent = `x${session.lives}`;
    this.timeEl.textContent = String(Math.max(0, session.time)).padStart(3, '0');
    this.timeEl.classList.toggle('hurry', session.time <= 60);
  }

  // --- Fade -----------------------------------------------------------------

  fade(to: 'in' | 'out', ms = 300): void {
    this.fadeEl.style.transitionDuration = `${ms}ms`;
    this.fadeEl.style.opacity = to === 'out' ? '1' : '0';
  }

  // --- Intro banner ----------------------------------------------------------

  showBanner(levelName: string, lives: number): void {
    const b = document.createElement('div');
    b.className = 'level-banner';
    b.innerHTML = `<h2>${levelName}</h2><p>LIVES x${lives}</p>`;
    this.root.appendChild(b);
    setTimeout(() => b.classList.add('hide'), 1500);
    setTimeout(() => b.remove(), 2100);
  }

  announce(text: string, color = '#f8d020'): void {
    const b = document.createElement('div');
    b.className = 'level-banner announce';
    b.innerHTML = `<h2 style="color:${color}">${text}</h2>`;
    this.root.appendChild(b);
    setTimeout(() => b.classList.add('hide'), 1700);
    setTimeout(() => b.remove(), 2300);
  }

  // --- Floating score popups --------------------------------------------------

  /** Spawn a popup at gameplay px coords; projected each frame. */
  popup(xPx: number, yPx: number, text: string, color = '#ffffff'): void {
    const el = document.createElement('div');
    el.className = 'score-popup';
    el.textContent = text;
    el.style.color = color;
    this.popupLayer.appendChild(el);
    this.popups.push({ el, x: xPx, y: yPx, born: performance.now() });
  }

  /** Project active popups into screen space. */
  projectPopups(camera: THREE.Camera, w: number, h: number): void {
    const now = performance.now();
    this.popups = this.popups.filter((p) => {
      const age = now - p.born;
      if (age > 750) {
        p.el.remove();
        return false;
      }
      const t = age / 750;
      this.v.set(p.x / 16, -(p.y - 22 * t) / 16, 0.6);
      this.v.project(camera);
      p.el.style.left = `${(this.v.x * 0.5 + 0.5) * w}px`;
      p.el.style.top = `${(-this.v.y * 0.5 + 0.5) * h}px`;
      p.el.style.opacity = String(1 - t * t);
      return true;
    });
  }

  // --- Touch controls ----------------------------------------------------------

  private buildTouchControls(): void {
    const pad = document.createElement('div');
    pad.className = 'touch-layer';
    pad.innerHTML =
      `<div class="tc tc-left">&#9664;</div>` +
      `<div class="tc tc-right">&#9654;</div>` +
      `<div class="tc tc-down">&#9660;</div>` +
      `<div class="tc tc-b">B</div>` +
      `<div class="tc tc-a">A</div>` +
      `<div class="tc tc-pause">II</div>`;
    this.root.appendChild(pad);

    const bind = (sel: string, down: () => void, up: () => void): void => {
      const el = pad.querySelector(sel) as HTMLDivElement;
      const release = (e: PointerEvent): void => {
        e.preventDefault();
        el.classList.remove('on');
        up();
      };
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.classList.add('on');
        down();
      });
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', release);
    };

    bind('.tc-left', () => (touchState.left = true), () => (touchState.left = false));
    bind('.tc-right', () => (touchState.right = true), () => (touchState.right = false));
    bind('.tc-down', () => (touchState.down = true), () => (touchState.down = false));
    bind('.tc-a', () => (touchState.jump = true), () => (touchState.jump = false));
    bind('.tc-b', () => {
      touchState.run = true;
      touchState.fireEdge = true;
    }, () => (touchState.run = false));

    const pauseBtn = pad.querySelector('.tc-pause') as HTMLDivElement;
    pauseBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!this.paused && this.pauseActions) this.openPause(this.pauseActions);
    });
  }

  // --- Pause menu -----------------------------------------------------------------

  providePauseActions(actions: PauseActions): void {
    this.pauseActions = actions;
  }

  openPause(actions: PauseActions): void {
    if (this.paused) return;
    this.paused = true;
    resetTouch();
    audio.sfx('pause');

    this.pauseEl = document.createElement('div');
    this.pauseEl.className = 'menu-overlay';
    this.pauseEl.innerHTML = `<div class="menu-panel"><h1>PAUSED</h1></div>`;
    const panel = this.pauseEl.querySelector('.menu-panel')!;

    const labels = ['RESUME', 'RESTART LEVEL', 'LEVEL SELECT', this.soundLabel()];
    this.pauseItems = labels.map((label, i) => {
      const btn = document.createElement('button');
      btn.className = 'menu-item';
      btn.textContent = label;
      btn.addEventListener('mouseenter', () => this.setPauseIdx(i));
      btn.addEventListener('click', () => this.activatePauseItem(i));
      panel.appendChild(btn);
      return btn;
    });
    this.setPauseIdx(0);
    this.root.appendChild(this.pauseEl);
  }

  private soundLabel(): string {
    return `SOUND: ${audio.muted ? 'OFF' : 'ON'}`;
  }

  private setPauseIdx(i: number): void {
    this.pauseIdx = i;
    this.pauseItems.forEach((b, j) => b.classList.toggle('sel', j === i));
  }

  private activatePauseItem(i: number): void {
    if (!this.pauseActions) return;
    audio.sfx('select');
    switch (i) {
      case 0:
        this.closePause();
        this.pauseActions.resume();
        break;
      case 1:
        this.closePause();
        this.pauseActions.restart();
        break;
      case 2:
        this.closePause();
        this.pauseActions.levelSelect();
        break;
      case 3:
        audio.setMuted(!audio.muted);
        saves.setMuted(audio.muted);
        this.pauseItems[3].textContent = this.soundLabel();
        this.setPauseIdx(3);
        break;
    }
  }

  closePause(): void {
    this.paused = false;
    this.pauseEl?.remove();
    this.pauseEl = null;
    this.pauseItems = [];
  }

  /** Keyboard navigation while paused. Call once per frame. */
  updatePauseInput(): void {
    if (!this.paused || !this.pauseActions) return;
    if (keyboard.anyJustDown('ArrowUp', 'KeyW')) {
      this.setPauseIdx((this.pauseIdx + this.pauseItems.length - 1) % this.pauseItems.length);
      audio.sfx('select');
    } else if (keyboard.anyJustDown('ArrowDown', 'KeyS')) {
      this.setPauseIdx((this.pauseIdx + 1) % this.pauseItems.length);
      audio.sfx('select');
    } else if (keyboard.anyJustDown('Enter', 'Space', 'KeyZ')) {
      this.activatePauseItem(this.pauseIdx);
    } else if (keyboard.anyJustDown('KeyP', 'Escape')) {
      this.closePause();
      this.pauseActions.resume();
    }
  }
}

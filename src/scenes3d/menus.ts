// Title, level select and result scenes: 3D diorama backdrop + DOM overlays.

import * as THREE from 'three';
import { LEVELS, THEMES } from '../levels';
import { LEVEL_COUNT } from '../config';
import { audio } from '../audio';
import { saves } from '../save';
import { keyboard } from '../input';
import { CHARACTERS, characterById } from '../characters';
import { GameSceneLike, SceneContext } from '../engine/core';
import { buildEnvironment, EnvironmentHandles } from '../gfx3d/environment';
import { makeBlockMesh, makeHero, partsOf } from '../gfx3d/models';

/** Shared 3D backdrop: a sunny grass diorama with the hero running. */
class Diorama {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 220);
  private env: EnvironmentHandles;
  private hero: THREE.Group;
  private blocks: THREE.Group[] = [];
  private t = 0;

  constructor(withHero: boolean) {
    this.env = buildEnvironment(this.scene, THEMES.grass, 'grass', 480 * 4, 1);

    // ground strip
    const groundGeo = new THREE.BoxGeometry(140, 2, 6);
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x52c437 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(40, -16, -1);
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.hero = makeHero('big', characterById(saves.get().character));
    this.hero.position.set(40, -15, 1.2);
    this.hero.rotation.y = 0.5;
    this.hero.visible = withHero;
    this.hero.castShadow = true;
    this.scene.add(this.hero);

    for (let i = 0; i < 3; i++) {
      const b = makeBlockMesh(i === 1 ? 'question' : 'brick');
      b.position.set(43.6 + i * 1.05, -12.7, 0.4);
      this.scene.add(b);
      this.blocks.push(b);
    }

    this.camera.position.set(40, -12.4, 13);
    this.camera.lookAt(40, -13.6, 0);
  }

  update(delta: number): void {
    this.t += delta;
    const time = this.t;
    this.env.update(40, time);
    // run-in-place puppet
    if (this.hero.visible) {
      const parts = partsOf(this.hero);
      const s = Math.sin(time * 0.014);
      (parts.legL as THREE.Group).rotation.x = s * 0.95;
      (parts.legR as THREE.Group).rotation.x = -s * 0.95;
      (parts.armL as THREE.Group).rotation.x = -s * 0.8;
      (parts.armR as THREE.Group).rotation.x = s * 0.8;
      this.hero.position.y = -15 + Math.abs(Math.cos(time * 0.014)) * 0.06;
      const hatSpin = parts.hatSpin as THREE.Object3D | undefined;
      if (hatSpin) hatSpin.rotation.y += delta * 0.018;
    }
    for (let i = 0; i < this.blocks.length; i++) {
      this.blocks[i].position.y = -12.7 + Math.sin(time * 0.002 + i) * 0.08;
    }
    this.camera.position.x = 40 + Math.sin(time * 0.0003) * 0.8;
  }

  dispose(): void {
    this.env.dispose();
    this.scene.clear();
  }
}

// -----------------------------------------------------------------------------

export class TitleScene implements GameSceneLike {
  private ctx!: SceneContext;
  private dio = new Diorama(true);
  private started = false;
  private clickHandler = (): void => this.startGame();

  enter(ctx: SceneContext): void {
    this.ctx = ctx;
    ctx.ui.innerHTML = `
      <div class="title-screen">
        <div class="title-logo">
          <h1 class="t1">SUPER</h1>
          <h1 class="t2">PIXEL BROS <span class="t3d">3D</span></h1>
        </div>
        <p class="title-prompt">PRESS ENTER OR TAP TO START</p>
        <p class="title-help">ARROWS / WASD MOVE &nbsp; SPACE JUMP &nbsp; SHIFT RUN + FIRE &nbsp; P PAUSE &nbsp; M MUTE</p>
        <p class="title-version">v2.0 3D</p>
      </div>`;
    ctx.ui.addEventListener('pointerdown', this.clickHandler);
  }

  exit(): void {
    this.ctx.ui.removeEventListener('pointerdown', this.clickHandler);
    this.dio.dispose();
  }

  update(_time: number, delta: number): void {
    this.dio.update(delta);
    if (keyboard.anyJustDown('Enter', 'Space', 'KeyZ')) this.startGame();
  }

  private startGame(): void {
    if (this.started) return;
    this.started = true;
    audio.unlock();
    audio.sfx('select');
    this.ctx.switchScene('chars');
  }

  view(): { scene: THREE.Scene; camera: THREE.Camera } {
    return { scene: this.dio.scene, camera: this.dio.camera };
  }
}

// -----------------------------------------------------------------------------

/** Pick your hero: rotating 3D figure on a pedestal + DOM info card. */
export class CharacterSelectScene implements GameSceneLike {
  private ctx!: SceneContext;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 220);
  private env: EnvironmentHandles;
  private figure: THREE.Group | null = null;
  private idx = 0;
  private t = 0;
  private starting = false;
  private nameEl!: HTMLElement;
  private roleEl!: HTMLElement;
  private dotsEl!: HTMLElement;

  constructor() {
    this.env = buildEnvironment(this.scene, THEMES.grass, 'grass', 480 * 4, 2);
    const groundGeo = new THREE.BoxGeometry(140, 2, 6);
    const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ color: 0x52c437 }));
    ground.position.set(40, -16, -1);
    ground.receiveShadow = true;
    this.scene.add(ground);
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.15, 0.22, 24),
      new THREE.MeshLambertMaterial({ color: 0xd8d8e0 })
    );
    pedestal.position.set(40, -15.11, 1.2);
    pedestal.receiveShadow = true;
    pedestal.castShadow = true;
    this.scene.add(pedestal);
    this.camera.position.set(40, -13.7, 4.9);
    this.camera.lookAt(40, -14.25, 0.6);
  }

  enter(ctx: SceneContext): void {
    this.ctx = ctx;
    const savedId = saves.get().character;
    this.idx = Math.max(0, CHARACTERS.findIndex((c) => c.id === savedId));

    const wrap = document.createElement('div');
    wrap.className = 'chars-screen';
    wrap.innerHTML = `
      <h1>CHOOSE YOUR HERO</h1>
      <div class="chars-card">
        <button class="chars-arrow chars-prev">&#9664;</button>
        <div class="chars-info">
          <h2 class="chars-name"></h2>
          <p class="chars-role"></p>
          <div class="chars-dots"></div>
        </div>
        <button class="chars-arrow chars-next">&#9654;</button>
      </div>
      <button class="chars-play">PLAY</button>
      <p class="chars-help">ARROWS CHOOSE &nbsp; ENTER PLAY &nbsp; ESC TITLE</p>`;
    ctx.ui.appendChild(wrap);
    this.nameEl = wrap.querySelector('.chars-name')!;
    this.roleEl = wrap.querySelector('.chars-role')!;
    this.dotsEl = wrap.querySelector('.chars-dots')!;
    (wrap.querySelector('.chars-prev') as HTMLButtonElement).addEventListener('click', () => this.cycle(-1));
    (wrap.querySelector('.chars-next') as HTMLButtonElement).addEventListener('click', () => this.cycle(1));
    (wrap.querySelector('.chars-play') as HTMLButtonElement).addEventListener('click', () => this.confirm());

    this.apply();
  }

  exit(): void {
    this.env.dispose();
    this.scene.clear();
  }

  private cycle(dir: number): void {
    this.idx = (this.idx + dir + CHARACTERS.length) % CHARACTERS.length;
    audio.sfx('select');
    this.apply();
  }

  private apply(): void {
    const def = CHARACTERS[this.idx];
    if (this.figure) this.scene.remove(this.figure);
    this.figure = makeHero('big', def);
    this.figure.position.set(40, -15, 1.2);
    this.figure.rotation.y = 0;
    this.scene.add(this.figure);
    this.nameEl.textContent = def.name.toUpperCase();
    this.roleEl.textContent = def.role.toUpperCase();
    this.dotsEl.innerHTML = CHARACTERS
      .map((_, i) => `<i class="${i === this.idx ? 'on' : ''}"></i>`)
      .join('');
  }

  private confirm(): void {
    if (this.starting) return;
    this.starting = true;
    saves.setCharacter(CHARACTERS[this.idx].id);
    audio.sfx('powerup');
    this.ctx.switchScene('select');
  }

  update(_time: number, delta: number): void {
    this.t += delta;
    this.env.update(40, this.t);
    if (this.figure) {
      // slow turntable spin with a gentle idle sway
      this.figure.rotation.y += delta * 0.0011;
      const parts = partsOf(this.figure);
      const s = Math.sin(this.t * 0.0035);
      (parts.armL as THREE.Group).rotation.x = s * 0.1;
      (parts.armR as THREE.Group).rotation.x = -s * 0.1;
      (parts.body as THREE.Group).scale.y = 1 + s * 0.012;
      const hatSpin = parts.hatSpin as THREE.Object3D | undefined;
      if (hatSpin) hatSpin.rotation.y += delta * 0.01;
    }
    if (this.starting) return;
    if (keyboard.anyJustDown('ArrowLeft', 'KeyA')) this.cycle(-1);
    else if (keyboard.anyJustDown('ArrowRight', 'KeyD')) this.cycle(1);
    else if (keyboard.anyJustDown('Enter', 'Space', 'KeyZ')) this.confirm();
    else if (keyboard.anyJustDown('Escape')) {
      audio.stopMusic();
      this.ctx.switchScene('title');
    }
  }

  view(): { scene: THREE.Scene; camera: THREE.Camera } {
    return { scene: this.scene, camera: this.camera };
  }
}

// -----------------------------------------------------------------------------

export class LevelSelectScene implements GameSceneLike {
  private ctx!: SceneContext;
  private dio = new Diorama(false);
  private idx = 0;
  private starting = false;
  private cells: HTMLButtonElement[] = [];

  enter(ctx: SceneContext): void {
    this.ctx = ctx;
    const save = saves.get();
    const totalBest = save.best.reduce((acc, b) => acc + (b?.score ?? 0), 0);

    const wrap = document.createElement('div');
    wrap.className = 'select-screen';
    wrap.innerHTML = `
      <h1>SELECT LEVEL</h1>
      <p class="select-total">BEST TOTAL ${String(totalBest).padStart(6, '0')}${save.beaten ? ' &nbsp;[GAME CLEARED]' : ''}</p>
      <div class="select-grid"></div>
      <p class="select-help">ARROWS MOVE &nbsp; ENTER PLAY &nbsp; C CHARACTER &nbsp; ESC TITLE</p>`;
    ctx.ui.appendChild(wrap);

    const grid = wrap.querySelector('.select-grid')!;
    for (let i = 0; i < LEVEL_COUNT; i++) {
      const locked = i >= save.unlocked;
      const best = save.best[i];
      const btn = document.createElement('button');
      btn.className = `select-cell${locked ? ' locked' : ''}`;
      btn.innerHTML = locked
        ? `<b>?</b><i>LOCKED</i><u></u>`
        : `<b>${i + 1}</b><i>${best ? best.score : '- - -'}</i><u>${LEVELS[i].name}</u>`;
      btn.addEventListener('mouseenter', () => this.select(i));
      btn.addEventListener('click', () => {
        this.select(i);
        this.launch();
      });
      grid.appendChild(btn);
      this.cells.push(btn);
    }

    this.idx = Math.min(save.unlocked - 1, LEVEL_COUNT - 1);
    this.select(this.idx);
    audio.playMusic('title');
  }

  exit(): void {
    this.dio.dispose();
  }

  private select(i: number): void {
    this.idx = Math.max(0, Math.min(LEVEL_COUNT - 1, i));
    this.cells.forEach((c, j) => c.classList.toggle('sel', j === this.idx));
  }

  private launch(): void {
    const locked = this.idx >= saves.get().unlocked;
    if (locked) {
      audio.sfx('bump');
      return;
    }
    if (this.starting) return;
    this.starting = true;
    audio.sfx('select');
    audio.stopMusic();
    this.ctx.switchScene('game', { level: this.idx, fresh: true });
  }

  update(_time: number, delta: number): void {
    this.dio.update(delta);
    if (this.starting) return;
    if (keyboard.anyJustDown('ArrowLeft', 'KeyA')) {
      this.select(this.idx - 1);
      audio.sfx('select');
    } else if (keyboard.anyJustDown('ArrowRight', 'KeyD')) {
      this.select(this.idx + 1);
      audio.sfx('select');
    } else if (keyboard.anyJustDown('ArrowUp', 'KeyW')) {
      this.select(this.idx - 5);
      audio.sfx('select');
    } else if (keyboard.anyJustDown('ArrowDown', 'KeyS')) {
      this.select(this.idx + 5);
      audio.sfx('select');
    } else if (keyboard.anyJustDown('Enter', 'Space', 'KeyZ')) {
      this.launch();
    } else if (keyboard.anyJustDown('KeyC')) {
      audio.sfx('select');
      this.ctx.switchScene('chars');
    } else if (keyboard.anyJustDown('Escape')) {
      audio.stopMusic();
      this.ctx.switchScene('title');
    }
  }

  view(): { scene: THREE.Scene; camera: THREE.Camera } {
    return { scene: this.dio.scene, camera: this.dio.camera };
  }
}

// -----------------------------------------------------------------------------

interface ResultData {
  mode: 'complete' | 'gameover' | 'victory';
  levelIndex: number;
  score: number;
  earned: number;
  coins: number;
  timeUsed: number;
}

export class ResultScene implements GameSceneLike {
  private dio = new Diorama(false);
  private payload!: ResultData;
  private idx = 0;
  private items: HTMLButtonElement[] = [];
  private actions: (() => void)[] = [];

  enter(ctx: SceneContext, data?: unknown): void {
    this.payload = (data ?? {
      mode: 'gameover', levelIndex: 0, score: 0, earned: 0, coins: 0, timeUsed: 0
    }) as ResultData;
    const { mode, levelIndex, score, earned, coins, timeUsed } = this.payload;
    audio.stopMusic();
    audio.tempoScale = 1;

    const titles: Record<ResultData['mode'], [string, string]> = {
      complete: ['LEVEL CLEAR!', '#58f868'],
      gameover: ['GAME OVER', '#f85838'],
      victory: ['KINGDOM SAVED!', '#f8d020']
    };
    const [title, color] = titles[mode];

    const best = saves.get().best[levelIndex];
    const isNewBest = mode !== 'gameover' && best !== null && best.score === earned && earned > 0;

    const lines = mode === 'gameover'
      ? [`TOTAL SCORE&nbsp; ${score}`, '', 'THE KINGDOM STILL NEEDS YOU...']
      : [
          `LEVEL SCORE&nbsp; ${earned}${isNewBest ? ' <span class="best">* NEW BEST *</span>' : ''}`,
          `TOTAL SCORE&nbsp; ${score}`,
          `COINS&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ${coins}`,
          `TIME&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ${timeUsed}s`
        ];

    const wrap = document.createElement('div');
    wrap.className = 'menu-overlay result-screen';
    wrap.innerHTML = `
      <div class="menu-panel">
        <h1 style="color:${color}">${title}</h1>
        ${mode === 'victory' ? '<p class="victory-sub">YOU CONQUERED ALL 10 LEVELS</p>' : ''}
        <div class="result-lines">${lines.map((l) => `<p>${l}</p>`).join('')}</div>
      </div>`;
    ctx.ui.appendChild(wrap);
    const panel = wrap.querySelector('.menu-panel')!;

    const opts: [string, () => void][] = [];
    if (mode === 'complete') {
      if (levelIndex + 1 < LEVEL_COUNT) {
        opts.push(['NEXT LEVEL', () => ctx.switchScene('game', { level: levelIndex + 1 })]);
      }
      opts.push(['REPLAY LEVEL', () => ctx.switchScene('game', { level: levelIndex, fresh: true })]);
      opts.push(['LEVEL SELECT', () => ctx.switchScene('select')]);
    } else if (mode === 'gameover') {
      opts.push(['TRY AGAIN', () => ctx.switchScene('game', { level: levelIndex, fresh: true })]);
      opts.push(['LEVEL SELECT', () => ctx.switchScene('select')]);
    } else {
      opts.push(['LEVEL SELECT', () => ctx.switchScene('select')]);
      opts.push(['REPLAY FINALE', () => ctx.switchScene('game', { level: levelIndex, fresh: true })]);
    }

    for (const [label, action] of opts) {
      const btn = document.createElement('button');
      btn.className = 'menu-item';
      btn.textContent = label;
      const i = this.items.length;
      btn.addEventListener('mouseenter', () => this.select(i));
      btn.addEventListener('click', () => this.activate(i));
      panel.appendChild(btn);
      this.items.push(btn);
      this.actions.push(action);
    }
    this.select(0);

    if (mode === 'victory') {
      audio.unlock();
      audio.sfx('victory');
    }
  }

  exit(): void {
    this.dio.dispose();
  }

  private select(i: number): void {
    this.idx = i;
    this.items.forEach((b, j) => b.classList.toggle('sel', j === i));
  }

  private activate(i: number): void {
    audio.sfx('select');
    this.actions[i]();
  }

  update(_time: number, delta: number): void {
    this.dio.update(delta);
    if (keyboard.anyJustDown('ArrowUp', 'KeyW')) {
      this.select((this.idx + this.items.length - 1) % this.items.length);
      audio.sfx('select');
    } else if (keyboard.anyJustDown('ArrowDown', 'KeyS')) {
      this.select((this.idx + 1) % this.items.length);
      audio.sfx('select');
    } else if (keyboard.anyJustDown('Enter', 'Space', 'KeyZ')) {
      this.activate(this.idx);
    }
  }

  view(): { scene: THREE.Scene; camera: THREE.Camera } {
    return { scene: this.dio.scene, camera: this.dio.camera };
  }
}

// The 3D game scene: level construction, camera, collisions and game flow.
// A direct port of the original 2D GameScene logic onto the Three.js engine.

import * as THREE from 'three';
import { LEVELS, THEMES, LevelDef, ThemeDef } from '../levels';
import { TILE, ROWS, RULES, LEVEL_COUNT } from '../config';
import { audio } from '../audio';
import { saves } from '../save';
import { InputManager } from '../input';
import { TileLookup } from '../types';
import { session, resetSession } from '../session';
import { GameSceneLike, SceneContext } from '../engine/core';
import { PhysicsWorld, SolidBox } from '../engine/physics';
import { Timeline, Eases } from '../engine/timers';
import { Effects } from '../gfx3d/particles';
import { buildEnvironment, buildWaterVolume, EnvironmentHandles } from '../gfx3d/environment';
import { LevelGeometry, buildLookupGrid, buildSolidGrid } from '../gfx3d/world';
import { makeBlockMesh, makeCannon, makeCoin, makeFlagpole, makeGateTile, partsOf } from '../gfx3d/models';
import { placePx } from '../gfx3d/common';
import { EventBus, GameCtx } from '../objects/base';
import { Player } from '../objects/Player';
import { Boss, Bullet, Buzz, Enemy, Grub, Plant, Shelly, Spiky } from '../objects/enemies';
import { BossBall, Firebar, Fireball } from '../objects/projectiles';
import { Checkpoint, PowerItem, Spring } from '../objects/items';
import { FallingPlatform, MovingPlatform } from '../objects/platforms';
import { Hud } from './hud';

interface GameData {
  level: number;
  fresh?: boolean;
  spawn?: { x: number; y: number };
}

interface WarpPoint {
  cx: number;
  topY: number;
}

interface CannonSpec {
  x: number;
  y: number;
  nextAt: number;
}

type BlockType = 'brick' | 'multicoin' | 'question' | 'hidden' | 'used';

class Block {
  type: BlockType;
  content?: string;
  remaining = 8;
  baseY: number;

  constructor(
    public box: SolidBox,
    public mesh: THREE.Group,
    type: BlockType,
    content?: string
  ) {
    this.type = type;
    this.content = content;
    this.baseY = mesh.position.y;
  }
}

interface CoinSpot {
  x: number;
  y: number;
  mesh: THREE.Group;
  taken: boolean;
}

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export class GameScene implements GameSceneLike, TileLookup {
  private ctxApp!: SceneContext;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 220);
  private root = new THREE.Group();

  private levelIndex = 0;
  private def!: LevelDef;
  private theme!: ThemeDef;
  private inp = new InputManager();
  private physics = new PhysicsWorld();
  private timeline = new Timeline();
  private events = new EventBus();
  private fx!: Effects;
  private env!: EnvironmentHandles;
  private water: { update(t: number): void; dispose(): void } | null = null;
  private geo!: LevelGeometry;
  private hud!: Hud;
  private gctx!: GameCtx;

  private lookupGrid: boolean[][] = [];
  private player!: Player;
  private enemies: Enemy[] = [];
  private items: PowerItem[] = [];
  private fireballs: Fireball[] = [];
  private bossBalls: BossBall[] = [];
  private blocks: Block[] = [];
  private coins: CoinSpot[] = [];
  private springs: Spring[] = [];
  private checkpoints: Checkpoint[] = [];
  private movers: MovingPlatform[] = [];
  private fallers: FallingPlatform[] = [];
  private firebars: Firebar[] = [];
  private cannons: CannonSpec[] = [];
  private warps: WarpPoint[] = [];
  private hazards: Rect[] = [];
  private lavaZones: Rect[] = [];
  private gateBoxes: SolidBox[] = [];
  private gateMeshes: THREE.Group[] = [];

  private worldW = 0;
  private spawn = { x: 32, y: 200 };
  private checkpointSpawn: { x: number; y: number } | null = null;
  private boss: Boss | null = null;
  private bossActivated = false;
  private bossDefeated = false;

  private flagX = 0;
  private flagBaseY = 0;
  private flagModel: THREE.Group | null = null;
  private finishing = false;
  private warping = false;
  private dying = false;
  private stompCombo = 0;
  private levelStartScore = 0;
  private levelStartCoins = 0;
  private timeLeft = 300;
  private timerAcc = 0;
  private hurryOn = false;

  // camera state (gameplay px)
  private camX = 0;
  private lookahead = 0;
  private camMinX = 0;
  private camMaxX = 0;
  private shakeT = 0;
  private shakeAmp = 0;

  enter(ctx: SceneContext, data?: unknown): void {
    this.ctxApp = ctx;
    const d = (data ?? { level: 0 }) as GameData;
    this.levelIndex = Math.max(0, Math.min(LEVEL_COUNT - 1, d.level ?? 0));
    this.def = LEVELS[this.levelIndex];
    this.theme = THEMES[this.def.theme];
    if (d.fresh) resetSession();
    this.checkpointSpawn = d.spawn ?? null;

    const map = this.def.map;
    this.worldW = map[0].length * TILE;
    this.timeLeft = this.def.time;
    this.timerAcc = 0;
    this.levelStartScore = session.score;
    this.levelStartCoins = session.coins;
    session.time = this.timeLeft;
    session.levelName = `${this.levelIndex + 1}. ${this.def.name}`;

    this.scene.add(this.root);
    this.fx = new Effects(this.scene);
    this.physics.setGrid(buildSolidGrid(map), this.worldW);
    this.lookupGrid = buildLookupGrid(map);

    this.gctx = {
      physics: this.physics,
      timeline: this.timeline,
      fx: this.fx,
      root: this.root,
      lookup: this,
      events: this.events
    };

    this.env = buildEnvironment(this.scene, this.theme, this.def.theme, this.worldW, this.levelIndex + 1);
    this.geo = new LevelGeometry(this.scene, this.theme, this.def.theme, this.levelIndex + 1);
    this.geo.build(map);
    if (this.def.water !== undefined) {
      this.water = buildWaterVolume(this.scene, this.worldW, this.def.water);
    }

    this.buildEntities(map);
    this.createPlayer();
    this.createEvents();

    this.hud = new Hud(ctx.ui, session.levelName);
    this.hud.providePauseActions({
      resume: () => undefined,
      restart: () => this.restart({ level: this.levelIndex, fresh: true }),
      levelSelect: () => {
        audio.stopMusic();
        this.ctxApp.switchScene('select');
      }
    });
    this.hud.fade('out', 0);
    this.hud.fade('in', 350);
    this.hud.showBanner(session.levelName, session.lives);
    this.hud.update();

    // camera bounds + start position
    this.camMinX = 0;
    this.camMaxX = this.worldW;
    this.camX = this.clampCamX(this.player.x);

    audio.tempoScale = 1;
    this.hurryOn = false;
    audio.playMusic(this.theme.music);
  }

  exit(): void {
    audio.tempoScale = 1;
    this.timeline.clear();
    this.events.clear();
    this.hud.destroy();
    this.fx.dispose();
    this.env.dispose();
    this.water?.dispose();
    this.geo.dispose();
    this.scene.clear();
  }

  view(): { scene: THREE.Scene; camera: THREE.Camera } {
    return { scene: this.scene, camera: this.camera };
  }

  // -------------------------------------------------------------------------
  // Construction
  // -------------------------------------------------------------------------

  private buildEntities(map: string[]): void {
    const rows = map.length;
    const cols = map[0].length;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = map[r][c];
        const cx = c * TILE + 8;
        const feet = (r + 1) * TILE;
        switch (ch) {
          case '-': {
            if (c > 0 && map[r][c - 1] === '-') break; // run handled at first tile
            let len = 1;
            while (c + len < cols && map[r][c + len] === '-') len++;
            this.physics.addBox(new SolidBox(c * TILE, r * TILE, len * TILE, TILE, 'oneway'));
            break;
          }
          case 'B': this.addBlock(r, c, 'brick'); break;
          case 'k': this.addBlock(r, c, 'multicoin'); break;
          case '?': this.addBlock(r, c, 'question', 'coin'); break;
          case 'M': this.addBlock(r, c, 'question', 'power'); break;
          case '*': this.addBlock(r, c, 'question', 'star'); break;
          case 'h': this.addBlock(r, c, 'hidden', 'oneup'); break;
          case 'W': {
            this.warps.push({ cx: c * TILE + TILE, topY: r * TILE });
            break;
          }
          case 'D': {
            const box = this.physics.addBox(new SolidBox(c * TILE, r * TILE, TILE, TILE, 'solid', 'gate'));
            this.gateBoxes.push(box);
            const mesh = makeGateTile();
            placePx(mesh, cx, feet - 8, 0);
            this.root.add(mesh);
            this.gateMeshes.push(mesh);
            break;
          }
          case 'c': {
            const mesh = makeCannon();
            placePx(mesh, cx, r * TILE + 8, 0);
            this.root.add(mesh);
            this.cannons.push({ x: cx, y: r * TILE + 4, nextAt: 0 });
            break;
          }
          case 'r': this.firebars.push(new Firebar(this.gctx, cx, r * TILE + 8)); break;
          case '^': this.hazards.push({ left: c * TILE + 1, top: r * TILE + 5, right: c * TILE + 15, bottom: r * TILE + 15 }); break;
          case 'L': this.lavaZones.push({ left: c * TILE, top: r * TILE + 8, right: c * TILE + TILE, bottom: r * TILE + TILE }); break;
          case 'o': {
            const mesh = makeCoin();
            placePx(mesh, cx, feet, 0);
            this.root.add(mesh);
            this.coins.push({ x: cx, y: r * TILE + 8, mesh, taken: false });
            break;
          }
          case 's': this.springs.push(new Spring(this.gctx, cx, feet)); break;
          case '=': this.movers.push(new MovingPlatform(this.gctx, cx, r * TILE + 4, 'x')); break;
          case '|': this.movers.push(new MovingPlatform(this.gctx, cx, r * TILE + 4, 'y')); break;
          case 'F': {
            if (c > 0 && map[r][c - 1] === 'F') break; // run handled at first tile
            let len = 1;
            while (c + len < cols && map[r][c + len] === 'F') len++;
            this.fallers.push(new FallingPlatform(this.gctx, c * TILE + (len * TILE) / 2, r * TILE + 4));
            break;
          }
          case 'C': this.checkpoints.push(new Checkpoint(this.gctx, cx, feet)); break;
          case 'G': {
            this.flagX = cx;
            this.flagBaseY = feet;
            const poleH = Math.min(8 * TILE, r * TILE) / TILE;
            this.flagModel = makeFlagpole(poleH);
            placePx(this.flagModel, cx, feet, -0.4);
            this.root.add(this.flagModel);
            break;
          }
          case '1': this.spawn = { x: cx, y: feet }; break;
          case 'g': this.enemies.push(new Grub(this.gctx, cx, feet)); break;
          case 'K': this.enemies.push(new Shelly(this.gctx, cx, feet)); break;
          case 'Y': this.enemies.push(new Spiky(this.gctx, cx, feet)); break;
          case 'b': this.enemies.push(new Buzz(this.gctx, cx, feet, !!this.theme.fish)); break;
          case 'P': this.enemies.push(new Plant(this.gctx, c * TILE + TILE, feet)); break;
          case 'R': {
            this.boss = new Boss(this.gctx, c * TILE + 16, feet);
            this.enemies.push(this.boss);
            break;
          }
          default: break;
        }
      }
    }
  }

  private addBlock(r: number, c: number, type: BlockType, content?: string): void {
    const kind = type === 'hidden' ? 'bottomOnly' : 'solid';
    const box = this.physics.addBox(new SolidBox(c * TILE, r * TILE, TILE, TILE, kind));
    const look = type === 'brick' || type === 'multicoin' ? 'brick' : type === 'question' ? 'question' : 'used';
    const mesh = makeBlockMesh(look);
    placePx(mesh, c * TILE + 8, (r + 1) * TILE - 8, 0);
    if (type === 'hidden') mesh.visible = false;
    this.root.add(mesh);
    const block = new Block(box, mesh, type, content);
    box.owner = block;
    this.blocks.push(block);
  }

  private createPlayer(): void {
    const start = this.checkpointSpawn ?? this.spawn;
    this.player = new Player(this.gctx, start.x, start.y - 1);
    this.player.frictionScale = this.def.friction ?? 1;
    // re-activate previously reached checkpoints on respawn
    if (this.checkpointSpawn) {
      for (const cp of this.checkpoints) {
        if (Math.abs(cp.x - this.checkpointSpawn.x) < 20) cp.activate();
      }
    }
  }

  private createEvents(): void {
    this.events.on('player-died', () => this.onPlayerDeathStarted());
    this.events.on('boss-shoot', (...args: unknown[]) => {
      const [x, y, dir] = args as [number, number, number];
      this.bossBalls.push(new BossBall(this.gctx, x + dir * 14, y, dir));
      audio.sfx('shoot');
    });
    this.events.on('boss-dead', (...args: unknown[]) => {
      const [x, y] = args as [number, number];
      this.bossDefeated = true;
      this.addScore(5000, x, y - 20);
      this.fx.pop(x, y - 12, 24);
      this.shake(300, 0.6);
      // open the gate
      for (const b of this.gateBoxes) b.enabled = false;
      for (const m of this.gateMeshes) {
        this.timeline.tween({
          duration: 600,
          ease: Eases.quadIn,
          onUpdate: (t) => {
            m.position.y -= t * 0.02;
            m.scale.y = Math.max(0.01, 1 - t);
          }
        });
      }
      // restore camera over the exit
      this.camMinX = 0;
      this.camMaxX = this.worldW;
      audio.sfx('victory');
      audio.playMusic('overworld');
    });
  }

  // -------------------------------------------------------------------------
  // TileLookup
  // -------------------------------------------------------------------------

  solidAtPx(x: number, y: number): boolean {
    const c = Math.floor(x / TILE);
    const r = Math.floor(y / TILE);
    if (r < 0 || r >= this.lookupGrid.length) return false;
    if (c < 0 || c >= this.lookupGrid[0].length) return false;
    return this.lookupGrid[r][c];
  }

  // -------------------------------------------------------------------------
  // Scoring / pickups
  // -------------------------------------------------------------------------

  private addScore(amount: number, x?: number, y?: number): void {
    session.score += amount;
    if (x !== undefined && y !== undefined) this.hud.popup(x, y, `${amount}`);
  }

  private addCoins(n: number, x?: number, y?: number): void {
    let coins = session.coins + n;
    this.addScore(RULES.coinScore, x, y);
    if (coins >= RULES.coinFor1Up) {
      coins -= RULES.coinFor1Up;
      this.addLife();
    }
    session.coins = coins;
  }

  private addLife(): void {
    session.lives += 1;
    audio.sfx('1up');
  }

  private collectCoin(c: CoinSpot): void {
    if (c.taken) return;
    c.taken = true;
    this.fx.sparks(c.x, c.y, 6);
    audio.sfx('coin');
    this.addCoins(1, c.x, c.y);
    this.root.remove(c.mesh);
  }

  private collectItem(item: PowerItem): void {
    if (!item.active || !item.live) return;
    const now = this.timeline.now;
    switch (item.kind) {
      case 'shroom':
        if (this.player.power === 'small') this.player.setPower('big');
        this.addScore(RULES.powerupScore, item.x, item.y - 10);
        audio.sfx('powerup');
        break;
      case 'flower':
        this.player.setPower(this.player.power === 'small' ? 'big' : 'fire');
        this.addScore(RULES.powerupScore, item.x, item.y - 10);
        audio.sfx('powerup');
        break;
      case 'star':
        this.player.grantStar(now);
        this.addScore(RULES.powerupScore, item.x, item.y - 10);
        audio.sfx('powerup');
        break;
      case 'oneup':
        this.addLife();
        this.hud.popup(item.x, item.y - 10, '1UP', '#58f868');
        break;
    }
    item.destroy();
  }

  // -------------------------------------------------------------------------
  // Blocks
  // -------------------------------------------------------------------------

  private nudgeBlock(block: Block): void {
    this.timeline.tween({
      duration: 140,
      yoyo: true,
      onUpdate: (t) => {
        block.mesh.position.y = block.baseY + t * 0.3;
      }
    });
  }

  private swapBlockMesh(block: Block, look: 'brick' | 'question' | 'used'): void {
    const pos = block.mesh.position.clone();
    this.root.remove(block.mesh);
    block.mesh = makeBlockMesh(look);
    block.mesh.position.copy(pos);
    this.root.add(block.mesh);
  }

  private bumpBlock(block: Block): void {
    const bx = block.box.x + 8;
    const by = block.box.y;

    // bounce enemies standing on the block
    for (const e of this.enemies) {
      if (!e.dead && e.active && Math.abs(e.x - bx) < 14 && Math.abs(e.y - (by - 8)) < 14 && e.body.blocked.down) {
        this.addScore(e.scoreValue, e.x, e.y - 10);
        e.knockOut(e.x < bx ? -1 : 1);
        audio.sfx('kick');
      }
    }

    if (block.type === 'brick') {
      if (this.player.power !== 'small') {
        this.fx.debris(bx, by, 8);
        this.addScore(RULES.brickScore, bx, by);
        audio.sfx('break');
        block.box.enabled = false;
        this.root.remove(block.mesh);
        block.type = 'used';
        this.shake(60, 0.12);
      } else {
        this.nudgeBlock(block);
        audio.sfx('bump');
      }
      return;
    }

    if (block.type === 'multicoin') {
      block.remaining -= 1;
      this.coinPopFx(bx, by);
      this.nudgeBlock(block);
      if (block.remaining <= 0) {
        block.type = 'used';
        this.swapBlockMesh(block, 'used');
      }
      return;
    }

    if (block.type === 'question' || block.type === 'hidden') {
      const content = block.content;
      const wasHidden = block.type === 'hidden';
      block.type = 'used';
      block.box.kind = 'solid';
      this.swapBlockMesh(block, 'used');
      block.mesh.visible = true;
      this.nudgeBlock(block);
      if (content === 'coin') {
        this.coinPopFx(bx, by);
      } else if (content === 'power') {
        this.items.push(new PowerItem(this.gctx, bx, by, this.player.power === 'small' ? 'shroom' : 'flower'));
        audio.sfx('powerup');
      } else if (content === 'star') {
        this.items.push(new PowerItem(this.gctx, bx, by, 'star'));
        audio.sfx('powerup');
      } else if (content === 'oneup') {
        this.items.push(new PowerItem(this.gctx, bx, by, 'oneup'));
        audio.sfx('powerup');
      }
      if (wasHidden) audio.sfx('bump');
      return;
    }

    // used blocks
    this.nudgeBlock(block);
    audio.sfx('bump');
  }

  private coinPopFx(x: number, y: number): void {
    const mesh = makeCoin();
    this.root.add(mesh);
    this.timeline.tween({
      duration: 440,
      yoyo: true,
      ease: Eases.quadOut,
      onUpdate: (t) => {
        placePx(mesh, x, y - 8 - 28 * t, 0);
        const spin = partsOf(mesh).spin as THREE.Group;
        spin.rotation.y += 0.3;
      },
      onComplete: () => this.root.remove(mesh)
    });
    this.fx.sparks(x, y - 20, 5);
    audio.sfx('coin');
    this.addCoins(1, x, y - 24);
  }

  // -------------------------------------------------------------------------
  // Combat
  // -------------------------------------------------------------------------

  private onEnemyContact(enemy: Enemy): void {
    if (!enemy.active || enemy.dead || !this.player.alive || this.finishing || this.warping) return;
    if (enemy instanceof Plant && !enemy.isDangerous()) return;
    const p = this.player;
    const now = this.timeline.now;

    // star power destroys on touch
    if (p.hasStar(now)) {
      this.addScore(enemy.scoreValue, enemy.x, enemy.y - 10);
      enemy.knockOut(enemy.x < p.x ? -1 : 1);
      audio.sfx('kick');
      return;
    }

    const falling = p.body.vy > 20;
    const above = p.body.bottom - enemy.body.top < 10;

    // boss has custom rules
    if (enemy instanceof Boss) {
      if (falling && above && enemy.isVulnerableToStomp(now)) {
        enemy.takeHit(now);
        p.bounce(true);
        this.stompCombo = 0;
      } else if (p.damage(now)) {
        this.onPlayerDeathStarted();
      }
      return;
    }

    // idle shells get kicked (from top or side)
    if (enemy instanceof Shelly && enemy.mode === 'shell') {
      enemy.kick(p.x < enemy.x ? 1 : -1, now);
      if (falling && above) p.bounce(this.inp.jumpHeld());
      p.invulnUntil = Math.max(p.invulnUntil, now + 120);
      return;
    }

    if (enemy.stompable && falling && above) {
      const value = enemy.squash(now);
      if (value > 0) {
        const combo = Math.min(this.stompCombo, 5);
        const score = value * Math.pow(2, combo);
        this.stompCombo += 1;
        this.addScore(score, enemy.x, enemy.y - 12);
        if (this.stompCombo >= 6) this.addLife();
      }
      p.bounce(this.inp.jumpHeld());
      audio.sfx('stomp');
      return;
    }

    if (p.damage(now)) this.onPlayerDeathStarted();
  }

  private fireballHits(ball: Fireball, enemy: Enemy): void {
    if (!ball.active || !enemy.active || enemy.dead) return;
    if (enemy instanceof Plant && !enemy.isDangerous()) return;
    if (enemy instanceof Boss) {
      enemy.takeHit(this.timeline.now);
      ball.pop();
      return;
    }
    if (!enemy.fireable) {
      ball.pop();
      return;
    }
    this.addScore(enemy.scoreValue, enemy.x, enemy.y - 10);
    enemy.knockOut(ball.body.vx > 0 ? 1 : -1);
    audio.sfx('kick');
    ball.pop();
  }

  private shellHits(shell: Shelly, victim: Enemy): void {
    if (victim === shell || victim.dead || !victim.active || victim instanceof Boss) return;
    this.addScore(victim.scoreValue * 2, victim.x, victim.y - 10);
    victim.knockOut(shell.body.vx > 0 ? 1 : -1);
    audio.sfx('kick');
  }

  // -------------------------------------------------------------------------
  // Death / finish flows
  // -------------------------------------------------------------------------

  private onPlayerDeathStarted(): void {
    if (this.dying) return;
    if (this.player.alive) return; // only react to real death
    this.dying = true;
    audio.tempoScale = 1;
    this.timeline.delayedCall(1900, () => {
      session.lives -= 1;
      if (session.lives >= 0) {
        const cp = this.activeCheckpoint();
        const spawn = this.checkpointSpawn ?? (cp ? { x: cp.x, y: cp.y } : undefined);
        this.restart({ level: this.levelIndex, spawn });
      } else {
        this.gotoResult('gameover');
      }
    });
  }

  private activeCheckpoint(): Checkpoint | null {
    for (const cp of this.checkpoints) if (cp.activated) return cp;
    return null;
  }

  private restart(data: GameData): void {
    this.hud.fade('out', 220);
    this.ctxApp.switchScene('game', data);
  }

  private gotoResult(mode: 'complete' | 'gameover' | 'victory'): void {
    const earned = session.score - this.levelStartScore;
    const coinsEarned = session.coins - this.levelStartCoins;
    this.ctxApp.switchScene('result', {
      mode,
      levelIndex: this.levelIndex,
      score: session.score,
      earned,
      coins: Math.max(0, coinsEarned),
      timeUsed: this.def.time - this.timeLeft
    });
  }

  private startFinish(): void {
    if (this.finishing) return;
    this.finishing = true;
    const p = this.player;
    p.controlled = false;
    p.body.vx = 0;
    p.body.vy = 0;
    p.body.enable = false;
    audio.stopMusic();
    audio.sfx('flag');

    // flag height bonus
    const grabHeight = Math.max(0, Math.min(1, (this.flagBaseY - p.y) / (8 * TILE)));
    const bonus = Math.round((grabHeight * RULES.flagMaxBonus) / 100) * 100;
    if (bonus > 0) this.addScore(bonus, this.flagX, p.y - 16);

    const startY = p.y;
    p.body.setFeet(this.flagX - 6, startY);

    // slide down the pole
    this.timeline.tween({
      duration: 600,
      ease: Eases.quadIn,
      onUpdate: (t) => {
        p.body.setFeet(this.flagX - 6, startY + (this.flagBaseY - startY) * t);
      }
    });
    if (this.flagModel) {
      const pennant = partsOf(this.flagModel).pennant as THREE.Mesh;
      const fromY = pennant.position.y;
      this.timeline.tween({
        duration: 600,
        ease: Eases.quadIn,
        onUpdate: (t) => {
          pennant.position.y = fromY + (1.6 - fromY) * t;
        }
      });
    }

    this.timeline.delayedCall(800, () => {
      // hop off and walk right
      const fromX = p.x;
      this.timeline.tween({
        duration: 800,
        onUpdate: (t) => {
          p.body.setFeet(fromX + 56 * t, this.flagBaseY);
        }
      });
      // fireworks + time bonus
      audio.sfx('victory');
      for (let i = 0; i < 6; i++) {
        this.timeline.delayedCall(150 * i, () => {
          this.fx.fireworks(
            this.flagX + (Math.random() * 120 - 60),
            this.flagBaseY - 60 - Math.random() * 70
          );
        });
      }
      const timeBonus = this.timeLeft * RULES.timeBonusPerSec;
      this.addScore(timeBonus, this.flagX + 30, this.flagBaseY - 60);

      this.timeline.delayedCall(1500, () => {
        const earned = session.score - this.levelStartScore;
        const coinsEarned = session.coins - this.levelStartCoins;
        saves.unlockUpTo(this.levelIndex + 2);
        saves.recordResult(this.levelIndex, {
          score: earned,
          coins: Math.max(0, coinsEarned),
          time: this.def.time - this.timeLeft
        });
        if (this.levelIndex === LEVEL_COUNT - 1) {
          saves.setBeaten();
          this.gotoResult('victory');
        } else {
          this.gotoResult('complete');
        }
      });
    });
  }

  private tryWarp(): boolean {
    if (this.warps.length < 2 || !this.player.body.blocked.down || !this.inp.down()) return false;
    const p = this.player;
    for (let i = 0; i < this.warps.length; i++) {
      const w = this.warps[i];
      if (Math.abs(p.x - w.cx) <= 10 && Math.abs(p.body.bottom - w.topY) <= 3) {
        const partner = this.warps[i % 2 === 0 ? i + 1 : i - 1];
        if (!partner) return false;
        this.doWarp(partner);
        return true;
      }
    }
    return false;
  }

  private doWarp(to: WarpPoint): void {
    const p = this.player;
    this.warping = true;
    p.controlled = false;
    p.body.enable = false;
    audio.sfx('warp');
    const fromX = p.x;
    const fromY = p.y;
    this.timeline.tween({
      duration: 450,
      onUpdate: (t) => p.body.setFeet(fromX, fromY + 18 * t),
      onComplete: () => {
        this.hud.fade('out', 220);
        this.timeline.delayedCall(260, () => {
          p.body.setFeet(to.cx, to.topY + 16);
          this.camX = this.clampCamX(to.cx);
          this.hud.fade('in', 220);
          this.timeline.tween({
            duration: 350,
            onUpdate: (t) => p.body.setFeet(to.cx, to.topY + 16 - 16 * t),
            onComplete: () => {
              p.body.reset(to.cx, to.topY);
              p.body.enable = true;
              p.controlled = true;
              this.warping = false;
            }
          });
        });
      }
    });
  }

  // -------------------------------------------------------------------------
  // Camera
  // -------------------------------------------------------------------------

  private viewHalfWpx(): number {
    const halfH = Math.tan((this.camera.fov * Math.PI) / 360) * 21;
    return halfH * this.camera.aspect * TILE;
  }

  private clampCamX(x: number): number {
    const half = this.viewHalfWpx();
    const lo = this.camMinX + half;
    const hi = this.camMaxX - half;
    if (lo > hi) return (this.camMinX + this.camMaxX) / 2;
    return Math.max(lo, Math.min(hi, x));
  }

  private shake(ms: number, amp: number): void {
    this.shakeT = ms;
    this.shakeAmp = amp;
  }

  private updateCamera(delta: number): void {
    // lookahead toward facing
    this.lookahead += (this.player.facing * 26 - this.lookahead) * 0.04;
    const target = this.player.alive ? this.player.x + this.lookahead : this.camX;
    // horizontal deadzone of 64 px
    const dz = 32;
    if (target > this.camX + dz) this.camX += (target - (this.camX + dz)) * 0.14;
    else if (target < this.camX - dz) this.camX += (target - (this.camX - dz)) * 0.14;
    this.camX = this.clampCamX(this.camX);

    let sx = 0;
    let sy = 0;
    if (this.shakeT > 0) {
      this.shakeT -= delta;
      sx = (Math.random() - 0.5) * this.shakeAmp;
      sy = (Math.random() - 0.5) * this.shakeAmp;
    }

    const cx = this.camX / TILE + sx;
    const cy = -(ROWS / 2) + 1.45 + sy;
    this.camera.position.set(cx, cy + 1.4, 21);
    this.camera.lookAt(cx, cy - 0.5, 0);
  }

  // -------------------------------------------------------------------------
  // Update loop
  // -------------------------------------------------------------------------

  update(time: number, delta: number): void {
    if (this.hud.paused) {
      this.hud.updatePauseInput();
      return;
    }

    this.inp.update();
    this.timeline.update(delta);
    const now = this.timeline.now;

    if (this.inp.mutePressed()) {
      audio.setMuted(!audio.muted);
      saves.setMuted(audio.muted);
    }
    if (this.inp.pausePressed() && !this.finishing && !this.dying) {
      this.hud.openPause({
        resume: () => undefined,
        restart: () => this.restart({ level: this.levelIndex, fresh: true }),
        levelSelect: () => {
          audio.stopMusic();
          this.ctxApp.switchScene('select');
        }
      });
      return;
    }

    // water state
    if (this.def.water !== undefined) {
      this.player.inWater = this.player.y > this.def.water * TILE + 4;
    }

    // platforms move first so riders can follow
    for (const m of this.movers) m.tick(delta);
    for (const f of this.fallers) f.tick(delta);

    this.player.update(this.inp, now, delta);
    this.physics.step(this.player.body, delta);

    // carried by platforms + platform triggers + springs
    const standingOn = this.player.body.standingOn;
    if (standingOn instanceof MovingPlatform) {
      this.player.body.x += standingOn.deltaX;
      if (standingOn.deltaY > 0) this.player.body.y += standingOn.deltaY;
    } else if (standingOn instanceof FallingPlatform) {
      standingOn.trigger();
    } else if (standingOn instanceof Spring && this.player.body.vy >= 0 && this.player.alive) {
      standingOn.compress();
      this.player.springLaunch();
    }

    // head bumps
    if (this.player.alive && this.player.controlled) {
      for (const hit of this.player.body.headHits) {
        if (hit.box.owner instanceof Block && hit.overlapX >= 4) {
          this.bumpBlock(hit.box.owner);
        }
      }
    }

    // ground resets stomp combo
    if (this.player.body.blocked.down) this.stompCombo = 0;

    // fire flower shooting
    if (
      this.player.alive && this.player.controlled && this.player.power === 'fire' &&
      this.inp.firePressed() && this.fireballs.filter((f) => f.active).length < 2
    ) {
      this.fireballs.push(new Fireball(
        this.gctx, this.player.x + this.player.facing * 9, this.player.y - 16, this.player.facing
      ));
      audio.sfx('fireball');
    }

    // enemies
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (!e.dead && Math.abs(e.x - this.player.x) < 560) e.tick(now, delta, this.player);
      this.physics.step(e.body, delta);
      if (e.y > ROWS * TILE + 90) e.destroy();
      e.syncModel();
    }
    this.enemies = this.enemies.filter((e) => e.active);

    // items
    for (const it of this.items) {
      if (!it.active) continue;
      it.tick(now, delta);
      this.physics.step(it.body, delta);
      if (it.y > ROWS * TILE + 90) it.destroy();
      it.syncModel();
    }
    this.items = this.items.filter((i) => i.active);

    // projectiles
    for (const fb of this.fireballs) {
      if (!fb.active) continue;
      fb.tick(now, delta);
      this.physics.step(fb.body, delta);
      if (fb.y > ROWS * TILE + 60) fb.destroy();
      fb.syncModel();
    }
    this.fireballs = this.fireballs.filter((f) => f.active);

    for (const bb of this.bossBalls) {
      if (!bb.active) continue;
      bb.tick(now, delta);
      this.physics.step(bb.body, delta);
      bb.syncModel();
    }
    this.bossBalls = this.bossBalls.filter((b) => b.active);

    // firebars
    for (const fbar of this.firebars) {
      fbar.update(now, delta);
      if (
        this.player.alive && !this.player.isInvulnerable(now) && !this.finishing &&
        fbar.hits(this.player.body.left, this.player.body.top, this.player.body.w, this.player.body.h)
      ) {
        if (this.player.damage(now)) this.onPlayerDeathStarted();
      }
    }

    // cannons
    for (const cn of this.cannons) {
      if (now > cn.nextAt) {
        cn.nextAt = now + 3600 + Math.random() * 600;
        const dx = this.player.x - cn.x;
        if (Math.abs(dx) < 280 && Math.abs(dx) > 40 && this.player.alive) {
          const dir = Math.sign(dx) || 1;
          this.enemies.push(new Bullet(this.gctx, cn.x + dir * 14, cn.y + 8, dir));
          audio.sfx('shoot');
          this.fx.pop(cn.x + dir * 12, cn.y, 4);
        }
      }
    }

    // springs animation
    for (const s of this.springs) s.tick(delta);

    // pickups + contacts
    const pbody = this.player.body;
    if (this.player.alive && pbody.enable) {
      for (const c of this.coins) {
        if (!c.taken && pbody.intersects({
          left: c.x - 5, right: c.x + 5, top: c.y - 6, bottom: c.y + 6
        })) {
          this.collectCoin(c);
        }
      }
      for (const it of this.items) {
        if (it.active && it.live && pbody.intersects(it.body)) this.collectItem(it);
      }
      for (const e of this.enemies) {
        if (e.active && !e.dead && e.body.enable && pbody.intersects(e.body)) {
          this.onEnemyContact(e);
        }
      }
      for (const bb of this.bossBalls) {
        if (bb.active && pbody.intersects(bb.body)) {
          if (this.player.damage(now)) this.onPlayerDeathStarted();
          bb.destroy();
        }
      }
      if (!this.player.isInvulnerable(now)) {
        for (const hz of this.hazards) {
          if (pbody.intersects(hz)) {
            if (this.player.damage(now)) this.onPlayerDeathStarted();
            break;
          }
        }
      }
      for (const lv of this.lavaZones) {
        if (pbody.intersects(lv)) {
          this.player.kill();
          break;
        }
      }
    }

    // fireball and shell hits
    for (const fb of this.fireballs) {
      if (!fb.active) continue;
      for (const e of this.enemies) {
        if (e.active && !e.dead && e.body.enable && fb.body.intersects(e.body)) {
          this.fireballHits(fb, e);
          if (!fb.active) break;
        }
      }
    }
    for (const sh of this.enemies) {
      if (sh instanceof Shelly && sh.isLethalShell()) {
        for (const e of this.enemies) {
          if (e !== sh && e.active && !e.dead && e.body.enable && sh.body.intersects(e.body)) {
            this.shellHits(sh, e);
          }
        }
      }
    }

    // checkpoints
    for (const cp of this.checkpoints) {
      if (!cp.activated && Math.abs(cp.x - this.player.x) < 12 && Math.abs(cp.y - this.player.y) < 30) {
        cp.activate();
        this.checkpointSpawn = { x: cp.x, y: cp.y };
        audio.sfx('select');
        this.hud.popup(cp.x, cp.y - 36, 'CHECKPOINT', '#58f868');
      }
    }

    // boss arena activation
    if (this.boss && !this.bossActivated && !this.boss.dead) {
      if (this.player.x > this.boss.x - 250) {
        this.bossActivated = true;
        const left = Math.max(0, this.boss.x - 280);
        this.camMinX = left;
        this.camMaxX = left + Math.min(this.worldW - left, 580);
        this.shake(200, 0.3);
      }
    }

    // goal flag
    if (!this.finishing && !this.dying && this.player.alive && this.flagX > 0 &&
      Math.abs(this.player.x - this.flagX) < 6 && (!this.boss || this.bossDefeated)) {
      this.startFinish();
    }

    // warp pipes
    if (!this.warping && !this.finishing && this.player.alive && this.player.controlled) {
      this.tryWarp();
    }

    // fell out of the world
    if (this.player.alive && this.player.y > ROWS * TILE + 48) {
      this.player.kill();
    }

    // level timer
    if (!this.finishing && !this.dying && this.player.alive) {
      this.timerAcc += delta;
      while (this.timerAcc >= 1000) {
        this.timerAcc -= 1000;
        this.timeLeft -= 1;
        session.time = this.timeLeft;
        if (this.timeLeft === RULES.hurryAtSec && !this.hurryOn) {
          this.hurryOn = true;
          audio.tempoScale = 1.25;
        }
        if (this.timeLeft <= 0) this.player.kill();
      }
    }

    // ambient water bubbles
    if (this.def.water !== undefined && Math.random() < delta / 700) {
      const x = this.camX + (Math.random() - 0.5) * 480;
      const y = this.def.water * TILE + 40 + Math.random() * (ROWS - this.def.water) * TILE * 0.6;
      this.fx.bubble(x, y);
    }

    // visuals
    for (const c of this.coins) {
      if (!c.taken) (partsOf(c.mesh).spin as THREE.Group).rotation.y += delta * 0.004;
    }
    this.player.syncModel();
    this.fx.update(delta);
    this.geo.update(now);
    this.water?.update(now);
    this.updateCamera(delta);
    this.env.update(this.camX / TILE, now);

    this.hud.update();
    this.hud.projectPopups(this.camera, this.ctxApp.viewWidth(), this.ctxApp.viewHeight());
    void time;
  }
}

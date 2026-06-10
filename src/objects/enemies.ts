// All enemies, ported 1:1 from the 2D version with 3D puppet animation.

import * as THREE from 'three';
import { ENEMY } from '../config';
import { audio } from '../audio';
import { Entity, GameCtx } from './base';
import { Player } from './Player';
import {
  makeBoss, makeBullet, makeBuzz, makeFish, makeGrub, makePlant, makeShelly,
  makeSpiky, partsOf
} from '../gfx3d/models';

export abstract class Enemy extends Entity {
  stompable = true;
  fireable = true;
  scoreValue = 100;
  dead = false;
  protected animPhase = Math.random() * Math.PI * 2;

  /** Per-frame behaviour (AI only; physics stepped by the scene). */
  abstract tick(time: number, delta: number, player: Player): void;

  /** Squash by stomp. Returns score value (0 = stomp had no effect). */
  squash(_time: number): number {
    this.die();
    return this.scoreValue;
  }

  /** Knocked out by fireball, shell or star: flips over and falls off screen. */
  knockOut(dir: number): void {
    if (this.dead) return;
    this.dead = true;
    this.body.collisions = false;
    this.body.allowGravity = true;
    this.body.gravityScale = 1;
    this.body.vx = dir * 70;
    this.body.vy = -230;
    this.model.rotation.z = Math.PI;
    this.ctx.timeline.delayedCall(1400, () => this.destroy());
  }

  protected die(): void {
    this.dead = true;
    this.body.enable = false;
  }

  /** Walk-cycle waddle shared by ground enemies. */
  protected waddle(delta: number, speedScale = 1): void {
    this.animPhase += delta * 0.012 * speedScale;
    const parts = partsOf(this.model);
    const body = parts.body as THREE.Group | undefined;
    if (body) {
      body.rotation.z = Math.sin(this.animPhase * Math.PI) * 0.09;
      body.position.y = Math.abs(Math.sin(this.animPhase * Math.PI)) * 0.035;
    }
  }

  /** Models are built facing +X; lean a touch toward the camera. */
  protected faceDir(dir: number): void {
    const target = dir > 0 ? -0.35 : Math.PI + 0.35;
    let d = target - this.model.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.model.rotation.y += d * 0.18;
  }
}

// ---------------------------------------------------------------------------

export class Grub extends Enemy {
  private dir = -1;

  constructor(ctx: GameCtx, x: number, y: number) {
    super(ctx, 12, 11, makeGrub());
    this.body.setFeet(x, y);
  }

  tick(_time: number, delta: number): void {
    if (this.dead) return;
    if (this.body.blocked.left) this.dir = 1;
    else if (this.body.blocked.right) this.dir = -1;
    this.body.vx = this.dir * ENEMY.walkSpeed;
    this.faceDir(this.dir);
    this.waddle(delta);
  }

  squash(): number {
    this.die();
    this.model.scale.y = 0.3;
    this.ctx.timeline.delayedCall(700, () => this.destroy());
    return this.scoreValue;
  }
}

// ---------------------------------------------------------------------------

export type ShellyMode = 'walk' | 'shell' | 'slide';

export class Shelly extends Enemy {
  mode: ShellyMode = 'walk';
  private dir = -1;
  private reviveAt = 0;
  private spin = 0;

  constructor(ctx: GameCtx, x: number, y: number) {
    super(ctx, 11, 13, makeShelly());
    this.body.setFeet(x, y);
  }

  isLethalShell(): boolean {
    return this.mode === 'slide' && !this.dead;
  }

  tick(time: number, delta: number): void {
    if (this.dead) return;
    const parts = partsOf(this.model);
    if (this.mode === 'walk') {
      if (this.body.blocked.left) this.dir = 1;
      else if (this.body.blocked.right) this.dir = -1;
      // turn at platform edges
      if (this.body.blocked.down) {
        const aheadX = this.x + this.dir * 8;
        if (!this.ctx.lookup.solidAtPx(aheadX, this.y + 4)) this.dir = -this.dir;
      }
      this.body.vx = this.dir * ENEMY.walkSpeed;
      this.faceDir(this.dir);
      this.waddle(delta);
    } else if (this.mode === 'shell') {
      this.body.vx = 0;
      if (time > this.reviveAt) {
        this.mode = 'walk';
        this.body.resize(11, 13);
        this.body.y -= 2;
        parts.head.visible = true;
        parts.feet.visible = true;
        this.model.rotation.y = 0;
      } else if (time > this.reviveAt - 1600) {
        // wobble before popping back out
        this.model.rotation.z = Math.sin(time * 0.03) * 0.12;
      }
    } else {
      // slide: bounce off walls
      if (this.body.blocked.left) this.body.vx = ENEMY.shellSpeed;
      else if (this.body.blocked.right) this.body.vx = -ENEMY.shellSpeed;
      this.spin += delta * 0.02 * Math.sign(this.body.vx || 1);
      this.model.rotation.y = this.spin;
      if (Math.random() < 0.3) this.ctx.fx.dust(this.x, this.y, 1);
    }
  }

  squash(time: number): number {
    if (this.mode === 'walk' || this.mode === 'slide') {
      this.mode = 'shell';
      this.reviveAt = time + 7000;
      this.body.resize(12, 9);
      this.body.vx = 0;
      const parts = partsOf(this.model);
      parts.head.visible = false;
      parts.feet.visible = false;
      this.model.rotation.z = 0;
      return this.scoreValue;
    }
    return 0; // stomping an idle shell does nothing (kick instead)
  }

  kick(dir: number, time: number): void {
    this.mode = 'slide';
    this.reviveAt = time + 999999;
    this.body.vx = dir * ENEMY.shellSpeed;
    audio.sfx('kick');
  }
}

// ---------------------------------------------------------------------------

export class Buzz extends Enemy {
  private baseX: number;
  private baseY: number;
  private t = Math.random() * Math.PI * 2;
  private dir = -1;
  private fish: boolean;

  constructor(ctx: GameCtx, x: number, y: number, fish: boolean) {
    super(ctx, 12, 8, fish ? makeFish() : makeBuzz());
    this.fish = fish;
    this.body.setFeet(x, y);
    this.body.allowGravity = false;
    this.body.collisions = false;
    this.baseX = x;
    this.baseY = y;
  }

  tick(_time: number, delta: number): void {
    if (this.dead) return;
    this.t += (delta / ENEMY.flyPeriodMs) * Math.PI * 2;
    const speed = this.fish ? 26 : 34;
    this.body.vx = this.dir * speed;
    if (this.x < this.baseX - 56) this.dir = 1;
    if (this.x > this.baseX + 56) this.dir = -1;
    // servo toward the sine path
    const targetY = this.baseY + Math.sin(this.t) * ENEMY.flyAmplitude * (this.fish ? 0.6 : 1);
    this.body.vy = (targetY - this.y) * 8;
    this.faceDir(this.dir);

    const parts = partsOf(this.model);
    if (this.fish) {
      (parts.tail as THREE.Object3D).rotation.y = Math.sin(this.t * 6) * 0.5;
      this.model.rotation.z = Math.cos(this.t) * 0.12;
    } else {
      const flap = Math.sin(this.t * 14) * 0.5;
      (parts.wingL as THREE.Object3D).rotation.x = flap;
      (parts.wingR as THREE.Object3D).rotation.x = -flap;
    }
  }
}

// ---------------------------------------------------------------------------

type PlantPhase = 'hidden' | 'rising' | 'out' | 'sinking';

export class Plant extends Enemy {
  private outY: number;
  private hiddenY: number;
  private phase: PlantPhase = 'hidden';
  private phaseT = 900;
  private riseSpeed: number;

  constructor(ctx: GameCtx, x: number, y: number) {
    super(ctx, 11, 20, makePlant());
    this.stompable = false;
    this.outY = y;
    this.hiddenY = y + 26;
    this.riseSpeed = 26 / ((ENEMY.plantCycleMs * 0.2) / 1000);
    this.body.allowGravity = false;
    this.body.collisions = false;
    this.body.reset(x, this.hiddenY);
    this.zOffset = -0.15; // tucked slightly behind the pipe lip
  }

  /** Harmless while tucked inside the pipe. */
  isDangerous(): boolean {
    return !this.dead && this.y < this.hiddenY - 6;
  }

  tick(_time: number, delta: number, player: Player): void {
    if (this.dead) return;
    this.phaseT -= delta;
    const cycle = ENEMY.plantCycleMs;
    const riseMs = cycle * 0.2;
    if (this.phase === 'hidden') {
      this.body.vy = 0;
      if (this.phaseT <= 0) {
        // stay hidden while the player stands next to the pipe
        if (Math.abs(player.x - this.x) > 30) {
          this.phase = 'rising';
          this.phaseT = riseMs;
          this.body.vy = -this.riseSpeed;
        } else {
          this.phaseT = 300;
        }
      }
    } else if (this.phase === 'rising') {
      if (this.y <= this.outY || this.phaseT <= 0) {
        this.body.reset(this.x, this.outY);
        this.phase = 'out';
        this.phaseT = cycle * 0.4;
      }
    } else if (this.phase === 'out') {
      this.body.vy = 0;
      const head = partsOf(this.model).head as THREE.Group;
      head.scale.y = 1 + Math.sin(this.phaseT * 0.012) * 0.12;
      if (this.phaseT <= 0) {
        this.phase = 'sinking';
        this.phaseT = riseMs;
        this.body.vy = this.riseSpeed;
      }
    } else if (this.phase === 'sinking') {
      if (this.y >= this.hiddenY || this.phaseT <= 0) {
        this.body.reset(this.x, this.hiddenY);
        this.phase = 'hidden';
        this.phaseT = cycle * 0.25;
      }
    }
  }
}

// ---------------------------------------------------------------------------

export class Spiky extends Enemy {
  private dir = -1;

  constructor(ctx: GameCtx, x: number, y: number) {
    super(ctx, 12, 7, makeSpiky());
    this.stompable = false;
    this.body.setFeet(x, y);
  }

  tick(_time: number, delta: number): void {
    if (this.dead) return;
    if (this.body.blocked.left) this.dir = 1;
    else if (this.body.blocked.right) this.dir = -1;
    if (this.body.blocked.down) {
      const aheadX = this.x + this.dir * 8;
      if (!this.ctx.lookup.solidAtPx(aheadX, this.y + 4)) this.dir = -this.dir;
    }
    this.body.vx = this.dir * ENEMY.walkSpeed * 0.8;
    this.faceDir(this.dir);
    this.waddle(delta, 0.8);
  }
}

// ---------------------------------------------------------------------------

export class Bullet extends Enemy {
  constructor(ctx: GameCtx, x: number, y: number, dir: number) {
    super(ctx, 14, 6, makeBullet());
    this.body.setFeet(x, y);
    this.body.allowGravity = false;
    this.body.collisions = false;
    this.body.vx = dir * ENEMY.bulletSpeed;
    this.scoreValue = 200;
    this.model.rotation.y = dir > 0 ? 0 : Math.PI;
    ctx.timeline.delayedCall(9000, () => {
      if (this.active && !this.dead) this.destroy();
    });
  }

  tick(): void {
    if (this.dead) return;
    if (Math.random() < 0.2) {
      this.ctx.fx.dust(this.x - Math.sign(this.body.vx) * 9, this.y - 5, 1);
    }
  }
}

// ---------------------------------------------------------------------------

export class Boss extends Enemy {
  hp = ENEMY.bossHp;
  private invulnUntil = 0;
  private jumpAt = 0;
  private shootAt = 0;
  private stunnedUntil = 0;
  private flash: THREE.Sprite;

  constructor(ctx: GameCtx, x: number, y: number) {
    super(ctx, 24, 17, makeBoss());
    this.body.setFeet(x, y);
    this.body.collideWorldX = true;
    this.scoreValue = 5000;
    const flashMat = new THREE.SpriteMaterial({
      color: 0xffffff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.flash = new THREE.Sprite(flashMat);
    this.flash.scale.setScalar(2.6);
    this.flash.position.y = 0.8;
    this.model.add(this.flash);
  }

  tick(time: number, delta: number, player: Player): void {
    if (this.dead) return;
    if (this.jumpAt === 0) {
      this.jumpAt = time + 2200;
      this.shootAt = time + 1400;
    }
    const fm = this.flash.material as THREE.SpriteMaterial;
    fm.opacity = Math.max(0, fm.opacity - delta * 0.008);

    const stunned = time < this.stunnedUntil;
    if (stunned) {
      this.body.vx = 0;
      return;
    }
    const dir = player.x < this.x ? -1 : 1;
    this.body.vx = dir * (this.hp <= 2 ? 44 : 28);
    this.faceDir(dir);
    this.waddle(delta, 0.5);

    if (time > this.jumpAt && this.body.blocked.down) {
      this.jumpAt = time + (this.hp <= 2 ? 1500 : 2400);
      this.body.vy = -300;
    }
    if (time > this.shootAt) {
      this.shootAt = time + (this.hp <= 2 ? 1700 : 2600);
      this.ctx.events.emit('boss-shoot', this.x, this.y - 20, dir);
    }
  }

  /** A stomp or fireball hit. Returns true if the boss died. */
  takeHit(time: number): boolean {
    if (this.dead || time < this.invulnUntil) return false;
    this.hp -= 1;
    this.invulnUntil = time + 700;
    this.stunnedUntil = time + 600;
    audio.sfx('bosshit');
    (this.flash.material as THREE.SpriteMaterial).opacity = 0.9;
    if (this.hp <= 0) {
      audio.sfx('bossdie');
      this.ctx.events.emit('boss-dead', this.x, this.y);
      this.knockOut(this.model.rotation.y > Math.PI / 2 ? -1 : 1);
      return true;
    }
    return false;
  }

  isVulnerableToStomp(time: number): boolean {
    return time >= this.invulnUntil;
  }
}

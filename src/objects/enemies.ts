import Phaser from 'phaser';
import { ENEMY } from '../config';
import { audio } from '../audio';
import { TileLookup } from '../types';
import { Player } from './Player';

export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  stompable = true;
  fireable = true;
  scoreValue = 100;
  dead = false;
  protected animTimer = 0;
  protected animFrame = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, tex: string) {
    super(scene, x, y, tex);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setDepth(8);
  }

  /** Per-frame behaviour. */
  abstract tick(time: number, delta: number, player: Player): void;

  protected animate(delta: number, a: string, b: string, ms = 180): void {
    this.animTimer -= delta;
    if (this.animTimer <= 0) {
      this.animTimer = ms;
      this.animFrame = (this.animFrame + 1) % 2;
      this.setTexture(this.animFrame === 0 ? a : b);
    }
  }

  /** Squash by stomp. Returns score value (0 = stomp had no effect). */
  squash(_time: number): number {
    this.die();
    return this.scoreValue;
  }

  /** Knocked out by fireball, shell or star. */
  knockOut(dir: number): void {
    if (this.dead) return;
    this.dead = true;
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(true);
    this.body.setVelocity(dir * 70, -230);
    this.setFlipY(true);
    this.setDepth(50);
    this.scene.time.delayedCall(1400, () => this.destroy());
  }

  protected die(): void {
    this.dead = true;
    this.body.enable = false;
  }
}

// ---------------------------------------------------------------------------

export class Grub extends Enemy {
  private dir = -1;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'grub0');
    this.body.setSize(12, 11);
    this.body.setOffset(2, 5);
  }

  tick(_time: number, delta: number): void {
    if (this.dead) return;
    if (this.body.blocked.left) this.dir = 1;
    else if (this.body.blocked.right) this.dir = -1;
    this.body.setVelocityX(this.dir * ENEMY.walkSpeed);
    this.animate(delta, 'grub0', 'grub1');
  }

  squash(): number {
    this.die();
    this.setTexture('grub-flat');
    this.scene.time.delayedCall(700, () => this.destroy());
    return this.scoreValue;
  }
}

// ---------------------------------------------------------------------------

export type ShellyMode = 'walk' | 'shell' | 'slide';

export class Shelly extends Enemy {
  mode: ShellyMode = 'walk';
  private dir = -1;
  private reviveAt = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, private lookup: TileLookup) {
    super(scene, x, y, 'shelly0');
    this.body.setSize(11, 13);
    this.body.setOffset(2, 3);
  }

  isLethalShell(): boolean {
    return this.mode === 'slide' && !this.dead;
  }

  tick(time: number, delta: number): void {
    if (this.dead) return;
    if (this.mode === 'walk') {
      if (this.body.blocked.left) this.dir = 1;
      else if (this.body.blocked.right) this.dir = -1;
      // turn at platform edges
      if (this.body.blocked.down) {
        const aheadX = this.x + this.dir * 8;
        if (!this.lookup.solidAtPx(aheadX, this.y + 4)) this.dir = -this.dir;
      }
      this.body.setVelocityX(this.dir * ENEMY.walkSpeed);
      this.animate(delta, 'shelly0', 'shelly1');
    } else if (this.mode === 'shell') {
      this.body.setVelocityX(0);
      if (time > this.reviveAt) {
        this.mode = 'walk';
        this.setTexture('shelly0');
        this.body.setSize(11, 13);
        this.body.setOffset(2, 3);
        this.y -= 2;
      }
    } else {
      // slide: bounce off walls
      if (this.body.blocked.left) this.body.setVelocityX(ENEMY.shellSpeed);
      else if (this.body.blocked.right) this.body.setVelocityX(-ENEMY.shellSpeed);
    }
  }

  squash(time: number): number {
    if (this.mode === 'walk' || this.mode === 'slide') {
      this.mode = 'shell';
      this.reviveAt = time + 7000;
      this.setTexture('shell');
      this.body.setSize(12, 9);
      this.body.setOffset(2, 3);
      this.body.setVelocityX(0);
      return this.scoreValue;
    }
    return 0; // stomping an idle shell does nothing (kick instead)
  }

  kick(dir: number, time: number): void {
    this.mode = 'slide';
    this.reviveAt = time + 999999;
    this.body.setVelocityX(dir * ENEMY.shellSpeed);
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

  constructor(scene: Phaser.Scene, x: number, y: number, fish: boolean) {
    super(scene, x, y, fish ? 'fish0' : 'buzz0');
    this.fish = fish;
    this.baseX = x;
    this.baseY = y;
    this.body.setAllowGravity(false);
    this.body.setSize(12, 8);
    this.body.setOffset(2, fish ? 4 : 5);
  }

  tick(_time: number, delta: number): void {
    if (this.dead) return;
    this.t += (delta / ENEMY.flyPeriodMs) * Math.PI * 2;
    const speed = this.fish ? 26 : 34;
    this.body.setVelocityX(this.dir * speed);
    if (this.x < this.baseX - 56) this.dir = 1;
    if (this.x > this.baseX + 56) this.dir = -1;
    // servo toward the sine path (keeps the physics body in sync)
    const targetY = this.baseY + Math.sin(this.t) * ENEMY.flyAmplitude * (this.fish ? 0.6 : 1);
    this.body.setVelocityY((targetY - this.y) * 8);
    this.setFlipX(this.dir > 0);
    this.animate(delta, this.fish ? 'fish0' : 'buzz0', this.fish ? 'fish1' : 'buzz1', 140);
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

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'plant0');
    this.outY = y;
    this.hiddenY = y + 26;
    this.stompable = false;
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(11, 20);
    this.body.setOffset(2, 0);
    this.setDepth(3); // behind pipes (depth 5)
    const riseMs = ENEMY.plantCycleMs * 0.2;
    this.riseSpeed = 26 / (riseMs / 1000);
    this.body.reset(x, this.hiddenY);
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
      this.body.setVelocityY(0);
      if (this.phaseT <= 0) {
        // stay hidden while the player stands next to the pipe
        if (Math.abs(player.x - this.x) > 30) {
          this.phase = 'rising';
          this.phaseT = riseMs;
          this.body.setVelocityY(-this.riseSpeed);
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
      this.body.setVelocityY(0);
      this.animate(delta, 'plant0', 'plant1', 220);
      if (this.phaseT <= 0) {
        this.phase = 'sinking';
        this.phaseT = riseMs;
        this.body.setVelocityY(this.riseSpeed);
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

  constructor(scene: Phaser.Scene, x: number, y: number, private lookup: TileLookup) {
    super(scene, x, y, 'spiky0');
    this.stompable = false;
    this.body.setSize(12, 7);
    this.body.setOffset(2, 5);
  }

  tick(_time: number, delta: number): void {
    if (this.dead) return;
    if (this.body.blocked.left) this.dir = 1;
    else if (this.body.blocked.right) this.dir = -1;
    if (this.body.blocked.down) {
      const aheadX = this.x + this.dir * 8;
      if (!this.lookup.solidAtPx(aheadX, this.y + 4)) this.dir = -this.dir;
    }
    this.body.setVelocityX(this.dir * ENEMY.walkSpeed * 0.8);
    this.animate(delta, 'spiky0', 'spiky1');
  }
}

// ---------------------------------------------------------------------------

export class Bullet extends Enemy {
  constructor(scene: Phaser.Scene, x: number, y: number, dir: number) {
    super(scene, x, y, 'bullet');
    this.body.setAllowGravity(false);
    this.body.setSize(14, 6);
    this.body.setOffset(1, 1);
    this.body.setVelocityX(dir * ENEMY.bulletSpeed);
    this.setFlipX(dir > 0);
    this.scoreValue = 200;
    scene.time.delayedCall(9000, () => {
      if (this.active && !this.dead) this.destroy();
    });
  }

  tick(): void {
    // flies straight; nothing to do
  }
}

// ---------------------------------------------------------------------------

export class Boss extends Enemy {
  hp = ENEMY.bossHp;
  private invulnUntil = 0;
  private jumpAt = 0;
  private shootAt = 0;
  private stunnedUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'boss0');
    this.scoreValue = 5000;
    this.body.setSize(24, 17);
    this.body.setOffset(2, 2);
    this.setDepth(9);
  }

  tick(time: number, delta: number, player: Player): void {
    if (this.dead) return;
    if (this.jumpAt === 0) {
      this.jumpAt = time + 2200;
      this.shootAt = time + 1400;
    }
    const stunned = time < this.stunnedUntil;
    if (stunned) {
      this.body.setVelocityX(0);
      return;
    }
    const dir = player.x < this.x ? -1 : 1;
    this.setFlipX(dir > 0);
    this.body.setVelocityX(dir * (this.hp <= 2 ? 44 : 28));
    this.animate(delta, 'boss0', 'boss1', 220);

    if (time > this.jumpAt && this.body.blocked.down) {
      this.jumpAt = time + (this.hp <= 2 ? 1500 : 2400);
      this.body.setVelocityY(-300);
    }
    if (time > this.shootAt) {
      this.shootAt = time + (this.hp <= 2 ? 1700 : 2600);
      this.scene.events.emit('boss-shoot', this.x, this.y - 20, dir);
    }
  }

  /** A stomp or fireball hit. Returns true if the boss died. */
  takeHit(time: number): boolean {
    if (this.dead || time < this.invulnUntil) return false;
    this.hp -= 1;
    this.invulnUntil = time + 700;
    this.stunnedUntil = time + 600;
    audio.sfx('bosshit');
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(120, () => this.clearTint());
    if (this.hp <= 0) {
      audio.sfx('bossdie');
      this.scene.events.emit('boss-dead', this.x, this.y);
      this.knockOut(this.flipX ? -1 : 1);
      return true;
    }
    return false;
  }

  isVulnerableToStomp(time: number): boolean {
    return time >= this.invulnUntil;
  }
}

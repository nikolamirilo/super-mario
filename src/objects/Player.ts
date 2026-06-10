import Phaser from 'phaser';
import { GRAVITY, PHYSICS as P, RULES } from '../config';
import { audio } from '../audio';
import { InputManager } from '../input';
import { PowerState } from '../types';

/**
 * The hero. Implements the full advanced movement set:
 * acceleration/skid, run button, variable jump height, coyote time, jump
 * buffering, wall slide + wall jump, crouching, swim physics, power states
 * (small / big / fire), star invincibility and damage invulnerability.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  power: PowerState = 'small';
  alive = true;
  controlled = true;
  facing: 1 | -1 = 1;
  inWater = false;
  crouching = false;
  /** Ground friction multiplier from the level theme (ice < 1). */
  frictionScale = 1;

  invulnUntil = 0;
  starUntil = 0;
  private coyoteUntil = 0;
  private jumpBufferUntil = 0;
  private jumpCutDone = true;
  private runAnimTimer = 0;
  private runAnimFrame = 0;
  private wasInWater = false;
  private skidding = false;
  private dustTimer = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'h-s-idle');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setDepth(10);
    this.syncBody();
  }

  private prefix(): string {
    return this.power === 'small' ? 'h-s' : this.power === 'big' ? 'h-b' : 'h-f';
  }

  syncBody(): void {
    if (this.power === 'small') {
      this.body.setSize(10, 14);
      this.body.setOffset(3, 2);
    } else if (this.crouching) {
      this.body.setSize(12, 14);
      this.body.setOffset(2, 10);
    } else {
      this.body.setSize(12, 22);
      this.body.setOffset(2, 2);
    }
    this.body.setMaxVelocityY(P.maxFall);
  }

  setPower(p: PowerState, silent = false): void {
    this.power = p;
    this.crouching = this.crouching && p !== 'small';
    this.syncBody();
    this.applyTexture(true);
    if (!silent) {
      this.scene.tweens.add({ targets: this, alpha: 0.3, yoyo: true, repeat: 3, duration: 60 });
    }
  }

  hasStar(time: number): boolean {
    return time < this.starUntil;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil || this.hasStar(time);
  }

  grantStar(time: number): void {
    this.starUntil = time + RULES.starMs;
    audio.tempoScale = 1.3;
  }

  /** Returns true if the hit killed the player. */
  damage(time: number): boolean {
    if (!this.alive || this.isInvulnerable(time)) return false;
    if (this.power === 'fire') {
      this.setPower('big');
      this.invulnUntil = time + RULES.invulnMsAfterHit;
      audio.sfx('powerdown');
      return false;
    }
    if (this.power === 'big') {
      this.setPower('small');
      this.invulnUntil = time + RULES.invulnMsAfterHit;
      audio.sfx('powerdown');
      return false;
    }
    this.kill();
    return true;
  }

  kill(): void {
    if (!this.alive) return;
    this.alive = false;
    this.controlled = false;
    audio.stopMusic();
    audio.sfx('die');
    this.setTexture('h-s-dead');
    this.setFlipX(false);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(true);
    this.body.setVelocity(0, -360);
    this.setDepth(100);
    this.scene.events.emit('player-died');
  }

  bounce(strong: boolean): void {
    this.body.setVelocityY(strong ? -P.stompBounceHeld : -P.stompBounce);
  }

  springLaunch(): void {
    this.body.setVelocityY(-P.springVel);
    this.jumpCutDone = true; // springs are full launches
    audio.sfx('spring');
  }

  update(inp: InputManager, time: number, delta: number): void {
    if (!this.alive) return;
    if (!this.controlled) {
      this.applyTexture(false);
      return;
    }

    const dt = delta / 1000;
    const body = this.body;
    const grounded = body.blocked.down;
    const vx = body.velocity.x;
    const wantLeft = inp.left();
    const wantRight = inp.right();
    const running = inp.runHeld();

    // --- Water state transitions ---
    if (this.inWater !== this.wasInWater) {
      audio.sfx('splash');
      this.scene.events.emit('player-splash', this.x, this.y);
      this.wasInWater = this.inWater;
      this.jumpCutDone = true;
    }
    if (this.inWater) {
      body.setGravityY(-GRAVITY * (1 - P.waterGravityScale));
      body.setMaxVelocityY(P.waterMaxFall);
    } else {
      body.setGravityY(0);
      body.setMaxVelocityY(P.maxFall);
    }

    // --- Crouch ---
    const wantCrouch = inp.down() && this.power !== 'small' && grounded && !this.inWater;
    if (wantCrouch !== this.crouching) {
      this.crouching = wantCrouch;
      this.syncBody();
    }

    // --- Horizontal movement ---
    const maxSpeed = this.inWater ? P.waterMaxMove : running ? P.maxRun : P.maxWalk;
    const accel = (grounded ? P.accelGround * this.frictionScale : P.accelAir);
    const dir = (wantLeft ? -1 : 0) + (wantRight ? 1 : 0);
    this.skidding = false;

    if (dir !== 0 && !this.crouching) {
      this.facing = dir as 1 | -1;
      if (vx * dir < -20 && grounded) {
        // skid: turning against momentum
        this.skidding = true;
        body.setVelocityX(vx + P.skidDecel * this.frictionScale * dir * dt);
        this.dustTimer -= delta;
        if (this.dustTimer <= 0) {
          this.dustTimer = 50;
          this.scene.events.emit('player-dust', this.x, this.y);
        }
      } else {
        body.setVelocityX(Phaser.Math.Clamp(vx + accel * dir * dt, -maxSpeed, maxSpeed));
      }
    } else {
      // decelerate
      const drag = (grounded ? P.dragGround * this.frictionScale : 140) * dt;
      if (Math.abs(vx) <= drag) body.setVelocityX(0);
      else body.setVelocityX(vx - Math.sign(vx) * drag);
    }
    // soft clamp when over max (e.g. released run at speed)
    if (Math.abs(body.velocity.x) > maxSpeed) {
      body.setVelocityX(Phaser.Math.Clamp(
        body.velocity.x - Math.sign(body.velocity.x) * 200 * dt, -P.maxRun, P.maxRun
      ));
    }

    // --- Jumping ---
    // JustDown is consumed on read, so sample it exactly once per frame.
    const jumpPressedNow = inp.jumpPressed();
    if (grounded) this.coyoteUntil = time + P.coyoteMs;
    if (jumpPressedNow) this.jumpBufferUntil = time + P.bufferMs;

    if (this.inWater) {
      if (jumpPressedNow) {
        body.setVelocityY(-P.swimVel);
        audio.sfx('jump');
        this.scene.events.emit('player-bubble', this.x, this.y - 10);
      }
    } else {
      const canJump = grounded || time < this.coyoteUntil;
      if (time < this.jumpBufferUntil && canJump) {
        const speedFactor = Math.min(1, Math.abs(body.velocity.x) / P.maxRun);
        body.setVelocityY(-(P.jumpVel + P.jumpRunBonus * speedFactor));
        this.jumpBufferUntil = 0;
        this.coyoteUntil = 0;
        this.jumpCutDone = false;
        audio.sfx('jump');
      }
      // variable jump height
      if (!this.jumpCutDone && !inp.jumpHeld() && body.velocity.y < -60) {
        body.setVelocityY(body.velocity.y * P.jumpCutFactor);
        this.jumpCutDone = true;
      }
      if (body.velocity.y >= 0) this.jumpCutDone = true;

      // --- Wall slide and wall jump ---
      const pushingWall =
        (body.blocked.left && wantLeft) || (body.blocked.right && wantRight);
      if (!grounded && pushingWall && body.velocity.y > 0) {
        if (body.velocity.y > P.wallSlideMaxFall) body.setVelocityY(P.wallSlideMaxFall);
        this.dustTimer -= delta;
        if (this.dustTimer <= 0) {
          this.dustTimer = 90;
          this.scene.events.emit('player-dust', this.x + (body.blocked.left ? -5 : 5), this.y - 8);
        }
        if (time < this.jumpBufferUntil) {
          const away = body.blocked.left ? 1 : -1;
          body.setVelocity(P.wallJumpVx * away, -P.wallJumpVy);
          this.facing = away as 1 | -1;
          this.jumpBufferUntil = 0;
          this.jumpCutDone = false;
          audio.sfx('jump');
        }
      }
    }

    // --- Star effects ---
    if (this.hasStar(time)) {
      const hue = (time * 0.0012) % 1;
      this.setTint(Phaser.Display.Color.HSLToColor(hue, 1, 0.7).color);
    } else if (this.starUntil > 0) {
      this.starUntil = 0;
      this.clearTint();
      audio.tempoScale = 1;
    }

    // --- Invulnerability flicker ---
    if (time < this.invulnUntil) {
      this.setAlpha(Math.floor(time / 70) % 2 === 0 ? 0.35 : 1);
    } else if (this.alpha !== 1) {
      this.setAlpha(1);
    }

    this.applyTexture(grounded, delta);
  }

  private applyTexture(grounded: boolean, delta = 16): void {
    const pre = this.prefix();
    let key: string;
    if (this.crouching && this.power !== 'small') {
      key = `${pre}-crouch`;
    } else if (!grounded && !this.inWater) {
      key = `${pre}-jump`;
    } else if (Math.abs(this.body.velocity.x) > 12 || (this.inWater && !this.body.blocked.down)) {
      this.runAnimTimer -= delta * Math.max(0.6, Math.abs(this.body.velocity.x) / P.maxWalk);
      if (this.runAnimTimer <= 0) {
        this.runAnimTimer = 90;
        this.runAnimFrame = (this.runAnimFrame + 1) % 2;
      }
      key = this.skidding ? `${pre}-jump` : `${pre}-run${this.runAnimFrame}`;
    } else {
      key = `${pre}-idle`;
    }
    if (this.texture.key !== key) this.setTexture(key);
    this.setFlipX(this.facing < 0);
  }
}

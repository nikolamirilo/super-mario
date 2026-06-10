// The hero: full movement set ported 1:1 from the 2D version (acceleration,
// skid, variable jump, coyote time, jump buffering, wall slide + wall jump,
// crouch, swim, power states, star + damage invulnerability), now driving a
// 3D puppet with procedural animation.

import * as THREE from 'three';
import { PHYSICS as P, RULES } from '../config';
import { audio } from '../audio';
import { InputManager } from '../input';
import { PowerState } from '../types';
import { characterById } from '../characters';
import { saves } from '../save';
import { Entity, GameCtx } from './base';
import { makeHero, partsOf } from '../gfx3d/models';

type Pose = 'idle' | 'run' | 'jump' | 'crouch' | 'swim' | 'dead';

/** Duration of the double-jump somersault. */
const FLIP_MS = 420;

export class Player extends Entity {
  power: PowerState = 'small';
  alive = true;
  controlled = true;
  facing: 1 | -1 = 1;
  inWater = false;
  crouching = false;
  frictionScale = 1;

  invulnUntil = 0;
  starUntil = 0;
  private coyoteUntil = 0;
  private jumpBufferUntil = 0;
  private jumpCutDone = true;
  private airJumpsUsed = 0;
  private flipT = 0;
  private wasInWater = false;
  private skidding = false;
  private dustTimer = 0;
  private runPhase = 0;
  private starHue = 0;

  private aura: THREE.Sprite;
  private character = characterById(saves.get().character);

  constructor(ctx: GameCtx, x: number, y: number) {
    super(ctx, 10, 14, makeHero('small', characterById(saves.get().character)));
    this.body.setFeet(x, y);
    this.body.collideWorldX = true;
    this.body.isPlayer = true;
    this.body.maxVelY = P.maxFall;

    const auraMat = new THREE.SpriteMaterial({
      color: 0xf8d020, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.aura = new THREE.Sprite(auraMat);
    this.aura.scale.setScalar(2.2);
    this.aura.position.y = 0.7;
    this.model.add(this.aura);
    this.syncModel();
  }

  private syncBody(): void {
    if (this.power === 'small') this.body.resize(10, 14);
    else if (this.crouching) this.body.resize(12, 14);
    else this.body.resize(12, 22);
  }

  setPower(p: PowerState, silent = false): void {
    this.power = p;
    this.crouching = this.crouching && p !== 'small';
    this.syncBody();
    this.rebuildModel();
    if (!silent) {
      // brief white blink: hide/show pulse
      let n = 0;
      const blink = (): void => {
        if (n++ >= 7) {
          this.model.visible = true;
          return;
        }
        this.model.visible = !this.model.visible;
        this.ctx.timeline.delayedCall(60, blink);
      };
      blink();
    }
  }

  private rebuildModel(): void {
    const old = this.model;
    const rotY = old.rotation.y;
    this.ctx.root.remove(old);
    this.model = makeHero(this.power, this.character);
    this.model.rotation.y = rotY;
    this.model.add(this.aura);
    this.ctx.root.add(this.model);
    this.syncModel();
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
    this.body.collisions = false;
    this.body.allowGravity = true;
    this.body.vx = 0;
    this.body.vy = -360;
    this.ctx.events.emit('player-died');
  }

  bounce(strong: boolean): void {
    this.body.vy = strong ? -P.stompBounceHeld : -P.stompBounce;
    this.airJumpsUsed = 0; // stomping recharges the double jump
  }

  springLaunch(): void {
    this.body.vy = -P.springVel;
    this.jumpCutDone = true; // springs are full launches
    this.airJumpsUsed = 0;
    audio.sfx('spring');
  }

  update(inp: InputManager, time: number, delta: number): void {
    if (!this.alive) {
      this.animate('dead', time, delta);
      return;
    }
    if (!this.controlled) {
      this.animate(this.poseFor(true), time, delta);
      return;
    }

    const dt = delta / 1000;
    const body = this.body;
    const grounded = body.blocked.down;
    const vx = body.vx;
    const wantLeft = inp.left();
    const wantRight = inp.right();
    const running = inp.runHeld();

    // --- Water state transitions ---
    if (this.inWater !== this.wasInWater) {
      audio.sfx('splash');
      this.ctx.fx.splash(this.x, this.y - 6);
      this.wasInWater = this.inWater;
      this.jumpCutDone = true;
    }
    if (this.inWater) {
      body.gravityScale = P.waterGravityScale;
      body.maxVelY = P.waterMaxFall;
    } else {
      body.gravityScale = 1;
      body.maxVelY = P.maxFall;
    }

    // --- Crouch ---
    const wantCrouch = inp.down() && this.power !== 'small' && grounded && !this.inWater;
    if (wantCrouch !== this.crouching) {
      this.crouching = wantCrouch;
      this.syncBody();
    }

    // --- Horizontal movement ---
    const maxSpeed = this.inWater ? P.waterMaxMove : running ? P.maxRun : P.maxWalk;
    const accel = grounded ? P.accelGround * this.frictionScale : P.accelAir;
    const dir = (wantLeft ? -1 : 0) + (wantRight ? 1 : 0);
    this.skidding = false;

    if (dir !== 0 && !this.crouching) {
      this.facing = dir as 1 | -1;
      if (vx * dir < -20 && grounded) {
        // skid: turning against momentum
        this.skidding = true;
        body.vx = vx + P.skidDecel * this.frictionScale * dir * dt;
        this.dustTimer -= delta;
        if (this.dustTimer <= 0) {
          this.dustTimer = 50;
          this.ctx.fx.dust(this.x, this.y);
        }
      } else {
        body.vx = clamp(vx + accel * dir * dt, -maxSpeed, maxSpeed);
      }
    } else {
      // decelerate
      const drag = (grounded ? P.dragGround * this.frictionScale : 140) * dt;
      if (Math.abs(vx) <= drag) body.vx = 0;
      else body.vx = vx - Math.sign(vx) * drag;
    }
    // soft clamp when over max (e.g. released run at speed)
    if (Math.abs(body.vx) > maxSpeed) {
      body.vx = clamp(body.vx - Math.sign(body.vx) * 200 * dt, -P.maxRun, P.maxRun);
    }

    // --- Jumping ---
    const jumpPressedNow = inp.jumpPressed();
    if (grounded) {
      this.coyoteUntil = time + P.coyoteMs;
      this.airJumpsUsed = 0;
    }
    if (jumpPressedNow) this.jumpBufferUntil = time + P.bufferMs;

    if (this.inWater) {
      this.airJumpsUsed = 0;
      if (jumpPressedNow) {
        body.vy = -P.swimVel;
        audio.sfx('jump');
        this.ctx.fx.bubble(this.x, this.y - 10);
      }
    } else {
      const pushingWall =
        (body.blocked.left && wantLeft) || (body.blocked.right && wantRight);
      const wallSliding = !grounded && pushingWall && body.vy > 0;
      const canJump = grounded || time < this.coyoteUntil;
      if (time < this.jumpBufferUntil && canJump) {
        const speedFactor = Math.min(1, Math.abs(body.vx) / P.maxRun);
        body.vy = -(P.jumpVel + P.jumpRunBonus * speedFactor);
        this.jumpBufferUntil = 0;
        this.coyoteUntil = 0;
        this.jumpCutDone = false;
        audio.sfx('jump');
      } else if (
        // double jump: mid-air, no wall in reach (wall jump takes priority)
        time < this.jumpBufferUntil && !canJump && !wallSliding &&
        this.airJumpsUsed < P.airJumps
      ) {
        this.airJumpsUsed += 1;
        body.vy = -P.doubleJumpVel;
        this.jumpBufferUntil = 0;
        this.jumpCutDone = false;
        this.flipT = FLIP_MS;
        audio.sfx('jump2');
        this.ctx.fx.dust(this.x, this.y - 6, 6);
      }
      // variable jump height
      if (!this.jumpCutDone && !inp.jumpHeld() && body.vy < -60) {
        body.vy *= P.jumpCutFactor;
        this.jumpCutDone = true;
      }
      if (body.vy >= 0) this.jumpCutDone = true;

      // --- Wall slide and wall jump ---
      if (wallSliding) {
        if (body.vy > P.wallSlideMaxFall) body.vy = P.wallSlideMaxFall;
        this.dustTimer -= delta;
        if (this.dustTimer <= 0) {
          this.dustTimer = 90;
          this.ctx.fx.dust(this.x + (body.blocked.left ? -5 : 5), this.y - 8);
        }
        if (time < this.jumpBufferUntil) {
          const away = body.blocked.left ? 1 : -1;
          body.vx = P.wallJumpVx * away;
          body.vy = -P.wallJumpVy;
          this.facing = away as 1 | -1;
          this.jumpBufferUntil = 0;
          this.jumpCutDone = false;
          this.airJumpsUsed = 0; // wall contact recharges the double jump
          audio.sfx('jump');
        }
      }
    }

    // --- Star aura ---
    const auraMat = this.aura.material as THREE.SpriteMaterial;
    if (this.hasStar(time)) {
      this.starHue = (time * 0.0012) % 1;
      auraMat.color.setHSL(this.starHue, 1, 0.7);
      auraMat.opacity = 0.4 + 0.15 * Math.sin(time * 0.02);
      if (Math.random() < 0.5) this.ctx.fx.starTrail(this.x, this.y - 8);
    } else if (this.starUntil > 0) {
      this.starUntil = 0;
      auraMat.opacity = 0;
      audio.tempoScale = 1;
    }

    // --- Invulnerability flicker ---
    if (time < this.invulnUntil) {
      this.model.visible = Math.floor(time / 70) % 2 !== 0;
    } else if (!this.model.visible) {
      this.model.visible = true;
    }

    this.animate(this.poseFor(grounded), time, delta);
  }

  private poseFor(grounded: boolean): Pose {
    if (!this.alive) return 'dead';
    if (this.crouching && this.power !== 'small') return 'crouch';
    if (this.inWater && !this.body.blocked.down) return 'swim';
    if (!grounded) return 'jump';
    if (Math.abs(this.body.vx) > 12) return 'run';
    return 'idle';
  }

  /** Procedural puppet animation. */
  private animate(pose: Pose, time: number, delta: number): void {
    const parts = partsOf(this.model);
    const body = parts.body as THREE.Group;
    const flip = parts.flip as THREE.Group;
    const legL = parts.legL as THREE.Group;
    const legR = parts.legR as THREE.Group;
    const armL = parts.armL as THREE.Group;
    const armR = parts.armR as THREE.Group;
    const head = parts.head as THREE.Group;
    const pivot = (this.model.userData.flipPivot as number) ?? 0.65;

    // double-jump somersault (spins around the body center)
    if (this.flipT > 0 && pose === 'jump') {
      this.flipT = Math.max(0, this.flipT - delta);
      const progress = 1 - this.flipT / FLIP_MS;
      flip.rotation.z = -this.facing * progress * Math.PI * 2;
    } else {
      this.flipT = 0;
      flip.rotation.z = 0;
    }
    flip.position.y = pivot;

    if (pose === 'dead') {
      // knocked onto his back, slowly spinning as he flies off
      body.rotation.x = Math.max(body.rotation.x - delta * 0.005, -1.35);
      this.model.rotation.y += delta * 0.006;
      legL.rotation.x = 0.8;
      legR.rotation.x = 0.5;
      armL.rotation.x = -2.4;
      armR.rotation.x = -2.4;
      return;
    }

    // propeller hat spins, faster with speed
    const hatSpin = parts.hatSpin as THREE.Object3D | undefined;
    if (hatSpin) {
      hatSpin.rotation.y += delta * (0.006 + Math.abs(this.body.vx) * 0.00012);
    }

    // facing: lean toward the camera a touch for readability
    const targetY = this.facing * 0.62;
    this.model.rotation.y += (targetY - this.model.rotation.y) * 0.25;

    body.rotation.z = 0;
    body.rotation.x = 0;
    body.position.y = -pivot;
    body.scale.y += (1 - body.scale.y) * 0.3;

    if (pose === 'run') {
      this.runPhase += delta * 0.012 * Math.max(0.6, Math.abs(this.body.vx) / P.maxWalk);
      const s = Math.sin(this.runPhase * Math.PI * 2);
      legL.rotation.x = s * 0.95;
      legR.rotation.x = -s * 0.95;
      armL.rotation.x = -s * 0.8;
      armR.rotation.x = s * 0.8;
      body.position.y = -pivot + Math.abs(Math.cos(this.runPhase * Math.PI * 2)) * 0.05;
      body.rotation.z = this.skidding ? this.facing * 0.3 : 0;
      head.rotation.x = 0;
      if (this.skidding) {
        legL.rotation.x = 0.7;
        legR.rotation.x = -0.4;
        armL.rotation.x = -1.2;
        armR.rotation.x = -1.2;
      }
    } else if (pose === 'jump') {
      const rising = this.body.vy < -40;
      legL.rotation.x = rising ? 0.9 : 0.4;
      legR.rotation.x = rising ? -0.35 : 0.15;
      armL.rotation.x = rising ? -2.6 : -1.2;
      armR.rotation.x = rising ? 0.7 : -1.0;
      head.rotation.x = -0.08;
    } else if (pose === 'swim') {
      const s = Math.sin(time * 0.009);
      legL.rotation.x = s * 0.5 + 0.3;
      legR.rotation.x = -s * 0.5 + 0.3;
      armL.rotation.x = -1.4 + s * 0.5;
      armR.rotation.x = -1.4 - s * 0.5;
      body.rotation.x = 0.25;
    } else if (pose === 'crouch') {
      body.scale.y = 0.62;
      legL.rotation.x = 0;
      legR.rotation.x = 0;
      armL.rotation.x = -0.3;
      armR.rotation.x = -0.3;
    } else {
      // idle: subtle breathing
      const s = Math.sin(time * 0.0035);
      legL.rotation.x = 0;
      legR.rotation.x = 0;
      armL.rotation.x = s * 0.08;
      armR.rotation.x = -s * 0.08;
      body.scale.y = 1 + s * 0.012;
      head.rotation.x = s * 0.04;
    }
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

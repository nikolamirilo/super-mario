// Player fireballs, boss bolts and rotating firebars.

import * as THREE from 'three';
import { placePx } from '../gfx3d/common';
import { makeBossBallMesh, makeFireballMesh, makeFireOrb } from '../gfx3d/models';
import { Entity, GameCtx } from './base';

/** Player fireball: bounces along the ground, kills most enemies. */
export class Fireball extends Entity {
  popped = false;

  constructor(ctx: GameCtx, x: number, y: number, dir: number) {
    super(ctx, 6, 6, makeFireballMesh());
    this.body.setFeet(x, y + 3);
    this.body.vx = dir * 235;
    this.body.vy = 60;
    this.body.bounceY = 0.55;
    this.body.collideOneways = false;
    ctx.timeline.delayedCall(2600, () => {
      if (this.active) this.pop();
    });
  }

  tick(_time: number, delta: number): void {
    this.model.rotation.z -= delta * 0.02;
    // keep the bounce lively
    if (this.body.blocked.down && Math.abs(this.body.vy) < 40) {
      this.body.vy = -170;
    }
    if (this.body.blocked.left || this.body.blocked.right) this.pop();
  }

  pop(): void {
    if (this.popped) return;
    this.popped = true;
    this.ctx.fx.pop(this.x, this.y - 3);
    this.destroy();
  }
}

/** Boss projectile: a slow magic bolt lobbed at the player. */
export class BossBall extends Entity {
  constructor(ctx: GameCtx, x: number, y: number, dir: number) {
    super(ctx, 8, 8, makeBossBallMesh());
    this.body.setFeet(x, y + 4);
    this.body.allowGravity = false;
    this.body.collisions = false;
    this.body.vx = dir * 110;
    ctx.timeline.delayedCall(4000, () => {
      if (this.active) this.destroy();
    });
  }

  tick(_time: number, delta: number): void {
    this.model.rotation.z += delta * 0.015;
    this.model.rotation.y += delta * 0.01;
  }
}

/** Rotating chain of fire around an anchor block (castle hazard). */
export class Firebar {
  private orbs: THREE.Group[] = [];
  private angle: number;
  private positions: { x: number; y: number }[] = [];

  constructor(
    private ctx: GameCtx,
    public cx: number,
    public cy: number,
    count = 5,
    private speed = 0.0022
  ) {
    this.angle = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const orb = makeFireOrb();
      ctx.root.add(orb);
      this.orbs.push(orb);
      this.positions.push({ x: cx, y: cy });
    }
  }

  update(_time: number, delta: number): void {
    this.angle += delta * this.speed;
    this.orbs.forEach((orb, i) => {
      const r = 10 + i * 11;
      const x = this.cx + Math.cos(this.angle) * r;
      const y = this.cy + Math.sin(this.angle) * r;
      this.positions[i].x = x;
      this.positions[i].y = y;
      placePx(orb, x, y, 0);
    });
    if (Math.random() < 0.3) {
      const tip = this.positions[this.positions.length - 1];
      this.ctx.fx.starTrail(tip.x, tip.y);
    }
  }

  /** Circle collision against the player body (rect in px). */
  hits(pxLeft: number, pyTop: number, pw: number, ph: number): boolean {
    for (const b of this.positions) {
      const cx = Math.max(pxLeft, Math.min(b.x, pxLeft + pw));
      const cy = Math.max(pyTop, Math.min(b.y, pyTop + ph));
      const dx = b.x - cx;
      const dy = b.y - cy;
      if (dx * dx + dy * dy < 16) return true;
    }
    return false;
  }

  destroy(): void {
    for (const orb of this.orbs) this.ctx.root.remove(orb);
    this.orbs = [];
  }
}

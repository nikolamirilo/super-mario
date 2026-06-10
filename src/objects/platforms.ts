// Moving and falling platforms. Both are one-way solids the player can ride.

import * as THREE from 'three';
import { SolidBox } from '../engine/physics';
import { box, shade } from '../gfx3d/common';
import { Entity, GameCtx } from './base';

function platformModel(tiles: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const plate = box(tiles, 0.42, 1.7, color, { y: -0.21 });
  const trim = box(tiles + 0.06, 0.1, 1.74, shade(color, 0.3), { y: -0.05 });
  g.add(plate, trim);
  for (let i = 0; i < tiles; i++) {
    g.add(box(0.1, 0.3, 1.6, shade(color, -0.28), { x: -tiles / 2 + 0.5 + i, y: -0.28 }));
  }
  return g;
}

/** Platform that patrols horizontally or vertically. */
export class MovingPlatform extends Entity {
  deltaX = 0;
  deltaY = 0;
  boxRef: SolidBox;
  private min: number;
  private max: number;
  private dir = 1;
  private speed = 38;

  constructor(ctx: GameCtx, x: number, y: number, private axis: 'x' | 'y', range = 48) {
    // body is unused for physics; the SolidBox is the collider (48x8 px)
    super(ctx, 48, 8, platformModel(3, 0x9a6a40));
    this.body.enable = false;
    this.min = (axis === 'x' ? x : y) - range;
    this.max = (axis === 'x' ? x : y) + range;
    this.boxRef = ctx.physics.addBox(new SolidBox(x - 24, y - 4, 48, 8, 'oneway', this));
    this.boxRef.playerOnly = true;
    this.syncBoxModel();
  }

  tick(delta: number): void {
    const dt = delta / 1000;
    const cx = this.boxRef.x + 24;
    const cy = this.boxRef.y + 4;
    const pos = this.axis === 'x' ? cx : cy;
    if (pos >= this.max) this.dir = -1;
    else if (pos <= this.min) this.dir = 1;
    const move = this.speed * this.dir * dt;
    const nx = this.axis === 'x' ? cx + move : cx;
    const ny = this.axis === 'y' ? cy + move : cy;
    this.deltaX = nx - cx;
    this.deltaY = ny - cy;
    this.boxRef.moveTo(nx - 24, ny - 4);
    this.syncBoxModel();
  }

  private syncBoxModel(): void {
    this.model.position.set((this.boxRef.x + 24) / 16, -(this.boxRef.y) / 16, 0);
  }

  destroy(): void {
    this.ctx.physics.removeBox(this.boxRef);
    super.destroy();
  }
}

/** Platform that shakes and falls shortly after being stepped on. */
export class FallingPlatform extends Entity {
  boxRef: SolidBox;
  private homeX: number;
  private homeY: number;
  private phase: 'idle' | 'shaking' | 'falling' | 'respawning' = 'idle';
  private shakeT = 0;
  private fallVy = 0;

  constructor(ctx: GameCtx, x: number, y: number) {
    super(ctx, 32, 8, platformModel(2, 0x8a5c50));
    this.body.enable = false;
    this.homeX = x;
    this.homeY = y;
    this.boxRef = ctx.physics.addBox(new SolidBox(x - 16, y - 4, 32, 8, 'oneway', this));
    this.boxRef.playerOnly = true;
    this.syncBoxModel();
  }

  trigger(): void {
    if (this.phase !== 'idle') return;
    this.phase = 'shaking';
    this.shakeT = 630;
  }

  tick(delta: number): void {
    const dt = delta / 1000;
    if (this.phase === 'shaking') {
      this.shakeT -= delta;
      this.model.position.x = (this.boxRef.x + 16) / 16 + Math.sin(this.shakeT * 0.09) * 0.09;
      if (this.shakeT <= 0) {
        this.phase = 'falling';
        this.fallVy = 0;
        this.ctx.timeline.delayedCall(2600, () => this.reset());
      }
      return;
    }
    if (this.phase === 'falling') {
      this.fallVy = Math.min(this.fallVy + 1100 * dt, 360);
      this.boxRef.moveTo(this.boxRef.x, this.boxRef.y + this.fallVy * dt);
      this.syncBoxModel();
      return;
    }
    if (this.phase === 'respawning') {
      this.model.scale.y += (1 - this.model.scale.y) * 0.2;
      if (this.model.scale.y > 0.97) {
        this.model.scale.y = 1;
        this.phase = 'idle';
      }
    }
  }

  private reset(): void {
    if (!this.active) return;
    this.boxRef.moveTo(this.homeX - 16, this.homeY - 4);
    this.boxRef.syncPrev();
    this.syncBoxModel();
    this.model.scale.y = 0.01;
    this.phase = 'respawning';
  }

  private syncBoxModel(): void {
    this.model.position.set((this.boxRef.x + 16) / 16, -(this.boxRef.y) / 16, 0);
  }

  destroy(): void {
    this.ctx.physics.removeBox(this.boxRef);
    super.destroy();
  }
}

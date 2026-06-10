// Power-ups, springs and checkpoints.

import * as THREE from 'three';
import { SolidBox } from '../engine/physics';
import { Entity, GameCtx } from './base';
import { makeCheckpoint, makeFlower, makeShroom, makeSpring, makeStarItem, partsOf } from '../gfx3d/models';

export type PowerItemKind = 'shroom' | 'flower' | 'star' | 'oneup';

function modelFor(kind: PowerItemKind): THREE.Group {
  switch (kind) {
    case 'shroom': return makeShroom(false);
    case 'oneup': return makeShroom(true);
    case 'flower': return makeFlower();
    case 'star': return makeStarItem();
  }
}

/** Power-ups that emerge from question blocks. */
export class PowerItem extends Entity {
  kind: PowerItemKind;
  live = false;
  private dir = 1;

  constructor(ctx: GameCtx, x: number, y: number, kind: PowerItemKind) {
    super(ctx, 12, 13, modelFor(kind));
    this.kind = kind;
    this.body.setFeet(x, y);
    this.body.enable = false;
    this.zOffset = -0.2; // emerges slightly behind the block face
    this.syncModel();
    // rise out of the block, then activate
    const startY = y;
    ctx.timeline.tween({
      duration: 650,
      onUpdate: (t) => {
        this.body.setFeet(x, startY - 16 * t);
      },
      onComplete: () => this.activate()
    });
  }

  private activate(): void {
    this.live = true;
    this.zOffset = 0;
    this.body.enable = true;
    if (this.kind === 'flower') {
      this.body.allowGravity = false;
    } else if (this.kind === 'star') {
      this.body.vx = 85 * this.dir;
      this.body.bounceY = 1;
    } else {
      this.body.vx = 55 * this.dir;
    }
  }

  tick(time: number, delta: number): void {
    if (!this.live) return;
    if (this.kind === 'shroom' || this.kind === 'oneup') {
      if (this.body.blocked.left) this.dir = 1;
      else if (this.body.blocked.right) this.dir = -1;
      this.body.vx = 55 * this.dir;
      this.model.rotation.z = Math.sin(time * 0.012) * 0.07;
    } else if (this.kind === 'star') {
      if (this.body.blocked.left) this.dir = 1;
      else if (this.body.blocked.right) this.dir = -1;
      this.body.vx = 85 * this.dir;
      if (this.body.blocked.down) this.body.vy = -240;
      const spin = partsOf(this.model).spin as THREE.Group;
      spin.rotation.y += delta * 0.008;
      if (Math.random() < 0.35) this.ctx.fx.starTrail(this.x, this.y - 6);
    } else {
      // flower sways gently
      const headG = partsOf(this.model).headG as THREE.Group;
      headG.rotation.z = Math.sin(time * 0.004) * 0.15;
    }
  }
}

/** Bouncy spring. */
export class Spring extends Entity {
  box: SolidBox;
  private compressT = 0;

  constructor(ctx: GameCtx, x: number, y: number) {
    super(ctx, 14, 10, makeSpring());
    this.body.setFeet(x, y);
    this.body.enable = false; // static; physics goes through the SolidBox
    this.box = ctx.physics.addBox(new SolidBox(x - 7, y - 10, 14, 10, 'solid', this));
    this.box.playerOnly = true;
    this.syncModel();
  }

  compress(): void {
    this.compressT = 140;
  }

  tick(delta: number): void {
    const parts = partsOf(this.model);
    const top = parts.top as THREE.Group;
    const coil = parts.coil as THREE.Group;
    if (this.compressT > 0) {
      this.compressT -= delta;
      top.position.y = -0.3;
      coil.scale.y = 0.55;
    } else {
      top.position.y += (0 - top.position.y) * 0.3;
      coil.scale.y += (1 - coil.scale.y) * 0.3;
    }
  }

  destroy(): void {
    this.ctx.physics.removeBox(this.box);
    super.destroy();
  }
}

/** Mid-level checkpoint flag. */
export class Checkpoint extends Entity {
  activated = false;

  constructor(ctx: GameCtx, x: number, y: number) {
    super(ctx, 12, 30, makeCheckpoint());
    this.body.setFeet(x, y);
    this.body.enable = false; // overlap probe only
    this.zOffset = -0.5;
    this.syncModel();
  }

  activate(): void {
    if (this.activated) return;
    this.activated = true;
    const flag = partsOf(this.model).flag as THREE.Mesh;
    flag.material = flagActiveMat();
    this.ctx.fx.sparks(this.x, this.y - 24, 8);
  }
}

let activeMat: THREE.MeshLambertMaterial | null = null;

function flagActiveMat(): THREE.MeshLambertMaterial {
  if (!activeMat) {
    activeMat = new THREE.MeshLambertMaterial({ color: 0xe03028, side: THREE.DoubleSide });
  }
  return activeMat;
}

// Instanced particle system: dust, sparks, debris, pops, bubbles, fireworks.
// One pool with normal (lit) cubes and one with additive glow quads.

import * as THREE from 'three';
import { px } from './common';

interface Particle {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
  color: THREE.Color;
  spin: number;
  rot: number;
}

export interface SpawnOpts {
  /** Gameplay px coords. */
  x: number;
  y: number;
  z?: number;
  count: number;
  /** Speed range in px/s. */
  speedMin: number;
  speedMax: number;
  /** Base direction in radians (0 = right, -PI/2 = up); undefined = all directions. */
  angle?: number;
  /** Cone half-width around angle (radians). */
  spread?: number;
  gravity?: number; // px/s^2, positive = down
  lifeMs?: number;
  colors: number[];
  scaleStart?: number;
  scaleEnd?: number;
}

const dummy = new THREE.Object3D();

class Pool {
  mesh: THREE.InstancedMesh;
  parts: Particle[] = [];

  constructor(scene: THREE.Scene, max: number, additive: boolean) {
    const geo = additive
      ? new THREE.PlaneGeometry(0.16, 0.16)
      : new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const mat = additive
      ? new THREE.MeshBasicMaterial({
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      : new THREE.MeshBasicMaterial({});
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    scene.add(this.mesh);
    for (let i = 0; i < max; i++) {
      this.parts.push({
        alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0,
        life: 0, maxLife: 1, scaleStart: 1, scaleEnd: 0,
        color: new THREE.Color(), spin: 0, rot: 0
      });
    }
  }

  spawn(o: SpawnOpts): void {
    let spawned = 0;
    for (const p of this.parts) {
      if (spawned >= o.count) break;
      if (p.alive) continue;
      spawned++;
      p.alive = true;
      p.x = o.x;
      p.y = o.y;
      p.z = (o.z ?? 0) + (Math.random() - 0.5) * 6;
      const speed = o.speedMin + Math.random() * (o.speedMax - o.speedMin);
      let a: number;
      if (o.angle !== undefined) {
        const spread = o.spread ?? 0.6;
        a = o.angle + (Math.random() - 0.5) * 2 * spread;
      } else {
        a = Math.random() * Math.PI * 2;
      }
      p.vx = Math.cos(a) * speed;
      p.vy = Math.sin(a) * speed;
      p.vz = (Math.random() - 0.5) * speed * 0.5;
      p.gravity = o.gravity ?? 0;
      p.maxLife = o.lifeMs ?? 400;
      p.life = p.maxLife;
      p.scaleStart = o.scaleStart ?? 1;
      p.scaleEnd = o.scaleEnd ?? 0;
      p.color.setHex(o.colors[Math.floor(Math.random() * o.colors.length)]);
      p.spin = (Math.random() - 0.5) * 10;
      p.rot = Math.random() * Math.PI;
    }
  }

  update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    let count = 0;
    for (const p of this.parts) {
      if (!p.alive) continue;
      p.life -= deltaMs;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      const t = 1 - p.life / p.maxLife;
      const s = p.scaleStart + (p.scaleEnd - p.scaleStart) * t;
      dummy.position.set(px(p.x), -px(p.y), px(p.z));
      dummy.rotation.set(p.rot, p.rot * 0.7, p.rot * 1.3);
      dummy.scale.setScalar(Math.max(0.001, s));
      dummy.updateMatrix();
      this.mesh.setMatrixAt(count, dummy.matrix);
      this.mesh.setColorAt(count, p.color);
      count++;
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

/** High-level effects facade used by the game scene. */
export class Effects {
  private lit: Pool;
  private glow: Pool;

  constructor(private scene: THREE.Scene) {
    this.lit = new Pool(scene, 224, false);
    this.glow = new Pool(scene, 160, true);
  }

  update(deltaMs: number): void {
    this.lit.update(deltaMs);
    this.glow.update(deltaMs);
  }

  dispose(): void {
    this.lit.dispose(this.scene);
    this.glow.dispose(this.scene);
  }

  dust(x: number, y: number, n = 3): void {
    this.lit.spawn({
      x, y, count: n, speedMin: 8, speedMax: 45, angle: -Math.PI / 2, spread: 1.4,
      gravity: 150, lifeMs: 300, colors: [0xd8d8c8, 0xc8c8b8], scaleStart: 0.8
    });
  }

  sparks(x: number, y: number, n = 6): void {
    this.glow.spawn({
      x, y, count: n, speedMin: 30, speedMax: 90, gravity: 60, lifeMs: 420,
      colors: [0xf8d020, 0xfff8d0], scaleStart: 1.1
    });
  }

  debris(x: number, y: number, n = 6): void {
    this.lit.spawn({
      x, y, count: n, speedMin: 80, speedMax: 160, angle: -Math.PI / 2, spread: 1.1,
      gravity: 600, lifeMs: 800, colors: [0xb06a3c, 0x8a5028, 0x6a3c1c], scaleStart: 1.2, scaleEnd: 0.4
    });
  }

  pop(x: number, y: number, n = 5): void {
    this.glow.spawn({
      x, y, count: n, speedMin: 40, speedMax: 120, lifeMs: 350,
      colors: [0xe84818, 0xf8a020, 0xb060ff], scaleStart: 1.2
    });
  }

  splash(x: number, y: number): void {
    this.lit.spawn({
      x, y, count: 10, speedMin: 30, speedMax: 110, angle: -Math.PI / 2, spread: 0.9,
      gravity: 320, lifeMs: 500, colors: [0xa8d8ff, 0xd8f0ff, 0x68a8e8], scaleStart: 0.9
    });
  }

  bubble(x: number, y: number): void {
    this.glow.spawn({
      x, y, count: 1, speedMin: 18, speedMax: 30, angle: -Math.PI / 2, spread: 0.2,
      gravity: -18, lifeMs: 950, colors: [0xa8d8ff], scaleStart: 0.5, scaleEnd: 0.9
    });
  }

  fireworks(x: number, y: number): void {
    this.glow.spawn({
      x, y, count: 16, speedMin: 60, speedMax: 150, gravity: 90, lifeMs: 700,
      colors: [0xf8d020, 0xe84838, 0x58f868, 0x68a8f8, 0xffffff], scaleStart: 1.3
    });
  }

  starTrail(x: number, y: number): void {
    this.glow.spawn({
      x, y, count: 1, speedMin: 4, speedMax: 14, lifeMs: 380,
      colors: [0xf8d020, 0xf86028, 0x58f868, 0x68a8f8], scaleStart: 0.9
    });
  }
}

// Static level geometry: parses the ASCII map and produces merged meshes for
// terrain, pipes, platforms, hazards and themed surface decorations.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TILE } from '../config';
import { ThemeDef, ThemeKey } from '../levels';
import { rng, shade } from './common';

const GROUND_DEPTH = 3.4;
const SLAB_DEPTH = 1.5;

/** Append a colored box to a geometry batch. */
function pushBox(
  batch: THREE.BufferGeometry[],
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  color: number
): void {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(cx, cy, cz);
  colorize(g, color);
  batch.push(g);
}

function pushCone(
  batch: THREE.BufferGeometry[],
  cx: number,
  cy: number,
  cz: number,
  r: number,
  h: number,
  color: number,
  upsideDown = false
): void {
  const g = new THREE.ConeGeometry(r, h, 8);
  if (upsideDown) g.rotateX(Math.PI);
  g.translate(cx, cy, cz);
  colorize(g, color);
  batch.push(g);
}

function pushSphere(
  batch: THREE.BufferGeometry[],
  cx: number,
  cy: number,
  cz: number,
  r: number,
  color: number,
  sy = 1
): void {
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.scale(1, sy, 1);
  g.translate(cx, cy, cz);
  colorize(g, color);
  batch.push(g);
}

function pushCyl(
  batch: THREE.BufferGeometry[],
  cx: number,
  cy: number,
  cz: number,
  rT: number,
  rB: number,
  h: number,
  color: number
): void {
  const g = new THREE.CylinderGeometry(rT, rB, h, 16);
  g.translate(cx, cy, cz);
  colorize(g, color);
  batch.push(g);
}

function colorize(g: THREE.BufferGeometry, color: number): void {
  const c = new THREE.Color(color);
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Tile center in world units. */
const wx = (c: number): number => c + 0.5;
const wy = (r: number): number => -(r + 0.5);

export class LevelGeometry {
  private lit: THREE.BufferGeometry[] = [];
  private meshes: THREE.Mesh[] = [];
  private lavaMat: THREE.MeshBasicMaterial | null = null;
  private lavaBodyMat: THREE.MeshBasicMaterial | null = null;

  constructor(
    private scene: THREE.Scene,
    private theme: ThemeDef,
    private themeKey: ThemeKey,
    private seed: number
  ) {}

  /** Build every static visual from the map. */
  build(map: string[]): void {
    const rows = map.length;
    const cols = map[0].length;
    const r = rng(this.seed * 977 + 13);
    const g = this.theme.ground;

    const at = (rr: number, cc: number): string =>
      rr >= 0 && rr < rows && cc >= 0 && cc < cols ? map[rr][cc] : ' ';

    for (let row = 0; row < rows; row++) {
      let col = 0;
      while (col < cols) {
        const ch = map[row][col];
        switch (ch) {
          case 'X': {
            let len = 1;
            while (col + len < cols && map[row][col + len] === 'X') len++;
            const jitter = (r() - 0.5) * 0.08;
            const base = shade(g.base, jitter);
            // body
            pushBox(this.lit, col + len / 2, wy(row), -(GROUND_DEPTH / 2 - 0.5),
              len, 1, GROUND_DEPTH, base);
            // top cap (only where the tile above is open)
            for (let k = 0; k < len; k++) {
              if (at(row - 1, col + k) === 'X') continue;
              pushBox(this.lit, wx(col + k), -row + 0.045, -(GROUND_DEPTH / 2 - 0.5),
                1.001, 0.16, GROUND_DEPTH + 0.02, shade(g.light, jitter));
              this.decorate(r, col + k, row);
            }
            // darker underside strip when floating
            for (let k = 0; k < len; k++) {
              if (at(row + 1, col + k) !== ' ') continue;
              pushBox(this.lit, wx(col + k), -row - 0.96, 0, 1.001, 0.1, GROUND_DEPTH * 0.6, shade(g.dark, -0.15));
            }
            col += len;
            continue;
          }
          case '#': {
            let len = 1;
            while (col + len < cols && map[row][col + len] === '#') len++;
            const c0 = 0x585868;
            pushBox(this.lit, col + len / 2, wy(row), 0, len, 1, SLAB_DEPTH, c0);
            pushBox(this.lit, col + len / 2, -row + 0.03, 0, len + 0.02, 0.12, SLAB_DEPTH + 0.02, shade(c0, 0.22));
            for (let k = 0; k < len; k++) {
              pushSphere(this.lit, wx(col + k) - 0.32, wy(row) + 0.32, SLAB_DEPTH / 2, 0.045, shade(c0, 0.35));
              pushSphere(this.lit, wx(col + k) + 0.32, wy(row) - 0.32, SLAB_DEPTH / 2, 0.045, shade(c0, 0.35));
            }
            col += len;
            continue;
          }
          case 'I': {
            let len = 1;
            while (col + len < cols && map[row][col + len] === 'I') len++;
            // ice gets its own translucent mesh (not merged with the lit batch)
            const geo = new THREE.BoxGeometry(len * 0.998, 0.998, SLAB_DEPTH);
            geo.translate(col + len / 2, wy(row), 0);
            const iceMat = new THREE.MeshPhongMaterial({
              color: 0x9cd2ee, shininess: 90, specular: 0xffffff,
              transparent: true, opacity: 0.86
            });
            const ice = new THREE.Mesh(geo, iceMat);
            ice.castShadow = true;
            ice.receiveShadow = true;
            this.scene.add(ice);
            this.meshes.push(ice);
            col += len;
            continue;
          }
          case '-': {
            let len = 1;
            while (col + len < cols && map[row][col + len] === '-') len++;
            const plank = shade(g.base, 0.18);
            pushBox(this.lit, col + len / 2, -row - 0.14, 0, len, 0.26, 1.6, plank);
            pushBox(this.lit, col + len / 2, -row - 0.05, 0, len + 0.04, 0.08, 1.64, shade(plank, 0.25));
            for (let k = 0; k < len; k++) {
              pushBox(this.lit, wx(col + k), -row - 0.34, 0, 0.12, 0.18, 1.5, shade(plank, -0.3));
            }
            col += len;
            continue;
          }
          case '^': {
            const mcol = 0xb8b8c8;
            pushBox(this.lit, wx(col), -row - 0.92, 0, 1, 0.16, 1.3, 0x70707e);
            pushCone(this.lit, wx(col) - 0.25, -row - 0.55, 0.3, 0.16, 0.6, mcol);
            pushCone(this.lit, wx(col) + 0.25, -row - 0.55, 0.3, 0.16, 0.6, mcol);
            pushCone(this.lit, wx(col) - 0.25, -row - 0.55, -0.3, 0.16, 0.6, mcol);
            pushCone(this.lit, wx(col) + 0.25, -row - 0.55, -0.3, 0.16, 0.6, mcol);
            break;
          }
          case 'L': {
            let len = 1;
            while (col + len < cols && map[row][col + len] === 'L') len++;
            if (!this.lavaMat) {
              this.lavaMat = new THREE.MeshBasicMaterial({ color: 0xf86028 });
            }
            const geo = new THREE.BoxGeometry(len, 0.55, GROUND_DEPTH);
            geo.translate(col + len / 2, -row - 0.28, -(GROUND_DEPTH / 2 - 0.5));
            const lava = new THREE.Mesh(geo, this.lavaMat);
            this.scene.add(lava);
            this.meshes.push(lava);
            col += len;
            continue;
          }
          case 'l': {
            let len = 1;
            while (col + len < cols && map[row][col + len] === 'l') len++;
            if (!this.lavaBodyMat) {
              this.lavaBodyMat = new THREE.MeshBasicMaterial({ color: 0xc03818 });
            }
            const geo = new THREE.BoxGeometry(len, 1, GROUND_DEPTH);
            geo.translate(col + len / 2, wy(row), -(GROUND_DEPTH / 2 - 0.5));
            const lava = new THREE.Mesh(geo, this.lavaBodyMat);
            this.scene.add(lava);
            this.meshes.push(lava);
            col += len;
            continue;
          }
          case '(':
          case 'W': {
            // pipe: measure body height below the 2-tile-wide head
            let h = 1;
            while (at(row + h, col) === '[') h++;
            this.buildPipe(col, row, h, ch === 'W');
            break;
          }
          case 'r': {
            const c0 = 0x3c3c48;
            pushBox(this.lit, wx(col), wy(row), 0, 1, 1, 1, c0);
            pushBox(this.lit, wx(col), wy(row), 0.51, 0.5, 0.5, 0.02, shade(0xf86028, -0.1));
            break;
          }
          default:
            break;
        }
        col++;
      }
    }

    // merge the big lit batch into one draw call
    if (this.lit.length > 0) {
      const merged = mergeGeometries(this.lit, false);
      for (const b of this.lit) b.dispose();
      this.lit = [];
      if (merged) {
        const m = new THREE.Mesh(
          merged,
          new THREE.MeshLambertMaterial({ vertexColors: true })
        );
        m.castShadow = true;
        m.receiveShadow = true;
        this.scene.add(m);
        this.meshes.push(m);
      }
    }
  }

  /** Big green cylinder pipe with lip; warp pipes look identical (secret!). */
  private buildPipe(col: number, row: number, bodyTiles: number, _warp: boolean): void {
    const batch: THREE.BufferGeometry[] = [];
    const cx = col + 1; // pipes are 2 tiles wide, center between them
    const topY = -row;
    const h = bodyTiles + 0.999;
    const green = this.themeKey === 'desert' ? 0x2c9430 : 0x38b040;
    pushCyl(batch, cx, topY - 0.5 - (h - 1) / 2, 0, 0.82, 0.86, h - 0.55, shade(green, -0.04));
    pushCyl(batch, cx, topY - 0.4, 0, 0.95, 0.95, 0.8, green);
    pushCyl(batch, cx, topY - 0.06, 0, 0.97, 0.97, 0.12, shade(green, 0.25));
    const merged = mergeGeometries(batch, false);
    for (const b of batch) b.dispose();
    if (!merged) return;
    const m = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = true;
    m.receiveShadow = true;
    this.scene.add(m);
    this.meshes.push(m);
  }

  /** Sprinkle small theme decorations on open ground tops. */
  private decorate(r: () => number, col: number, row: number): void {
    const roll = r();
    const x = wx(col) + (r() - 0.5) * 0.5;
    const z = (r() - 0.5) * 1.6;
    const y = -row + 0.12;
    switch (this.themeKey) {
      case 'grass':
      case 'night':
        if (roll < 0.16) {
          const gcol = shade(this.theme.ground.light, 0.18 + r() * 0.15);
          pushCone(this.lit, x, y + 0.1, z, 0.06, 0.28, gcol);
          pushCone(this.lit, x + 0.12, y + 0.06, z + 0.05, 0.05, 0.2, gcol);
        } else if (roll < 0.2) {
          pushSphere(this.lit, x, y + 0.08, z, 0.07, [0xf8f8f8, 0xf8d020, 0xe87898][Math.floor(r() * 3)]);
          pushCyl(this.lit, x, y, z, 0.02, 0.02, 0.16, 0x3a9a2c);
        }
        break;
      case 'desert':
        if (roll < 0.1) {
          pushSphere(this.lit, x, y, z, 0.12 + r() * 0.1, shade(this.theme.ground.dark, 0.1), 0.7);
        } else if (roll < 0.14) {
          pushBox(this.lit, x, y + 0.02, z, 0.2, 0.1, 0.16, 0xc8c0b0);
        }
        break;
      case 'ice':
        if (roll < 0.14) {
          pushSphere(this.lit, x, y, z, 0.14 + r() * 0.12, 0xf4fbff, 0.55);
        }
        break;
      case 'underground':
        if (roll < 0.12) {
          pushCone(this.lit, x, y + 0.12, z, 0.08, 0.3, shade(this.theme.ground.light, 0.1));
        }
        break;
      case 'water':
        if (roll < 0.18) {
          const ccol = [0xe87898, 0xf8b868, 0x68d8c8][Math.floor(r() * 3)];
          pushCyl(this.lit, x, y + 0.14, z, 0.04, 0.07, 0.34, ccol);
        }
        break;
      case 'lava':
      case 'castle':
        if (roll < 0.1) {
          pushBox(this.lit, x, y + 0.04, z, 0.18, 0.14, 0.18, shade(this.theme.ground.dark, -0.1));
        }
        break;
      case 'sky':
        if (roll < 0.12) {
          pushSphere(this.lit, x, y + 0.04, z, 0.09, 0xffffff, 0.5);
        }
        break;
    }
  }

  /** Animate lava pulse. */
  update(time: number): void {
    if (this.lavaMat) {
      const t = 0.5 + 0.5 * Math.sin(time * 0.004);
      this.lavaMat.color.setHex(0xf86028).lerp(new THREE.Color(0xffc040), t * 0.45);
    }
    if (this.lavaBodyMat) {
      const t = 0.5 + 0.5 * Math.sin(time * 0.003 + 1);
      this.lavaBodyMat.color.setHex(0xc03818).lerp(new THREE.Color(0xe86028), t * 0.3);
    }
  }

  dispose(): void {
    for (const m of this.meshes) {
      this.scene.remove(m);
      m.geometry.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
      else m.material.dispose();
    }
    this.meshes = [];
  }
}

/** Solid grid for physics: matches the chars that never change at runtime. */
export function buildSolidGrid(map: string[]): boolean[][] {
  const solid = new Set(['X', '#', 'I', '(', ')', '[', ']', 'W', 'c', 'r']);
  return map.map((rowStr) => [...rowStr].map((ch) => solid.has(ch)));
}

/** TileLookup grid, matching the original (includes blocks, static forever). */
export function buildLookupGrid(map: string[]): boolean[][] {
  const solid = new Set(['X', '#', 'I', '(', ')', '[', ']', 'W', 'c', 'r', 'D', 'B', '?', 'M', '*', 'k']);
  return map.map((rowStr) => [...rowStr].map((ch) => solid.has(ch)));
}

export { TILE };

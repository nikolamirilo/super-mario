// Shared 3D helpers: px-to-world conversion, primitive "part" builders and a
// small material cache. All visuals are procedural (zero binary assets).

import * as THREE from 'three';
import { TILE } from '../config';

/** Pixels (gameplay units) to world units (1 tile = 1 unit). */
export const px = (v: number): number => v / TILE;

/** Place a group so gameplay px coords (x right, y down) land in world space. */
export function placePx(obj: THREE.Object3D, xPx: number, yPx: number, z = 0): void {
  obj.position.set(px(xPx), -px(yPx), z);
}

const matCache = new Map<string, THREE.Material>();

export interface MatOpts {
  emissive?: number;
  emissiveIntensity?: number;
  flat?: boolean;
  transparent?: boolean;
  opacity?: number;
}

/** Cached Lambert material. */
export function mat(color: number, opts: MatOpts = {}): THREE.MeshLambertMaterial {
  const key = `${color}|${opts.emissive ?? -1}|${opts.emissiveIntensity ?? 1}|${opts.flat ? 1 : 0}|${opts.opacity ?? 1}`;
  let m = matCache.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    m = new THREE.MeshLambertMaterial({
      color,
      flatShading: opts.flat ?? false,
      transparent: opts.transparent ?? (opts.opacity !== undefined && opts.opacity < 1),
      opacity: opts.opacity ?? 1
    });
    if (opts.emissive !== undefined) {
      m.emissive = new THREE.Color(opts.emissive);
      m.emissiveIntensity = opts.emissiveIntensity ?? 1;
    }
    matCache.set(key, m);
  }
  return m;
}

export interface PartOpts {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  castShadow?: boolean;
  emissive?: number;
  emissiveIntensity?: number;
  flat?: boolean;
  opacity?: number;
}

function applyOpts(mesh: THREE.Mesh, o: PartOpts): THREE.Mesh {
  mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  mesh.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  mesh.castShadow = o.castShadow ?? true;
  return mesh;
}

const geoCache = new Map<string, THREE.BufferGeometry>();

function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

export function box(w: number, h: number, d: number, color: number, o: PartOpts = {}): THREE.Mesh {
  const g = geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
  return applyOpts(new THREE.Mesh(g, mat(color, o)), o);
}

export function sph(r: number, color: number, o: PartOpts = {}): THREE.Mesh {
  const g = geo(`s${r}`, () => new THREE.SphereGeometry(r, 14, 10));
  return applyOpts(new THREE.Mesh(g, mat(color, { flat: o.flat ?? true, ...o })), o);
}

export function cyl(rT: number, rB: number, h: number, color: number, o: PartOpts = {}): THREE.Mesh {
  const g = geo(`c${rT},${rB},${h}`, () => new THREE.CylinderGeometry(rT, rB, h, 14));
  return applyOpts(new THREE.Mesh(g, mat(color, o)), o);
}

export function cone(r: number, h: number, color: number, o: PartOpts = {}): THREE.Mesh {
  const g = geo(`k${r},${h}`, () => new THREE.ConeGeometry(r, h, 10));
  return applyOpts(new THREE.Mesh(g, mat(color, o)), o);
}

export function torus(r: number, tube: number, color: number, o: PartOpts = {}): THREE.Mesh {
  const g = geo(`t${r},${tube}`, () => new THREE.TorusGeometry(r, tube, 8, 16));
  return applyOpts(new THREE.Mesh(g, mat(color, o)), o);
}

/** Canvas-texture label decal (used for the "?" on question blocks). */
export function decal(text: string, color: string, size: number, o: PartOpts = {}): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.font = 'bold 46px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
  applyOpts(mesh, o);
  mesh.castShadow = false;
  return mesh;
}

/** Lighten/darken a hex color by a factor (-1..1). */
export function shade(color: number, f: number): number {
  const c = new THREE.Color(color);
  if (f >= 0) c.lerp(new THREE.Color(0xffffff), f);
  else c.lerp(new THREE.Color(0x000000), -f);
  return c.getHex();
}

/** Deterministic pseudo-random generator (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Dispose a subtree's geometries (materials are cached and shared). */
export function disposeObject(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !geoCacheHas(mesh.geometry)) {
      mesh.geometry.dispose();
    }
  });
}

function geoCacheHas(g: THREE.BufferGeometry): boolean {
  for (const v of geoCache.values()) if (v === g) return true;
  return false;
}

// Procedural low-poly character and prop models. Each factory returns a
// THREE.Group whose origin sits at the character's feet (gameplay anchor).
// Named sub-objects are exposed through userData.parts for animation.

import * as THREE from 'three';
import { PowerState } from '../types';
import { box, cone, cyl, decal, mat, shade, sph, torus } from './common';

export type Parts = Record<string, THREE.Object3D>;

export function partsOf(g: THREE.Object3D): Parts {
  return g.userData.parts as Parts;
}

function group(parts: Parts, ...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.add(...children);
  g.userData.parts = parts;
  return g;
}

// --- Palette (matches the original 2D sprite art) ---------------------------

export const HERO_COLORS = {
  skin: 0xf8c8a0,
  shoe: 0x5c3418,
  hair: 0x4a2a12,
  glove: 0xffffff,
  button: 0xf8d838
};

// -----------------------------------------------------------------------------
// Hero
// -----------------------------------------------------------------------------

/**
 * The hero. power picks proportions + colors:
 * small/big use a red cap + blue overalls, fire uses white cap + red overalls.
 */
export function makeHero(power: PowerState): THREE.Group {
  const capCol = power === 'fire' ? 0xf0efe0 : 0xe03c28;
  const shirtCol = capCol;
  const overallCol = power === 'fire' ? 0xe03c28 : 0x3858c8;
  const small = power === 'small';

  const legH = small ? 0.2 : 0.32;
  const torsoH = small ? 0.3 : 0.46;
  const torsoW = small ? 0.42 : 0.52;
  const headR = small ? 0.26 : 0.28;
  const armH = small ? 0.2 : 0.3;

  const mkLeg = (sx: number): THREE.Group => {
    const g = new THREE.Group();
    const leg = cyl(0.085, 0.085, legH, overallCol, { y: -legH / 2 });
    const shoe = sph(0.13, HERO_COLORS.shoe, { y: -legH, z: 0.05, sy: 0.62, sz: 1.35 });
    g.add(leg, shoe);
    g.position.set(sx, legH, 0);
    return g;
  };

  const mkArm = (sx: number): THREE.Group => {
    const g = new THREE.Group();
    const arm = cyl(0.07, 0.07, armH, shirtCol, { y: -armH / 2 });
    const hand = sph(0.09, HERO_COLORS.glove, { y: -armH });
    g.add(arm, hand);
    g.position.set(sx, legH + torsoH - 0.04, 0);
    return g;
  };

  const legL = mkLeg(-0.13);
  const legR = mkLeg(0.13);
  const armL = mkArm(-(torsoW / 2 + 0.06));
  const armR = mkArm(torsoW / 2 + 0.06);

  const torso = new THREE.Group();
  const overall = box(torsoW, torsoH * 0.62, 0.34, overallCol, { y: legH + torsoH * 0.31 });
  const shirt = box(torsoW * 0.94, torsoH * 0.42, 0.32, shirtCol, { y: legH + torsoH * 0.78 });
  const strapL = box(0.09, torsoH * 0.42, 0.36, overallCol, { x: -torsoW * 0.26, y: legH + torsoH * 0.78 });
  const strapR = box(0.09, torsoH * 0.42, 0.36, overallCol, { x: torsoW * 0.26, y: legH + torsoH * 0.78 });
  const btnL = sph(0.035, HERO_COLORS.button, { x: -torsoW * 0.26, y: legH + torsoH * 0.62, z: 0.19 });
  const btnR = sph(0.035, HERO_COLORS.button, { x: torsoW * 0.26, y: legH + torsoH * 0.62, z: 0.19 });
  torso.add(overall, shirt, strapL, strapR, btnL, btnR);

  const head = new THREE.Group();
  const headY = legH + torsoH + headR * 0.82;
  const face = sph(headR, HERO_COLORS.skin, { y: headY });
  const nose = sph(0.075, shade(HERO_COLORS.skin, -0.08), { y: headY - 0.02, z: headR * 0.92 });
  const eyeL = sph(0.055, 0xffffff, { x: -0.1, y: headY + 0.05, z: headR * 0.78, sz: 0.6 });
  const eyeR = sph(0.055, 0xffffff, { x: 0.1, y: headY + 0.05, z: headR * 0.78, sz: 0.6 });
  const pupilL = sph(0.028, 0x181818, { x: -0.1, y: headY + 0.05, z: headR * 0.92 });
  const pupilR = sph(0.028, 0x181818, { x: 0.1, y: headY + 0.05, z: headR * 0.92 });
  const stache = box(0.24, 0.055, 0.06, HERO_COLORS.hair, { y: headY - 0.1, z: headR * 0.82 });
  const capDome = sph(headR * 1.06, capCol, { y: headY + headR * 0.42, sy: 0.6 });
  const capBrim = box(0.3, 0.045, 0.22, capCol, { y: headY + headR * 0.4, z: headR * 0.85 });
  const sideburnL = box(0.06, 0.12, 0.08, HERO_COLORS.hair, { x: -headR * 0.85, y: headY - 0.02 });
  const sideburnR = box(0.06, 0.12, 0.08, HERO_COLORS.hair, { x: headR * 0.85, y: headY - 0.02 });
  head.add(face, nose, eyeL, eyeR, pupilL, pupilR, stache, capDome, capBrim, sideburnL, sideburnR);

  const body = new THREE.Group();
  body.add(legL, legR, armL, armR, torso, head);

  // flip pivot at the body's center of mass so the double-jump somersault
  // spins in place instead of sweeping around the feet
  const pivot = heroHeight(power) * 0.45;
  const flip = new THREE.Group();
  flip.position.y = pivot;
  body.position.y = -pivot;
  flip.add(body);

  const g = group({ body, flip, legL, legR, armL, armR, torso, head }, flip);
  g.userData.flipPivot = pivot;
  return g;
}

/** Total model height per power state (for poses/effects). */
export function heroHeight(power: PowerState): number {
  return power === 'small' ? 0.95 : 1.45;
}

// -----------------------------------------------------------------------------
// Enemies
// -----------------------------------------------------------------------------

export function makeGrub(): THREE.Group {
  const bodyCol = 0xa85820;
  const darkCol = 0x5c2c10;
  const body = new THREE.Group();
  const rear = sph(0.3, bodyCol, { x: -0.18, y: 0.3 });
  const mid = sph(0.34, bodyCol, { x: 0.05, y: 0.34 });
  const headM = sph(0.28, shade(bodyCol, 0.12), { x: 0.3, y: 0.32 });
  const eyeL = sph(0.06, 0xffffff, { x: 0.42, y: 0.42, z: 0.14 });
  const eyeR = sph(0.06, 0xffffff, { x: 0.42, y: 0.42, z: -0.14 });
  const pupL = sph(0.03, 0x181818, { x: 0.48, y: 0.42, z: 0.15 });
  const pupR = sph(0.03, 0x181818, { x: 0.48, y: 0.42, z: -0.15 });
  const browL = box(0.12, 0.04, 0.05, darkCol, { x: 0.42, y: 0.5, z: 0.14, rz: 0.5 });
  const browR = box(0.12, 0.04, 0.05, darkCol, { x: 0.42, y: 0.5, z: -0.14, rz: 0.5 });
  const footL = sph(0.09, darkCol, { x: -0.1, y: 0.06, z: 0.16, sy: 0.6 });
  const footR = sph(0.09, darkCol, { x: -0.1, y: 0.06, z: -0.16, sy: 0.6 });
  const footF = sph(0.09, darkCol, { x: 0.24, y: 0.06, sy: 0.6 });
  body.add(rear, mid, headM, eyeL, eyeR, pupL, pupR, browL, browR, footL, footR, footF);
  return group({ body }, body);
}

export function makeShelly(): THREE.Group {
  const shellCol = 0x30a838;
  const skinCol = 0xf0e0b0;

  const shell = new THREE.Group();
  const dome = sph(0.4, shellCol, { y: 0.36, sy: 0.78 });
  const rim = cyl(0.42, 0.44, 0.1, 0xf0e8d0, { y: 0.16 });
  const spots = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    spots.add(sph(0.09, shade(shellCol, -0.25), {
      x: Math.cos(a) * 0.24, y: 0.44, z: Math.sin(a) * 0.24, sy: 0.4
    }));
  }
  shell.add(dome, rim, spots);

  const head = new THREE.Group();
  const h = sph(0.17, skinCol, { x: 0.42, y: 0.42 });
  const beak = sph(0.08, shade(skinCol, -0.1), { x: 0.56, y: 0.38 });
  const eyeL = sph(0.045, 0x181818, { x: 0.5, y: 0.48, z: 0.09 });
  const eyeR = sph(0.045, 0x181818, { x: 0.5, y: 0.48, z: -0.09 });
  head.add(h, beak, eyeL, eyeR);

  const feet = new THREE.Group();
  feet.add(
    sph(0.1, skinCol, { x: 0.16, y: 0.07, z: 0.14, sy: 0.7 }),
    sph(0.1, skinCol, { x: 0.16, y: 0.07, z: -0.14, sy: 0.7 }),
    sph(0.1, skinCol, { x: -0.2, y: 0.07, sy: 0.7 })
  );

  const body = new THREE.Group();
  body.add(shell, head, feet);
  return group({ body, shell, head, feet }, body);
}

export function makeBuzz(): THREE.Group {
  const body = new THREE.Group();
  const core = sph(0.3, 0xf8d020, { y: 0.34 });
  const stripe1 = torus(0.3, 0.05, 0x181818, { y: 0.34, rx: Math.PI / 2, sz: 0.66 });
  const face = sph(0.1, 0xffffff, { x: 0.24, y: 0.4, z: 0.12, sz: 0.6 });
  const face2 = sph(0.1, 0xffffff, { x: 0.24, y: 0.4, z: -0.12, sz: 0.6 });
  const pupL = sph(0.045, 0x181818, { x: 0.3, y: 0.4, z: 0.13 });
  const pupR = sph(0.045, 0x181818, { x: 0.3, y: 0.4, z: -0.13 });
  const stinger = cone(0.07, 0.16, 0x181818, { x: -0.36, y: 0.3, rz: Math.PI / 2 });
  const wingL = sph(0.22, 0xe8f4ff, { x: -0.05, y: 0.58, z: 0.2, sy: 0.25, sx: 0.7 });
  const wingR = sph(0.22, 0xe8f4ff, { x: -0.05, y: 0.58, z: -0.2, sy: 0.25, sx: 0.7 });
  wingL.material = mat(0xe8f4ff, { opacity: 0.85 });
  wingR.material = mat(0xe8f4ff, { opacity: 0.85 });
  body.add(core, stripe1, face, face2, pupL, pupR, stinger, wingL, wingR);
  return group({ body, wingL, wingR }, body);
}

export function makeFish(): THREE.Group {
  const body = new THREE.Group();
  const core = sph(0.26, 0xf08828, { y: 0.3, sx: 1.5 });
  const belly = sph(0.22, 0xffffff, { y: 0.22, sx: 1.4, sy: 0.7 });
  const tail = cone(0.16, 0.24, shade(0xf08828, -0.12), { x: -0.46, y: 0.3, rz: -Math.PI / 2, sz: 0.4 });
  const finT = cone(0.1, 0.18, shade(0xf08828, -0.12), { y: 0.56, sz: 0.4 });
  const eye = sph(0.06, 0xffffff, { x: 0.26, y: 0.38, z: 0.12 });
  const eye2 = sph(0.06, 0xffffff, { x: 0.26, y: 0.38, z: -0.12 });
  const pup = sph(0.03, 0x181818, { x: 0.3, y: 0.38, z: 0.14 });
  const pup2 = sph(0.03, 0x181818, { x: 0.3, y: 0.38, z: -0.14 });
  body.add(core, belly, tail, finT, eye, eye2, pup, pup2);
  return group({ body, tail }, body);
}

export function makePlant(): THREE.Group {
  const stem = cyl(0.09, 0.11, 0.6, 0x2c9430, { y: 0.3 });
  const head = new THREE.Group();
  const bulb = sph(0.3, 0xe03028, { y: 0.2 });
  const spots = new THREE.Group();
  const sr = 0.3;
  const spotPos = [
    [0.5, 0.9], [2.2, 0.7], [3.8, 1.0], [5.2, 0.6], [1.4, 1.9], [4.4, 2.0]
  ];
  for (const [a, b] of spotPos) {
    spots.add(sph(0.07, 0xffffff, {
      x: Math.cos(a) * Math.sin(b) * sr,
      y: 0.2 + Math.cos(b) * sr,
      z: Math.sin(a) * Math.sin(b) * sr,
      sy: 0.7
    }));
  }
  const lipTop = sph(0.13, 0xffffff, { y: 0.06, z: 0.24, sx: 1.8, sy: 0.5 });
  const jaw = sph(0.24, 0xe03028, { y: -0.06, sy: 0.5 });
  const teethL = cone(0.05, 0.1, 0xffffff, { x: -0.12, y: 0.02, z: 0.2, rx: Math.PI });
  const teethR = cone(0.05, 0.1, 0xffffff, { x: 0.12, y: 0.02, z: 0.2, rx: Math.PI });
  head.add(bulb, spots, lipTop, jaw, teethL, teethR);
  head.position.y = 0.62;
  const leafL = sph(0.14, 0x2c9430, { x: -0.16, y: 0.1, sy: 0.3, sx: 1.3 });
  const leafR = sph(0.14, 0x2c9430, { x: 0.16, y: 0.1, sy: 0.3, sx: 1.3 });
  return group({ head }, stem, head, leafL, leafR);
}

export function makeSpiky(): THREE.Group {
  const body = new THREE.Group();
  const dome = sph(0.32, 0xe87820, { y: 0.26, sy: 0.72 });
  const base = cyl(0.3, 0.32, 0.12, shade(0xe87820, -0.2), { y: 0.1 });
  const spikes = new THREE.Group();
  const spikePos: [number, number, number, number][] = [
    [0, 0.5, 0, 0], [0.22, 0.4, 0, 0.9], [-0.22, 0.4, 0, -0.9],
    [0, 0.4, 0.22, 0], [0, 0.4, -0.22, 0]
  ];
  for (const [x, y, z, rz] of spikePos) {
    const s = cone(0.07, 0.2, 0x8a4410, { x, y, z, rz });
    if (z > 0) s.rotation.x = 0.9;
    if (z < 0) s.rotation.x = -0.9;
    spikes.add(s);
  }
  const eyeL = sph(0.06, 0xffffff, { x: 0.16, y: 0.2, z: 0.24 });
  const eyeR = sph(0.06, 0xffffff, { x: -0.16, y: 0.2, z: 0.24 });
  const pupL = sph(0.03, 0x181818, { x: 0.16, y: 0.2, z: 0.29 });
  const pupR = sph(0.03, 0x181818, { x: -0.16, y: 0.2, z: 0.29 });
  const feet = new THREE.Group();
  feet.add(
    sph(0.08, 0x8a4410, { x: 0.14, y: 0.05, z: 0.1, sy: 0.6 }),
    sph(0.08, 0x8a4410, { x: -0.14, y: 0.05, z: 0.1, sy: 0.6 }),
    sph(0.08, 0x8a4410, { x: 0, y: 0.05, z: -0.12, sy: 0.6 })
  );
  body.add(dome, base, spikes, eyeL, eyeR, pupL, pupR, feet);
  // built facing +Z; orient forward = +X like the other walkers
  body.rotation.y = -Math.PI / 2;
  const orient = new THREE.Group();
  orient.add(body);
  return group({ body: orient }, orient);
}

export function makeBullet(): THREE.Group {
  const body = new THREE.Group();
  const shell = cyl(0.22, 0.22, 0.4, 0x383844, { y: 0.3, rz: Math.PI / 2 });
  const nose = sph(0.22, 0x383844, { x: 0.22, y: 0.3 });
  const tail = cyl(0.24, 0.24, 0.06, 0x20202c, { x: -0.2, y: 0.3, rz: Math.PI / 2 });
  const eyeL = sph(0.05, 0xe8e8f0, { x: 0.18, y: 0.36, z: 0.16 });
  const eyeR = sph(0.05, 0xe8e8f0, { x: 0.18, y: 0.36, z: -0.16 });
  const armL = sph(0.08, 0x20202c, { x: -0.05, y: 0.22, z: 0.2, sy: 0.6 });
  const armR = sph(0.08, 0x20202c, { x: -0.05, y: 0.22, z: -0.2, sy: 0.6 });
  body.add(shell, nose, tail, eyeL, eyeR, armL, armR);
  return group({ body }, body);
}

export function makeBoss(): THREE.Group {
  const shellCol = 0x287830;
  const skinCol = 0xd8a868;

  const body = new THREE.Group();
  const belly = sph(0.62, skinCol, { y: 0.6, sy: 0.85 });
  const shell = sph(0.66, shellCol, { y: 0.72, sy: 0.75, z: -0.18 });
  const spikes = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    spikes.add(cone(0.09, 0.22, 0xe8d8a8, {
      x: Math.cos(a) * 0.4, y: 0.84 + Math.sin(a * 2) * 0.04, z: -0.18 + Math.sin(a) * 0.32,
      rx: Math.sin(a) * 0.8, rz: -Math.cos(a) * 0.8
    }));
  }
  const head = new THREE.Group();
  const skull = sph(0.34, shade(skinCol, 0.1), { y: 1.32, z: 0.2 });
  const snout = sph(0.18, shade(skinCol, 0.18), { y: 1.24, z: 0.5 });
  const hornL = cone(0.07, 0.24, 0xf0e8d0, { x: -0.22, y: 1.56, z: 0.12, rz: 0.5 });
  const hornR = cone(0.07, 0.24, 0xf0e8d0, { x: 0.22, y: 1.56, z: 0.12, rz: -0.5 });
  const eyeL = sph(0.07, 0xffffff, { x: -0.13, y: 1.4, z: 0.48 });
  const eyeR = sph(0.07, 0xffffff, { x: 0.13, y: 1.4, z: 0.48 });
  const pupL = sph(0.035, 0xa01818, { x: -0.13, y: 1.4, z: 0.54 });
  const pupR = sph(0.035, 0xa01818, { x: 0.13, y: 1.4, z: 0.54 });
  const browL = box(0.16, 0.05, 0.06, 0x6a3c14, { x: -0.14, y: 1.5, z: 0.46, rz: 0.4 });
  const browR = box(0.16, 0.05, 0.06, 0x6a3c14, { x: 0.14, y: 1.5, z: 0.46, rz: -0.4 });
  head.add(skull, snout, hornL, hornR, eyeL, eyeR, pupL, pupR, browL, browR);
  const armL = sph(0.16, skinCol, { x: -0.62, y: 0.7, sx: 1.4 });
  const armR = sph(0.16, skinCol, { x: 0.62, y: 0.7, sx: 1.4 });
  const footL = sph(0.2, shade(skinCol, -0.1), { x: -0.3, y: 0.12, z: 0.16, sy: 0.55 });
  const footR = sph(0.2, shade(skinCol, -0.1), { x: 0.3, y: 0.12, z: 0.16, sy: 0.55 });
  body.add(belly, shell, spikes, head, armL, armR, footL, footR);
  // built facing +Z; orient forward = +X like the other walkers
  body.rotation.y = -Math.PI / 2;
  const orient = new THREE.Group();
  orient.add(body);
  return group({ body: orient, head }, orient);
}

// -----------------------------------------------------------------------------
// Items
// -----------------------------------------------------------------------------

export function makeShroom(oneUp: boolean): THREE.Group {
  const capCol = oneUp ? 0x28a838 : 0xe03c28;
  const stem = cyl(0.16, 0.2, 0.3, 0xf8d8a8, { y: 0.15 });
  const cap = sph(0.34, capCol, { y: 0.4, sy: 0.62 });
  const g = new THREE.Group();
  for (const [x, z] of [[-0.18, 0.12], [0.16, 0.18], [0, -0.2], [0.22, -0.08], [-0.2, -0.14]]) {
    g.add(sph(0.08, 0xffffff, { x, y: 0.52, z, sy: 0.5 }));
  }
  const eyeL = sph(0.04, 0x181818, { x: -0.08, y: 0.22, z: 0.19 });
  const eyeR = sph(0.04, 0x181818, { x: 0.08, y: 0.22, z: 0.19 });
  return group({}, stem, cap, g, eyeL, eyeR);
}

export function makeFlower(): THREE.Group {
  const stem = cyl(0.05, 0.05, 0.4, 0x2c9430, { y: 0.2 });
  const leafL = sph(0.12, 0x2c9430, { x: -0.12, y: 0.16, sy: 0.3, sx: 1.2 });
  const leafR = sph(0.12, 0x2c9430, { x: 0.12, y: 0.22, sy: 0.3, sx: 1.2 });
  const headG = new THREE.Group();
  const core = sph(0.13, 0xf8d020, { y: 0.62, sz: 0.8 });
  headG.add(core);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    headG.add(sph(0.1, 0xe85820, {
      x: Math.cos(a) * 0.2, y: 0.62 + Math.sin(a) * 0.2, sz: 0.5
    }));
  }
  return group({ headG }, stem, leafL, leafR, headG);
}

export function makeStarItem(): THREE.Group {
  const shape = new THREE.Shape();
  const outer = 0.4;
  const inner = 0.17;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
  g.translate(0, 0, -0.08);
  const m = new THREE.Mesh(g, mat(0xf8d020, { emissive: 0xb08410, emissiveIntensity: 0.7 }));
  m.castShadow = true;
  const spin = new THREE.Group();
  spin.add(m);
  spin.position.y = 0.42;
  const eyeL = sph(0.04, 0x181818, { x: -0.08, y: 0.46, z: 0.1 });
  const eyeR = sph(0.04, 0x181818, { x: 0.08, y: 0.46, z: 0.1 });
  spin.add(eyeL, eyeR);
  return group({ spin }, spin);
}

export function makeCoin(): THREE.Group {
  const spin = new THREE.Group();
  const outer = cyl(0.34, 0.34, 0.09, 0xf8d020, { rx: Math.PI / 2, emissive: 0x7a5c08, emissiveIntensity: 0.55 });
  const core = cyl(0.22, 0.22, 0.1, 0xc89010, { rx: Math.PI / 2 });
  spin.add(outer, core);
  spin.position.y = 0.5;
  return group({ spin }, spin);
}

// -----------------------------------------------------------------------------
// Props
// -----------------------------------------------------------------------------

export function makeSpring(): THREE.Group {
  const base = box(0.7, 0.1, 0.7, 0x888898, { y: 0.05 });
  const coil = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    coil.add(torus(0.24, 0.045, 0xc8c8d8, { y: 0.16 + i * 0.14, rx: Math.PI / 2 }));
  }
  const plate = box(0.62, 0.09, 0.62, 0xc03028, { y: 0.62 });
  const top = new THREE.Group();
  top.add(plate);
  return group({ coil, top }, base, coil, top);
}

export function makeCheckpoint(): THREE.Group {
  const pole = cyl(0.05, 0.06, 1.6, 0xc8c8d8, { y: 0.8 });
  const ball = sph(0.08, 0x888898, { y: 1.62 });
  const flagGeo = new THREE.BufferGeometry();
  const verts = new Float32Array([0, 0, 0, 0.62, -0.18, 0, 0, -0.4, 0]);
  flagGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  flagGeo.computeVertexNormals();
  const flag = new THREE.Mesh(flagGeo, mat(0x888898));
  (flag.material as THREE.MeshLambertMaterial).side = THREE.DoubleSide;
  flag.position.set(0.05, 1.56, 0);
  flag.castShadow = true;
  return group({ flag }, pole, ball, flag);
}

/** Goal flagpole. poleH in world units. */
export function makeFlagpole(poleH: number): THREE.Group {
  const pole = cyl(0.07, 0.09, poleH + 1, 0xc8c8d8, { y: (poleH + 1) / 2 });
  const ball = sph(0.14, 0xf8d020, { y: poleH + 1.05, emissive: 0x7a5c08, emissiveIntensity: 0.4 });
  const flagGeo = new THREE.BufferGeometry();
  const verts = new Float32Array([0, 0, 0, 1.0, -0.32, 0, 0, -0.66, 0]);
  flagGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  flagGeo.computeVertexNormals();
  const pennant = new THREE.Mesh(flagGeo, mat(0xe03028));
  (pennant.material as THREE.MeshLambertMaterial).side = THREE.DoubleSide;
  pennant.position.set(0.09, poleH + 0.9, 0);
  pennant.castShadow = true;
  return group({ pennant }, pole, ball, pennant);
}

export function makeFireballMesh(): THREE.Group {
  const core = sph(0.2, 0xf8a020, { emissive: 0xe84818, emissiveIntensity: 1.6, castShadow: false });
  const glowMat = new THREE.SpriteMaterial({
    color: 0xf8a020,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.setScalar(0.9);
  return group({ core }, core, glow);
}

export function makeBossBallMesh(): THREE.Group {
  const core = sph(0.26, 0xb060ff, { emissive: 0x7a28d8, emissiveIntensity: 1.6, castShadow: false });
  const glowMat = new THREE.SpriteMaterial({
    color: 0xb060ff,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.setScalar(1.2);
  return group({ core }, core, glow);
}

/** One rotating firebar flame ball. */
export function makeFireOrb(): THREE.Group {
  const core = sph(0.18, 0xf8a020, { emissive: 0xe85818, emissiveIntensity: 1.8, castShadow: false });
  const glowMat = new THREE.SpriteMaterial({
    color: 0xf86028,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.setScalar(0.8);
  return group({}, core, glow);
}

// -----------------------------------------------------------------------------
// Blocks (interactive, animated individually)
// -----------------------------------------------------------------------------

export type BlockLook = 'brick' | 'question' | 'used';

export function makeBlockMesh(look: BlockLook): THREE.Group {
  const g = new THREE.Group();
  if (look === 'brick') {
    const base = box(0.96, 0.96, 0.96, 0xb06a3c);
    const grooveH = box(0.98, 0.07, 0.98, 0x6a3c1c, { y: 0 });
    const grooveV1 = box(0.07, 0.45, 0.98, 0x6a3c1c, { y: 0.25, x: -0.2 });
    const grooveV2 = box(0.07, 0.45, 0.98, 0x6a3c1c, { y: -0.25, x: 0.24 });
    g.add(base, grooveH, grooveV1, grooveV2);
  } else if (look === 'question') {
    const base = box(0.96, 0.96, 0.96, 0xe8a020, { emissive: 0x5c3c08, emissiveIntensity: 0.35 });
    g.add(base);
    for (const [x, y] of [[-0.36, 0.36], [0.36, 0.36], [-0.36, -0.36], [0.36, -0.36]]) {
      g.add(sph(0.05, 0x8a5c10, { x, y, z: 0.48 }));
    }
    g.add(decal('?', '#fff8e0', 0.7, { z: 0.49 }));
  } else {
    const base = box(0.96, 0.96, 0.96, 0x8a6034);
    g.add(base);
    for (const [x, y] of [[-0.36, 0.36], [0.36, 0.36], [-0.36, -0.36], [0.36, -0.36]]) {
      g.add(sph(0.05, 0x5c3c1c, { x, y, z: 0.48 }));
    }
  }
  return g;
}

/** Boss gate tile (one per 'D' cell). */
export function makeGateTile(): THREE.Group {
  const base = box(0.92, 0.98, 0.5, 0x44444f);
  const braceA = box(1.2, 0.12, 0.54, 0x60606e, { rz: Math.PI / 4 });
  const braceB = box(1.2, 0.12, 0.54, 0x60606e, { rz: -Math.PI / 4 });
  return group({}, base, braceA, braceB);
}

export function makeCannon(): THREE.Group {
  const base = box(0.9, 0.9, 0.9, 0x44444f, { y: -0.5 });
  const barrel = cyl(0.3, 0.3, 1.3, 0x2c2c36, { rz: Math.PI / 2 });
  const muzzleL = cyl(0.34, 0.34, 0.14, 0x181820, { x: -0.62, rz: Math.PI / 2 });
  const muzzleR = cyl(0.34, 0.34, 0.14, 0x181820, { x: 0.62, rz: Math.PI / 2 });
  return group({}, base, barrel, muzzleL, muzzleR);
}

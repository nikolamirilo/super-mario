// Procedural low-poly character and prop models. Each factory returns a
// THREE.Group whose origin sits at the character's feet (gameplay anchor).
// Named sub-objects are exposed through userData.parts for animation.

import * as THREE from 'three';
import { PowerState } from '../types';
import { CharacterDef, CLASSIC_BRO, HairStyle, HatStyle } from '../characters';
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

/** Shell of hair hugging the skull (partial sphere). */
function hairShell(
  r: number,
  color: number,
  thetaLength: number,
  o: { y?: number; sy?: number; sx?: number; sz?: number; opacity?: number } = {}
): THREE.Mesh {
  const g = new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, thetaLength);
  const m = new THREE.Mesh(g, mat(color, { flat: true, opacity: o.opacity ?? 1 }));
  m.position.y = o.y ?? 0;
  m.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  m.castShadow = true;
  return m;
}

/** Lower-face shell used for full beards and stubble. */
function jawShell(
  r: number,
  color: number,
  thetaStart: number,
  thetaLength: number,
  opacity = 1
): THREE.Mesh {
  const g = new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, thetaStart, thetaLength);
  const m = new THREE.Mesh(g, mat(color, { flat: true, opacity }));
  m.castShadow = true;
  return m;
}

/** Signature funny hats, built from primitives. */
function makeHat(style: HatStyle, headR: number): { hat: THREE.Group; spinner?: THREE.Object3D } {
  const g = new THREE.Group();
  let spinner: THREE.Object3D | undefined;

  switch (style) {
    case 'propeller': {
      // snug beanie hugging the skull
      g.add(hairShell(headR * 1.04, 0xe03c28, 1.3));
      g.add(hairShell(headR * 1.05, 0xf8d020, 0.6, { sx: 0.55 }));
      g.add(cyl(0.025, 0.025, 0.12, 0x6a6a72, { y: headR * 1.0 }));
      const prop = new THREE.Group();
      prop.add(box(0.42, 0.02, 0.06, 0x3878e8, { castShadow: false }));
      prop.add(box(0.06, 0.02, 0.42, 0xf8d020, { castShadow: false }));
      prop.add(sph(0.035, 0xe03c28, {}));
      prop.position.y = headR * 1.0 + 0.08;
      g.add(prop);
      spinner = prop;
      break;
    }
    case 'tophat': {
      g.add(cyl(headR * 1.18, headR * 1.18, 0.04, 0x1a1a1e, { y: 0.02 }));
      g.add(cyl(headR * 0.7, headR * 0.74, 0.46, 0x1a1a1e, { y: 0.26 }));
      g.add(cyl(headR * 0.72, headR * 0.76, 0.09, 0xb02838, { y: 0.08 }));
      break;
    }
    case 'party': {
      const tilt = 0.18;
      const cone1 = cone(0.16, 0.36, 0x2878e8, { y: 0.16, rz: tilt });
      g.add(cone1);
      for (const [dy, dx] of [[0.06, 0.05], [0.16, -0.04], [0.26, 0.02]]) {
        g.add(sph(0.028, 0xf8d020, { x: dx - dy * tilt, y: dy + 0.02, z: 0.12 - dy * 0.25, castShadow: false }));
      }
      g.add(sph(0.05, 0xf85878, { x: -0.062, y: 0.36, castShadow: false }));
      break;
    }
    case 'viking': {
      g.add(hairShell(headR * 1.06, 0x9aa0ac, 1.05));
      g.add(cyl(headR * 1.07, headR * 1.07, 0.07, 0x6a707c, { y: 0.04 }));
      g.add(sph(0.04, 0xc8a020, { z: headR * 1.02, y: 0.04 }));
      for (const sx of [-1, 1]) {
        const horn = cone(0.075, 0.3, 0xf0e8d8, {
          x: sx * headR * 0.92, y: 0.16, rz: -sx * 0.85
        });
        g.add(horn);
        g.add(sph(0.045, 0xd8c8a8, { x: sx * headR * 1.04, y: 0.07 }));
      }
      break;
    }
    case 'pirate': {
      g.add(hairShell(headR * 1.06, 0x20202a, 1.1));
      const brim = cyl(headR * 1.32, headR * 1.32, 0.045, 0x20202a, { y: 0.05 });
      brim.scale.z = 0.78;
      g.add(brim);
      // folded-up front
      g.add(box(0.52, 0.2, 0.05, 0x20202a, { z: headR * 0.88, y: 0.16, rx: -0.18 }));
      g.add(box(0.52, 0.03, 0.052, 0xc8a020, { z: headR * 0.9, y: 0.075, rx: -0.18 }));
      g.add(sph(0.045, 0xf4f4f0, { z: headR * 0.95, y: 0.17, sz: 0.5 }));
      g.add(box(0.09, 0.022, 0.03, 0xf4f4f0, { z: headR * 0.95, y: 0.1 }));
      break;
    }
    case 'cowboy': {
      const brim = cyl(headR * 1.42, headR * 1.46, 0.04, 0xc08c4c, { y: 0.01 });
      brim.scale.z = 0.8;
      g.add(brim);
      // gently upturned edges
      const curlL = cyl(headR * 0.5, headR * 0.5, 0.04, 0xc08c4c, { x: -headR * 1.18, y: 0.07, rz: -0.55 });
      const curlR = cyl(headR * 0.5, headR * 0.5, 0.04, 0xc08c4c, { x: headR * 1.18, y: 0.07, rz: 0.55 });
      curlL.scale.z = 0.8;
      curlR.scale.z = 0.8;
      g.add(curlL, curlR);
      g.add(sph(headR * 0.78, 0xc08c4c, { y: 0.14, sy: 0.72 }));
      g.add(cyl(headR * 0.8, headR * 0.82, 0.07, 0x6a4424, { y: 0.05 }));
      break;
    }
    case 'jester': {
      g.add(cyl(headR * 1.04, headR * 1.06, 0.1, 0xc8a020, { y: 0.03 }));
      const spikes: [number, number, number][] = [
        [0, 0.9, 0x8a30b8], [-1, 0.55, 0x2e8c38], [1, 0.55, 0xc03040]
      ];
      for (const [dir, h, col] of spikes) {
        const tipX = dir * (0.1 + h * 0.32);
        const tipY = 0.1 + h * 0.32 - Math.abs(dir) * h * 0.1;
        g.add(cone(0.1, h * 0.42, col, {
          x: dir * 0.12, y: 0.08 + h * 0.18, rz: -dir * 0.75
        }));
        g.add(sph(0.038, 0xf8d020, { x: tipX, y: tipY, castShadow: false }));
      }
      break;
    }
    case 'snapback': {
      // Black structured baseball cap: dome crown, button, base ring, two-piece curved brim
      const c = 0x111118;
      const cl = shade(c, 0.22);
      // dome crown
      g.add(hairShell(headR * 1.08, c, 1.1, { y: 0.02 }));
      // crown button
      g.add(cyl(0.028, 0.022, 0.04, cl, { y: headR * 1.1 + 0.014 }));
      // base ring / bill connector
      g.add(cyl(headR * 1.07, headR * 1.1, 0.072, shade(c, -0.06), { y: 0.036 }));
      // brim inner section (flat)
      g.add(box(headR * 1.85, 0.042, headR * 0.68, cl, { z: headR * 0.87, y: 0.024 }));
      // brim outer section (slightly angled down)
      g.add(box(headR * 1.78, 0.034, headR * 0.7, cl, { z: headR * 1.5, y: 0.008, rx: 0.14 }));
      // brim underside
      g.add(box(headR * 1.82, 0.018, headR * 0.64, 0x1e1a12, { z: headR * 0.89, y: 0.013 }));
      break;
    }
    case 'sajkaca': {
      // Serbian šajkača garrison cap: tall olive body, two fabric panels folding to centre ridge, badge
      const c = 0x5c6644;
      // main body – tall cylinder wrapping the head
      g.add(cyl(headR * 1.1, headR * 1.12, 0.21, c, { y: 0.105 }));
      // left top-fabric panel angled to centre
      g.add(box(headR * 1.12, 0.05, headR * 2.12, shade(c, 0.07), { x: -headR * 0.37, y: 0.24, rz: 0.4 }));
      // right top-fabric panel angled to centre
      g.add(box(headR * 1.12, 0.05, headR * 2.12, shade(c, 0.07), { x: headR * 0.37, y: 0.24, rz: -0.4 }));
      // centre ridge seam running front-to-back
      g.add(box(0.038, 0.04, headR * 2.05, shade(c, -0.14), { y: 0.278 }));
      // badge on front-right (silver disc + inner detail)
      g.add(sph(0.068, 0xb0b8a8, { x: headR * 0.3, y: 0.1, z: headR * 1.08, sz: 0.26 }));
      g.add(sph(0.042, 0xd0d8c8, { x: headR * 0.3, y: 0.1, z: headR * 1.1, sz: 0.3 }));
      break;
    }
    case 'slumm': {
      // Slouchy urban beanie with rolled cuff drooping to one side
      const c = 0x28282e;
      // rolled cuff
      g.add(cyl(headR * 1.06, headR * 1.08, 0.1, shade(c, 0.14), { y: 0.05 }));
      // main dome – slightly squashed
      g.add(sph(headR * 1.04, c, { y: headR * 0.48, sy: 0.76, sx: 0.94 }));
      // drooping excess fabric to one side
      g.add(sph(0.17, c, { x: 0.14, y: headR * 0.64, sy: 0.6, sz: 0.82 }));
      break;
    }
  }

  return { hat: g, spinner };
}

/** Hat seat = style base height + padding for the hair underneath. */
const HAT_BASE: Record<HatStyle, number> = {
  propeller: 0.3,
  tophat: 0.73,
  party: 0.58,
  viking: 0.68,
  pirate: 0.36,
  cowboy: 0.55,
  jester: 0.56,
  sajkaca: 0.44,
  slumm: 0.32,
  snapback: 0.36
};

const HAIR_PAD: Record<HairStyle, number> = {
  cap: 0.05,
  bald: 0,
  buzz: 0.04,
  fade: 0.04,
  shortgray: 0.05,
  spiky: 0.1,
  swept: 0.32,
  volume: 0.55
};

/** Build a character head from its feature description. */
function makeCustomHead(def: CharacterDef, headR: number, headY: number): THREE.Group {
  const head = new THREE.Group();
  const skull = new THREE.Group();
  const skin = def.skin;
  const hc = def.hairColor;
  const bc = def.beardColor;
  const fw = def.faceWidth ?? 1;
  const fl = def.faceLength ?? 1;
  const brow = def.browWeight ?? 1;
  const noseS = def.noseSize ?? 1;
  const earS = def.earSize ?? 1;
  const iris = def.eyeColor ?? 0x5a3a22;

  // face + ears
  skull.add(sph(headR, skin, {}));
  skull.add(sph(0.055 * earS, skin, { x: -headR * 0.97, sz: 0.7, sy: 1.2 }));
  skull.add(sph(0.055 * earS, skin, { x: headR * 0.97, sz: 0.7, sy: 1.2 }));

  // eyes: white + colored iris + pupil
  for (const sx of [-1, 1]) {
    skull.add(sph(0.048, 0xfdfdfd, { x: sx * 0.1, y: 0.05, z: headR * 0.82, sz: 0.5 }));
    skull.add(sph(0.024, iris, { x: sx * 0.1, y: 0.05, z: headR * 0.9, sz: 0.55 }));
    skull.add(sph(0.012, 0x141414, { x: sx * 0.1, y: 0.05, z: headR * 0.94 }));
  }

  // brows (weight gives a lot of the likeness)
  const browCol = def.hair === 'bald' ? bc : hc;
  skull.add(box(0.1 + brow * 0.015, 0.025 * brow, 0.035, browCol, { x: -0.1, y: 0.115, z: headR * 0.89, rz: 0.1 }));
  skull.add(box(0.1 + brow * 0.015, 0.025 * brow, 0.035, browCol, { x: 0.1, y: 0.115, z: headR * 0.89, rz: -0.1 }));

  // nose
  skull.add(sph(0.06 * noseS, shade(skin, -0.07), { y: -0.035, z: headR * 0.96, sy: 1.3, sz: 0.85 }));

  // mouth (own geometry: the cached torus helper must not be re-shaped)
  if (def.smile) {
    const smileGeo = new THREE.TorusGeometry(0.045, 0.011, 8, 12, Math.PI * 0.8);
    const smile = new THREE.Mesh(smileGeo, mat(0x8a5040, { flat: true }));
    smile.position.set(0, -0.115, headR * 0.9);
    smile.rotation.z = Math.PI + Math.PI * 0.1;
    smile.scale.x = 1.15;
    smile.castShadow = false;
    skull.add(smile);
  } else if (def.beard !== 'full') {
    skull.add(box(0.1, 0.022, 0.03, shade(skin, -0.35), { y: -0.135, z: headR * 0.9 }));
  }

  // light stubble underlay (also used by the dedicated stubble beard style)
  if (def.stubble || def.beard === 'stubble') {
    const stCol =
      def.beard === 'stubble'
        ? bc
        : new THREE.Color(bc).lerp(new THREE.Color(skin), 0.3).getHex();
    const st = jawShell(headR * 1.012, stCol, 1.7, 0.85, 0.38);
    st.position.set(0, 0.005, 0.012);
    skull.add(st);
  }

  // hair
  switch (def.hair) {
    case 'buzz':
      skull.add(hairShell(headR * 1.03, hc, 1.02, { sy: 0.98 }));
      break;
    case 'spiky': {
      // short messy crop: dense little tufts instead of punk spikes
      skull.add(hairShell(headR * 1.04, hc, 0.98));
      const tufts: [number, number, number, number][] = [
        [0, 0.27, 0.06, 0.1], [-0.1, 0.25, 0.1, -0.18], [0.1, 0.25, 0.09, 0.2],
        [-0.06, 0.26, -0.05, -0.1], [0.06, 0.26, -0.07, 0.14], [0, 0.25, 0.15, 0],
        [-0.13, 0.22, 0.02, -0.3], [0.13, 0.22, 0.0, 0.3]
      ];
      for (const [tx, ty, tz, rz] of tufts) {
        skull.add(box(0.07, 0.085, 0.07, hc, { x: tx, y: ty, z: tz, rz, rx: tz * 0.8 }));
      }
      break;
    }
    case 'swept': {
      // quiff: volume swept up and back off the forehead
      skull.add(hairShell(headR * 1.06, hc, 1.24, { y: 0.01, sy: 1.0 }));
      skull.add(sph(0.16, hc, { x: -0.02, y: headR * 0.82, z: headR * 0.4, sx: 1.5, sy: 0.72, sz: 1.0 }));
      skull.add(sph(0.12, hc, { x: 0.08, y: headR * 0.9, z: headR * 0.1, sx: 1.5, sy: 0.6 }));
      break;
    }
    case 'volume': {
      skull.add(hairShell(headR * 1.16, hc, 1.16, { y: 0.03 }));
      skull.add(sph(0.15, hc, { x: -0.14, y: headR * 0.88, z: 0.04 }));
      skull.add(sph(0.15, hc, { x: 0.13, y: headR * 0.92, z: -0.02 }));
      skull.add(sph(0.13, hc, { x: 0, y: headR * 1.0, z: 0.1 }));
      skull.add(sph(0.12, hc, { x: -headR * 0.82, y: headR * 0.35, z: -0.05 }));
      skull.add(sph(0.12, hc, { x: headR * 0.82, y: headR * 0.35, z: -0.05 }));
      // wavy fringe resting just above the glasses
      skull.add(sph(0.12, hc, { x: -0.07, y: headR * 0.6, z: headR * 0.6, sx: 1.7, sy: 0.55 }));
      break;
    }
    case 'fade': {
      // faded sides blend toward the skin tone (clipper-short hair)
      const fadeCol = new THREE.Color(hc).lerp(new THREE.Color(def.skin), 0.45).getHex();
      skull.add(hairShell(headR * 1.02, fadeCol, 1.0));
      skull.add(hairShell(headR * 1.05, hc, 0.72, { y: 0.015 }));
      break;
    }
    case 'shortgray':
      skull.add(hairShell(headR * 1.04, hc, 1.12, { sy: 0.88 }));
      break;
    case 'bald':
    case 'cap':
      break;
  }

  // beard
  switch (def.beard) {
    case 'full': {
      const len = def.beardLength ?? 0.5;
      const beard = jawShell(headR * 1.06, bc, 1.7, 0.86);
      beard.position.set(0, 0.02, 0.015);
      skull.add(beard);
      skull.add(sph(0.1 + 0.06 * len, bc, {
        y: -(0.14 + 0.12 * len), z: 0.13, sy: 0.9 + 0.35 * len, sx: 0.95
      }));
      skull.add(box(0.22, 0.06, 0.06, bc, { y: -0.1, z: headR * 0.9 }));
      break;
    }
    case 'goatee':
      skull.add(box(0.2, 0.05, 0.05, bc, { y: -0.1, z: headR * 0.88 }));
      skull.add(box(0.045, 0.1, 0.05, bc, { x: -0.095, y: -0.16, z: headR * 0.82 }));
      skull.add(box(0.045, 0.1, 0.05, bc, { x: 0.095, y: -0.16, z: headR * 0.82 }));
      skull.add(sph(0.085, bc, { y: -0.24, z: headR * 0.7, sy: 0.85 }));
      break;
    case 'mustache':
      skull.add(box(0.19, 0.04, 0.05, bc, { y: -0.098, z: headR * 0.88 }));
      break;
    case 'stubble':
    case 'none':
      break;
  }

  // rectangular glasses
  if (def.glasses) {
    const gc = def.glasses.color;
    const t = 0.014 * def.glasses.weight;
    const gy = 0.05;
    const gz = headR * 0.94;
    const lensW = 0.17;
    const lensH = 0.125;
    for (const sx of [-1, 1]) {
      const cx = sx * 0.103;
      skull.add(box(lensW, t, 0.02, gc, { x: cx, y: gy + lensH / 2, z: gz }));
      skull.add(box(lensW, t, 0.02, gc, { x: cx, y: gy - lensH / 2, z: gz }));
      skull.add(box(t, lensH + t, 0.02, gc, { x: cx - sx * (lensW / 2), y: gy, z: gz }));
      skull.add(box(t, lensH + t, 0.02, gc, { x: cx + sx * (lensW / 2), y: gy, z: gz }));
      skull.add(box(t, 0.018, 0.26, gc, { x: sx * headR * 0.92, y: gy + 0.02, z: headR * 0.4 }));
    }
    skull.add(box(0.05, 0.016, 0.02, gc, { y: gy + 0.02, z: gz }));
  }

  // signature hat
  if (def.hat) {
    const { hat, spinner } = makeHat(def.hat, headR);
    hat.position.y = headR * (HAT_BASE[def.hat] + HAIR_PAD[def.hair]);
    skull.add(hat);
    if (spinner) head.userData.hatSpinner = spinner;
  }

  skull.scale.set(fw, fl, 1);
  skull.position.y = headY;
  head.add(skull);

  // neck
  head.add(cyl(0.085, 0.098, 0.18, shade(skin, -0.05), { y: headY - headR * fl - 0.02 }));

  return head;
}

/**
 * The hero. power picks proportions; def picks the head and outfit.
 * Fire form always switches to the classic white shirt + red overalls so the
 * power state stays readable, whoever is playing.
 */
export function makeHero(power: PowerState, def: CharacterDef = CLASSIC_BRO): THREE.Group {
  const classic = def.id === 'bro' || def.hair === 'cap';
  const fire = power === 'fire';
  const capCol = fire ? 0xf0efe0 : 0xe03c28;
  const shirtCol = fire ? 0xf0efe0 : classic ? 0xe03c28 : def.shirtColor;
  const overallCol = fire ? 0xe03c28 : def.overalls ?? 0x3858c8;
  const skin = classic ? HERO_COLORS.skin : def.skin;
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

  // outfit details (skipped in fire form, which uses the classic suit)
  if (!classic && !fire) {
    const ac = def.shirtAccent ?? shade(def.shirtColor, 0.3);
    const chestY = legH + torsoH * 0.78;
    switch (def.shirt) {
      case 'stripes':
        for (const dy of [-0.06, 0, 0.06]) {
          torso.add(box(torsoW * 0.95, 0.028, 0.325, ac, { y: chestY + dy }));
        }
        torso.add(box(0.16, 0.05, 0.06, def.shirtColor, { y: legH + torsoH + 0.01, z: 0.12, rx: 0.5 }));
        break;
      case 'polo':
        torso.add(box(0.16, 0.05, 0.08, shade(def.shirtColor, 0.12), { y: legH + torsoH + 0.005, z: 0.1, rx: 0.4 }));
        torso.add(box(0.03, torsoH * 0.3, 0.012, shade(def.shirtColor, -0.25), { y: chestY, z: 0.165 }));
        break;
      case 'zip':
        torso.add(box(0.025, torsoH * 0.42, 0.012, 0x8a8a92, { y: chestY, z: 0.165 }));
        torso.add(box(0.14, 0.05, 0.07, def.shirtAccent ?? 0xffffff, { y: legH + torsoH + 0.005, z: 0.09, rx: 0.4 }));
        break;
      case 'blazer':
        torso.add(box(0.16, torsoH * 0.44, 0.012, ac, { y: chestY, z: 0.165 }));
        torso.add(box(0.07, torsoH * 0.32, 0.02, shade(def.shirtColor, 0.15), { x: -0.11, y: chestY + 0.02, z: 0.16, rz: 0.25 }));
        torso.add(box(0.07, torsoH * 0.32, 0.02, shade(def.shirtColor, 0.15), { x: 0.11, y: chestY + 0.02, z: 0.16, rz: -0.25 }));
        break;
      case 'jacket':
        torso.add(box(0.22, 0.07, 0.16, shade(def.shirtColor, 0.1), { y: legH + torsoH + 0.01, z: 0.04 }));
        torso.add(box(0.025, torsoH * 0.42, 0.012, shade(def.shirtColor, -0.3), { y: chestY, z: 0.165 }));
        break;
      default:
        break;
    }
  }

  let head: THREE.Group;
  const headY = legH + torsoH + headR * 0.82;
  if (classic) {
    head = new THREE.Group();
    const face = sph(headR, skin, { y: headY });
    const nose = sph(0.075, shade(skin, -0.08), { y: headY - 0.02, z: headR * 0.92 });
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
  } else {
    head = makeCustomHead(def, headR, headY);
  }

  const body = new THREE.Group();
  body.add(legL, legR, armL, armR, torso, head);

  // flip pivot at the body's center of mass so the double-jump somersault
  // spins in place instead of sweeping around the feet
  const pivot = heroHeight(power) * 0.45;
  const flip = new THREE.Group();
  flip.position.y = pivot;
  body.position.y = -pivot;
  flip.add(body);

  const parts: Parts = { body, flip, legL, legR, armL, armR, torso, head };
  const hatSpin = head.userData.hatSpinner as THREE.Object3D | undefined;
  if (hatSpin) parts.hatSpin = hatSpin;
  const g = group(parts, flip);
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

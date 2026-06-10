// Per-theme environment: sky gradient, fog, lighting and background scenery.
// Everything is generated procedurally from the THEMES palette.

import * as THREE from 'three';
import { ROWS } from '../config';
import { ThemeDef, ThemeKey } from '../levels';
import { box, cone, cyl, mat, px, rng, shade, sph } from './common';

export interface EnvironmentHandles {
  /** Call once per frame with camera focus (world units) and time. */
  update(focusX: number, time: number): void;
  dispose(): void;
}

function gradientTexture(top: number, bottom: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, `#${top.toString(16).padStart(6, '0')}`);
  grad.addColorStop(1, `#${bottom.toString(16).padStart(6, '0')}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCloud(seed: number): THREE.Group {
  const r = rng(seed);
  const g = new THREE.Group();
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const s = 0.7 + r() * 0.9;
    g.add(sph(s, 0xffffff, {
      x: (i - n / 2) * 0.9 + r() * 0.4,
      y: (r() - 0.5) * 0.4,
      z: (r() - 0.5) * 0.6,
      sy: 0.62,
      castShadow: false
    }));
  }
  return g;
}

/** Sets scene.background/fog/lights and builds parallax scenery rows. */
export function buildEnvironment(
  scene: THREE.Scene,
  theme: ThemeDef,
  themeKey: ThemeKey,
  worldWpx: number,
  levelSeed: number
): EnvironmentHandles {
  const disposables: (() => void)[] = [];
  const worldW = px(worldWpx);
  const groundY = -(ROWS - 2); // top surface of typical ground rows (world units)

  // --- Sky + fog ---
  const skyTex = gradientTexture(theme.skyTop, theme.skyBottom);
  scene.background = skyTex;
  disposables.push(() => skyTex.dispose());
  const fogColor = new THREE.Color(theme.skyBottom).lerp(new THREE.Color(theme.skyTop), 0.35);
  scene.fog = new THREE.Fog(fogColor, 26, 78);

  // --- Lights ---
  const hemi = new THREE.HemisphereLight(
    new THREE.Color(theme.skyTop).lerp(new THREE.Color(0xffffff), 0.5),
    new THREE.Color(theme.ground.dark).lerp(new THREE.Color(0x202020), 0.4),
    theme.dark ? 0.85 : 1.25
  );
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, theme.dark ? 1.3 : 2.1);
  if (theme.dark) sun.color.set(0xbcc8ff);
  sun.position.set(6, 14, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 70;
  sun.shadow.camera.left = -24;
  sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -20;
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  // warm fill from the opposite side so shapes never go flat black
  const fill = new THREE.DirectionalLight(
    theme.dark ? 0x4858a0 : 0xfff0d8, theme.dark ? 0.5 : 0.55
  );
  fill.position.set(-8, 6, 6);
  scene.add(fill);

  // --- Celestial body ---
  if (!theme.dark || themeKey === 'night') {
    const isNight = themeKey === 'night';
    const discMat = new THREE.MeshBasicMaterial({
      color: isNight ? 0xf0f0e0 : 0xfff3c0,
      transparent: true,
      opacity: 0.95,
      fog: false
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(isNight ? 2.4 : 3.2, 24), discMat);
    disc.position.set(14, 16, -58);
    scene.add(disc);
    disposables.push(() => {
      disc.geometry.dispose();
      discMat.dispose();
    });
  }

  // --- Stars on dark themes ---
  if (theme.dark) {
    const r = rng(levelSeed * 7 + 3);
    const starGeo = new THREE.BufferGeometry();
    const pts: number[] = [];
    for (let i = 0; i < 160; i++) {
      pts.push(r() * (worldW + 80) - 40, 2 + r() * 30, -30 - r() * 40);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe8eeff, size: 0.14, sizeAttenuation: true, fog: false,
      transparent: true, opacity: 0.9
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);
    disposables.push(() => {
      starGeo.dispose();
      starMat.dispose();
    });
  }

  // --- Clouds (bright outdoor themes) ---
  const clouds: THREE.Group[] = [];
  if (!theme.dark && themeKey !== 'water') {
    const r = rng(levelSeed * 31 + 11);
    for (let i = 0; i < 9; i++) {
      const cl = makeCloud(levelSeed * 100 + i);
      cl.position.set(r() * worldW, -2 - r() * 9, -14 - r() * 18);
      cl.userData.drift = 0.12 + r() * 0.2;
      scene.add(cl);
      clouds.push(cl);
    }
  }

  // --- Background scenery rows (theme specific) ---
  const scenery = new THREE.Group();
  scene.add(scenery);
  const r = rng(levelSeed * 13 + 5);

  const addHill = (x: number, z: number, scale: number, color: number): void => {
    const h = sph(scale, color, { castShadow: false });
    h.position.set(x, groundY - scale * 0.45, z);
    h.scale.y = 0.62;
    h.receiveShadow = false;
    scenery.add(h);
  };

  const addPeak = (x: number, z: number, w: number, h: number, color: number): void => {
    const p = cone(w, h, color, { castShadow: false });
    p.position.set(x, groundY + h / 2 - 0.4, z);
    scenery.add(p);
  };

  switch (themeKey) {
    case 'grass':
    case 'night': {
      for (let x = -6; x < worldW + 10; x += 7 + r() * 6) {
        addHill(x, -9 - r() * 5, 2.6 + r() * 2.4, theme.hillNear);
        addHill(x + 3.5, -17 - r() * 6, 4.5 + r() * 3, theme.hillFar);
      }
      for (let x = -4; x < worldW + 8; x += 9 + r() * 8) {
        const t = new THREE.Group();
        const trunk = cyl(0.16, 0.2, 1.6, 0x6a4424, { y: 0.8, castShadow: false });
        const crown = sph(1.05, shade(theme.hillNear, -0.05), { y: 2.1, castShadow: false });
        t.add(trunk, crown);
        t.position.set(x, groundY, -5.5 - r() * 3);
        scenery.add(t);
      }
      break;
    }
    case 'underground': {
      for (let x = -4; x < worldW + 8; x += 3.5 + r() * 3) {
        const h = 2 + r() * 5;
        const st = cone(0.5 + r() * 0.5, h, shade(theme.hillNear, 0.15), { castShadow: false });
        st.position.set(x, 1 - h / 2 + r() * 2, -7 - r() * 9);
        st.rotation.x = Math.PI;
        scenery.add(st);
      }
      for (let x = -4; x < worldW + 8; x += 5 + r() * 5) {
        addPeak(x, -8 - r() * 8, 1 + r(), 2.5 + r() * 3, shade(theme.hillFar, 0.2));
      }
      break;
    }
    case 'sky': {
      for (let x = -6; x < worldW + 10; x += 6 + r() * 6) {
        const cl = makeCloud(levelSeed * 300 + x);
        cl.position.set(x, groundY + 1 - r() * 4, -9 - r() * 14);
        cl.scale.setScalar(1.4);
        scenery.add(cl);
      }
      break;
    }
    case 'water': {
      for (let x = -4; x < worldW + 8; x += 4 + r() * 4) {
        const ht = 1.2 + r() * 2.6;
        const c = cyl(0.16 + r() * 0.18, 0.3, ht, shade(0x2c8868, r() * 0.3 - 0.1), { castShadow: false });
        c.position.set(x, groundY + ht / 2 - 0.5, -6 - r() * 7);
        c.userData.sway = 0.5 + r();
        scenery.add(c);
      }
      for (let x = 0; x < worldW; x += 6 + r() * 7) {
        const f = new THREE.Group();
        const n = 2 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
          f.add(sph(0.5 + r() * 0.5, shade(0xe87898, r() * 0.4 - 0.2), {
            x: i * 0.8, y: r() * 0.7, castShadow: false
          }));
        }
        f.position.set(x, groundY - 0.2, -8 - r() * 6);
        scenery.add(f);
      }
      break;
    }
    case 'desert': {
      for (let x = -6; x < worldW + 10; x += 8 + r() * 7) {
        addHill(x, -10 - r() * 7, 3 + r() * 3, theme.hillFar);
      }
      for (let x = -4; x < worldW + 8; x += 7 + r() * 7) {
        const cactus = new THREE.Group();
        const trunk = cyl(0.22, 0.26, 2 + r(), 0x3c8848, { castShadow: false });
        trunk.position.y = 1.1;
        const armL = cyl(0.14, 0.14, 0.8, 0x3c8848, { x: -0.45, y: 1.4, rz: Math.PI / 2, castShadow: false });
        const armUp = cyl(0.14, 0.14, 0.7, 0x3c8848, { x: -0.8, y: 1.75, castShadow: false });
        cactus.add(trunk, armL, armUp);
        cactus.position.set(x, groundY, -5 - r() * 5);
        scenery.add(cactus);
      }
      break;
    }
    case 'ice': {
      for (let x = -6; x < worldW + 10; x += 5 + r() * 5) {
        addPeak(x, -9 - r() * 9, 1.6 + r() * 1.6, 4 + r() * 5, x % 2 === 0 ? theme.hillFar : theme.hillNear);
      }
      for (let x = -4; x < worldW + 8; x += 6 + r() * 6) {
        const tree = new THREE.Group();
        tree.add(
          cyl(0.1, 0.14, 0.5, 0x6a4424, { y: 0.25, castShadow: false }),
          cone(0.7, 1.3, 0xd8ecf8, { y: 1.1, castShadow: false }),
          cone(0.55, 1.0, 0xe8f4fc, { y: 1.7, castShadow: false })
        );
        tree.position.set(x, groundY, -4.5 - r() * 4);
        scenery.add(tree);
      }
      break;
    }
    case 'lava': {
      for (let x = -6; x < worldW + 10; x += 4 + r() * 4) {
        addPeak(x, -8 - r() * 9, 1.4 + r() * 1.8, 3 + r() * 4, shade(0x301014, 0.12));
      }
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xf86028, transparent: true, opacity: 0.16, fog: false });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(worldW + 60, 9), glowMat);
      glow.position.set(worldW / 2, groundY + 1.5, -12);
      scenery.add(glow);
      disposables.push(() => {
        glow.geometry.dispose();
        glowMat.dispose();
      });
      break;
    }
    case 'castle': {
      for (let x = -2; x < worldW + 6; x += 4.5 + r() * 3) {
        const col = new THREE.Group();
        col.add(
          cyl(0.5, 0.6, 9, shade(theme.ground.base, -0.35), { y: 4.5, castShadow: false }),
          box(1.5, 0.5, 1.5, shade(theme.ground.base, -0.25), { y: 9.2, castShadow: false })
        );
        col.position.set(x, groundY - 1, -7 - (x % 3));
        scenery.add(col);
      }
      for (let x = 2; x < worldW; x += 8 + r() * 6) {
        const torch = new THREE.Group();
        const flameMat = new THREE.MeshBasicMaterial({ color: 0xf8a020, fog: false });
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), flameMat);
        flame.position.y = 1.1;
        flame.userData.flicker = true;
        torch.add(cyl(0.07, 0.1, 1.0, 0x44343c, { y: 0.5, castShadow: false }), flame);
        torch.position.set(x, groundY + 2.5, -4.5);
        scenery.add(torch);
        disposables.push(() => flameMat.dispose());
      }
      break;
    }
  }

  // ground "apron" plane far below so pits read as deadly drops while the
  // horizon still looks grounded
  const apronMat = mat(shade(theme.ground.dark, -0.5));
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(worldW + 160, 60), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(worldW / 2, groundY - (themeKey === 'sky' ? 30 : 6.5), -32);
  apron.receiveShadow = false;
  scene.add(apron);
  disposables.push(() => apron.geometry.dispose());

  const flickers: THREE.Object3D[] = [];
  scenery.traverse((o) => {
    if (o.userData.flicker) flickers.push(o);
  });

  return {
    update(focusX: number, time: number): void {
      // keep the sun (and its shadow frustum) chasing the camera focus
      sun.position.set(focusX + 6, 14, 9);
      sun.target.position.set(focusX, 0, 0);
      for (const cl of clouds) {
        cl.position.x += (cl.userData.drift as number) * 0.016;
        if (cl.position.x > worldW + 30) cl.position.x = -20;
      }
      for (const f of flickers) {
        const s = 0.85 + 0.3 * Math.abs(Math.sin(time * 0.01 + f.position.x));
        f.scale.setScalar(s);
      }
      scenery.traverse((o) => {
        if (o.userData.sway) {
          o.rotation.z = Math.sin(time * 0.001 * (o.userData.sway as number)) * 0.12;
        }
      });
    },
    dispose(): void {
      scene.background = null;
      scene.fog = null;
      for (const d of disposables) d();
    }
  };
}

/** Translucent water volume + animated surface for swim levels. */
export function buildWaterVolume(
  scene: THREE.Scene,
  worldWpx: number,
  surfaceRow: number
): { update(time: number): void; dispose(): void } {
  const worldW = px(worldWpx);
  const surfaceY = -surfaceRow;
  const depth = ROWS - surfaceRow;

  const volMat = new THREE.MeshLambertMaterial({
    color: 0x2868c8,
    transparent: true,
    opacity: 0.32,
    depthWrite: false
  });
  const vol = new THREE.Mesh(new THREE.BoxGeometry(worldW + 8, depth, 14), volMat);
  vol.position.set(worldW / 2, surfaceY - depth / 2, -2);
  vol.renderOrder = 5;
  scene.add(vol);

  const surfGeo = new THREE.PlaneGeometry(worldW + 8, 14, Math.ceil(worldW / 2), 6);
  const surfMat = new THREE.MeshLambertMaterial({
    color: 0x68b8e8,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const surf = new THREE.Mesh(surfGeo, surfMat);
  surf.rotation.x = -Math.PI / 2;
  surf.position.set(worldW / 2, surfaceY, -2);
  surf.renderOrder = 6;
  scene.add(surf);
  const base = surfGeo.attributes.position.array.slice() as Float32Array;

  return {
    update(time: number): void {
      const pos = surfGeo.attributes.position;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        arr[i * 3 + 2] = Math.sin(time * 0.0022 + x * 0.8 + y * 0.6) * 0.09;
      }
      pos.needsUpdate = true;
    },
    dispose(): void {
      scene.remove(vol, surf);
      vol.geometry.dispose();
      volMat.dispose();
      surfGeo.dispose();
      surfMat.dispose();
    }
  };
}

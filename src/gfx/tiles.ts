// Procedural tile, background and UI textures.

import Phaser from 'phaser';
import { THEMES, ThemeKey } from '../levels';

function canvasTex(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

/** Deterministic PRNG so generated scenery is stable between runs. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

function shade(color: number, f: number): string {
  const r = Math.min(255, Math.max(0, Math.round(((color >> 16) & 0xff) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((color >> 8) & 0xff) * f)));
  const b = Math.min(255, Math.max(0, Math.round((color & 0xff) * f)));
  return `rgb(${r},${g},${b})`;
}

export function generateTiles(scene: Phaser.Scene): void {
  // Per-theme ground tiles
  (Object.keys(THEMES) as ThemeKey[]).forEach((t) => {
    const g = THEMES[t].ground;
    canvasTex(scene, `ground-${t}`, 16, 16, (ctx) => {
      const rnd = mulberry32(t.length * 7919 + 13);
      ctx.fillStyle = hex(g.base);
      ctx.fillRect(0, 0, 16, 16);
      // speckles
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = rnd() > 0.5 ? hex(g.dark) : shade(g.base, 1.15);
        ctx.fillRect(Math.floor(rnd() * 16), 4 + Math.floor(rnd() * 12), 2, 1);
      }
      // top surface strip
      ctx.fillStyle = hex(g.light);
      ctx.fillRect(0, 0, 16, 3);
      ctx.fillStyle = hex(g.accent);
      ctx.fillRect(0, 3, 16, 1);
      for (let x = 0; x < 16; x += 4) {
        ctx.fillRect(x + Math.floor(rnd() * 2), 2, 2, 2);
      }
      // edge shading
      ctx.fillStyle = hex(g.dark);
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(15, 0, 1, 16);
    });
  });

  canvasTex(scene, 'brick', 16, 16, (ctx) => {
    ctx.fillStyle = '#c86830';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#8a4018';
    // mortar
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 7, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(7, 1, 1, 6);
    ctx.fillRect(3, 8, 1, 7);
    ctx.fillRect(11, 8, 1, 7);
    ctx.fillStyle = '#e8965c';
    ctx.fillRect(0, 1, 16, 1);
  });

  canvasTex(scene, 'question', 16, 16, (ctx) => {
    ctx.fillStyle = '#e8a020';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#f8d060';
    ctx.fillRect(1, 1, 14, 2);
    ctx.fillRect(1, 1, 2, 14);
    ctx.fillStyle = '#8a5010';
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(15, 0, 1, 16);
    // rivets
    ctx.fillRect(1, 1, 1, 1);
    ctx.fillRect(14, 1, 1, 1);
    ctx.fillRect(1, 14, 1, 1);
    ctx.fillRect(14, 14, 1, 1);
    // question mark
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, 3, 6, 2);
    ctx.fillRect(9, 5, 2, 2);
    ctx.fillRect(7, 7, 3, 2);
    ctx.fillRect(7, 9, 2, 1);
    ctx.fillRect(7, 12, 2, 2);
  });

  canvasTex(scene, 'used', 16, 16, (ctx) => {
    ctx.fillStyle = '#8a6038';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#5c3c1c';
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(15, 0, 1, 16);
    ctx.fillRect(1, 1, 1, 1);
    ctx.fillRect(14, 1, 1, 1);
    ctx.fillRect(1, 14, 1, 1);
    ctx.fillRect(14, 14, 1, 1);
  });

  canvasTex(scene, 'metal', 16, 16, (ctx) => {
    ctx.fillStyle = '#9090a0';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#c0c0d0';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(0, 0, 2, 16);
    ctx.fillStyle = '#585868';
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillRect(14, 0, 2, 16);
    ctx.fillStyle = '#383844';
    ctx.fillRect(3, 3, 2, 2);
    ctx.fillRect(11, 3, 2, 2);
    ctx.fillRect(3, 11, 2, 2);
    ctx.fillRect(11, 11, 2, 2);
  });

  canvasTex(scene, 'gate', 16, 16, (ctx) => {
    ctx.fillStyle = '#6a5a78';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#48405a';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 8, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillStyle = '#8a7a98';
    ctx.fillRect(0, 1, 16, 1);
    ctx.fillRect(0, 9, 16, 1);
    ctx.fillStyle = '#e0c040';
    ctx.fillRect(6, 5, 4, 4);
  });

  canvasTex(scene, 'ice', 16, 16, (ctx) => {
    ctx.fillStyle = '#a8d8f0';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#d8f0ff';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(2, 4, 4, 2);
    ctx.fillRect(8, 9, 4, 2);
    ctx.fillStyle = '#68a0c8';
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillRect(14, 0, 2, 16);
  });

  canvasTex(scene, 'oneway', 16, 16, (ctx) => {
    ctx.fillStyle = '#c89048';
    ctx.fillRect(0, 0, 16, 6);
    ctx.fillStyle = '#f0c080';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillStyle = '#8a5c24';
    ctx.fillRect(0, 5, 16, 1);
    ctx.fillRect(3, 6, 2, 4);
    ctx.fillRect(11, 6, 2, 4);
  });

  canvasTex(scene, 'mover', 48, 8, (ctx) => {
    ctx.fillStyle = '#d8a050';
    ctx.fillRect(0, 0, 48, 8);
    ctx.fillStyle = '#f8d090';
    ctx.fillRect(0, 0, 48, 2);
    ctx.fillStyle = '#946428';
    ctx.fillRect(0, 6, 48, 2);
    for (let x = 4; x < 48; x += 8) ctx.fillRect(x, 2, 1, 4);
  });

  canvasTex(scene, 'faller', 32, 8, (ctx) => {
    ctx.fillStyle = '#b8b8c8';
    ctx.fillRect(0, 0, 32, 8);
    ctx.fillStyle = '#e0e0ec';
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillStyle = '#787888';
    ctx.fillRect(0, 6, 32, 2);
    ctx.fillStyle = '#585866';
    for (let x = 2; x < 32; x += 6) ctx.fillRect(x, 3, 2, 2);
  });

  // Pipes: left and right halves for top lip and body
  const pipeGreen = '#28a040';
  const pipeLight = '#70e088';
  const pipeDark = '#156828';
  canvasTex(scene, 'pipe-tl', 16, 16, (ctx) => {
    ctx.fillStyle = pipeGreen;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = pipeLight;
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(0, 0, 3, 16);
    ctx.fillStyle = pipeDark;
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillRect(13, 2, 1, 12);
  });
  canvasTex(scene, 'pipe-tr', 16, 16, (ctx) => {
    ctx.fillStyle = pipeGreen;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = pipeLight;
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillStyle = pipeDark;
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillRect(13, 0, 3, 16);
  });
  canvasTex(scene, 'pipe-bl', 16, 16, (ctx) => {
    ctx.fillStyle = pipeGreen;
    ctx.fillRect(2, 0, 14, 16);
    ctx.fillStyle = pipeLight;
    ctx.fillRect(2, 0, 3, 16);
    ctx.fillStyle = pipeDark;
    ctx.fillRect(14, 0, 1, 16);
  });
  canvasTex(scene, 'pipe-br', 16, 16, (ctx) => {
    ctx.fillStyle = pipeGreen;
    ctx.fillRect(0, 0, 14, 16);
    ctx.fillStyle = pipeDark;
    ctx.fillRect(11, 0, 3, 16);
  });

  canvasTex(scene, 'spike', 16, 16, (ctx) => {
    ctx.fillStyle = '#b0b0c0';
    for (const ox of [0, 8]) {
      ctx.beginPath();
      ctx.moveTo(ox, 16);
      ctx.lineTo(ox + 4, 4);
      ctx.lineTo(ox + 8, 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#707084';
    ctx.fillRect(0, 14, 16, 2);
  });

  canvasTex(scene, 'lava-top', 16, 16, (ctx) => {
    ctx.fillStyle = '#e84818';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#f8a020';
    ctx.fillRect(0, 0, 16, 3);
    ctx.fillRect(2, 5, 4, 2);
    ctx.fillRect(10, 8, 4, 2);
    ctx.fillStyle = '#f8e060';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(6, 1, 3, 1);
  });
  canvasTex(scene, 'lava-body', 16, 16, (ctx) => {
    ctx.fillStyle = '#c03010';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#e84818';
    ctx.fillRect(3, 4, 4, 3);
    ctx.fillRect(10, 10, 4, 3);
  });

  canvasTex(scene, 'cannon', 16, 16, (ctx) => {
    ctx.fillStyle = '#484858';
    ctx.fillRect(2, 2, 12, 14);
    ctx.fillStyle = '#686878';
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillStyle = '#888898';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillStyle = '#181820';
    ctx.fillRect(5, 4, 6, 3);
  });

  canvasTex(scene, 'firebase', 16, 16, (ctx) => {
    ctx.fillStyle = '#404048';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#202028';
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillRect(14, 0, 2, 16);
    ctx.fillStyle = '#f8a020';
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = '#f8e060';
    ctx.fillRect(7, 7, 2, 2);
  });

  canvasTex(scene, 'fireball', 8, 8, (ctx) => {
    ctx.fillStyle = '#e84818';
    ctx.fillRect(1, 1, 6, 6);
    ctx.fillStyle = '#f8a020';
    ctx.fillRect(2, 2, 4, 4);
    ctx.fillStyle = '#f8e060';
    ctx.fillRect(3, 3, 2, 2);
  });

  canvasTex(scene, 'spark', 4, 4, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 4);
  });

  canvasTex(scene, 'debris', 8, 8, (ctx) => {
    ctx.fillStyle = '#c86830';
    ctx.fillRect(0, 0, 8, 8);
    ctx.fillStyle = '#8a4018';
    ctx.fillRect(4, 4, 4, 4);
    ctx.fillRect(0, 0, 3, 3);
  });

  canvasTex(scene, 'bubble', 6, 6, (ctx) => {
    ctx.strokeStyle = 'rgba(220,240,255,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(3, 3, 2.2, 0, Math.PI * 2);
    ctx.stroke();
  });

  canvasTex(scene, 'white', 2, 2, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 2, 2);
  });

  canvasTex(scene, 'pole', 4, 128, (ctx) => {
    ctx.fillStyle = '#b8c0c8';
    ctx.fillRect(0, 0, 4, 128);
    ctx.fillStyle = '#788088';
    ctx.fillRect(3, 0, 1, 128);
    ctx.fillStyle = '#e8f0f8';
    ctx.fillRect(0, 0, 1, 128);
    ctx.fillStyle = '#f8d020';
    ctx.fillRect(-0, 0, 4, 4);
  });
}

export function generateBackgrounds(scene: Phaser.Scene): void {
  (Object.keys(THEMES) as ThemeKey[]).forEach((t, idx) => {
    const th = THEMES[t];
    canvasTex(scene, `sky-${t}`, 32, 272, (ctx) => {
      const top = th.skyTop;
      const bottom = th.skyBottom;
      for (let y = 0; y < 272; y++) {
        const f = y / 272;
        const r = Math.round(((top >> 16) & 0xff) * (1 - f) + ((bottom >> 16) & 0xff) * f);
        const g = Math.round(((top >> 8) & 0xff) * (1 - f) + ((bottom >> 8) & 0xff) * f);
        const b = Math.round((top & 0xff) * (1 - f) + (bottom & 0xff) * f);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(0, y, 32, 1);
      }
      if (th.dark) {
        const rnd = mulberry32(idx * 991 + 5);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < 24; i++) {
          ctx.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 150), 1, 1);
        }
      }
    });

    const makeHills = (key: string, color: number, seed: number, base: number, amp: number) => {
      canvasTex(scene, key, 240, 120, (ctx) => {
        const rnd = mulberry32(seed);
        const o1 = rnd() * 10;
        const o2 = rnd() * 10;
        ctx.fillStyle = hex(color);
        for (let x = 0; x < 240; x++) {
          const h =
            base +
            Math.sin((x / 240) * Math.PI * 4 + o1) * amp +
            Math.sin((x / 240) * Math.PI * 10 + o2) * (amp * 0.35);
          ctx.fillRect(x, Math.round(120 - h), 1, Math.round(h) + 1);
        }
      });
    };
    makeHills(`hills-far-${t}`, th.hillFar, idx * 131 + 7, 46, 22);
    makeHills(`hills-near-${t}`, th.hillNear, idx * 137 + 3, 28, 16);
  });

  canvasTex(scene, 'cloud', 40, 18, (ctx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    const blob = (x: number, y: number, r: number) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    blob(10, 12, 6);
    blob(19, 9, 8);
    blob(30, 12, 6);
    ctx.fillRect(6, 12, 28, 6);
  });
}

export function generateUi(scene: Phaser.Scene): void {
  const button = (key: string, draw: (ctx: CanvasRenderingContext2D) => void) => {
    canvasTex(scene, key, 56, 56, (ctx) => {
      ctx.fillStyle = 'rgba(20,22,40,0.5)';
      ctx.beginPath();
      ctx.arc(28, 28, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(28, 28, 25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      draw(ctx);
    });
  };

  const tri = (ctx: CanvasRenderingContext2D, pts: number[][]) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.closePath();
    ctx.fill();
  };

  button('btn-left', (ctx) => tri(ctx, [[36, 14], [36, 42], [16, 28]]));
  button('btn-right', (ctx) => tri(ctx, [[20, 14], [20, 42], [40, 28]]));
  button('btn-down', (ctx) => tri(ctx, [[14, 20], [42, 20], [28, 40]]));
  button('btn-a', (ctx) => {
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', 28, 30);
  });
  button('btn-b', (ctx) => {
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('B', 28, 30);
  });

  canvasTex(scene, 'btn-pause', 36, 36, (ctx) => {
    ctx.fillStyle = 'rgba(20,22,40,0.5)';
    ctx.fillRect(0, 0, 36, 36);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 34, 34);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(11, 9, 5, 18);
    ctx.fillRect(20, 9, 5, 18);
  });
}

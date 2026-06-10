// Procedural pixel-art sprites. Every sprite in the game is generated at boot
// from ASCII pixel maps, so the project ships zero binary assets and the art
// is fully original.

import Phaser from 'phaser';

export type PixMap = string[];
export type Palette = Record<string, string>;

/** Render an ASCII pixel map into a canvas texture. '.' and ' ' are transparent. */
export function pix(scene: Phaser.Scene, key: string, rows: PixMap, pal: Palette): void {
  if (scene.textures.exists(key)) return;
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  tex.refresh();
}

// --- Player palettes -------------------------------------------------------

const PAL_HERO: Palette = {
  R: '#e03c28', S: '#f8c8a0', B: '#3858c8', H: '#5c3418',
  Y: '#f8d838', K: '#181818', W: '#ffffff'
};

// Fire form: white cap and shirt, red overalls.
const PAL_HERO_FIRE: Palette = {
  R: '#f0efe0', S: '#f8c8a0', B: '#e03c28', H: '#5c3418',
  Y: '#f8d838', K: '#181818', W: '#ffffff'
};

// --- Small hero (16x16) ----------------------------------------------------

const SMALL_HEAD: PixMap = [
  '....RRRRRR......',
  '...RRRRRRRRRR...',
  '...HHHSSSKS.....',
  '..HSHSSSSKSS....',
  '..HSHHSSSKSSS...',
  '..HHSSSSKKKKK...',
  '....SSSSSSSS....'
];

const SMALL_TORSO: PixMap = [
  '...RRBRRBRR.....',
  '..RRRBRRBRRR....',
  '.RRRRBBBBRRRR...',
  '.SSRBBYYBBRSS...',
  '.SSSBBBBBBSSS...',
  '..SSBBBBBBSS....'
];

const SMALL_IDLE: PixMap = [
  ...SMALL_HEAD, ...SMALL_TORSO,
  '...BBB..BBB.....',
  '..HHHH..HHHH....',
  '.HHHHH..HHHHH...'
];

const SMALL_RUN0: PixMap = [
  ...SMALL_HEAD, ...SMALL_TORSO,
  '..BBB....BBB....',
  '.HHHH....HHHH...',
  'HHHH......HHHH..'
];

const SMALL_RUN1: PixMap = [
  ...SMALL_HEAD, ...SMALL_TORSO,
  '....BBBB........',
  '....HHHH........',
  '...HHHHH........'
];

const SMALL_JUMP: PixMap = [
  ...SMALL_HEAD,
  '...RRBRRBR.SS...',
  '..RRRBRRBRRR....',
  '.RRRRBBBBRRR....',
  '.SSRBBYYBBR.....',
  '.SSSBBBBBBB.....',
  '..SSBBBBBB......',
  '...BBB.BBB......',
  '..HHHH.HHHH.....',
  '..HHHH.HHHH.....'
];

const SMALL_DEAD: PixMap = [
  ...SMALL_HEAD,
  '.SS.RBRRBR.SS...',
  '..RRRBRRBRRR....',
  '..RRBBBBBBRR....',
  '...BBBBBBBB.....',
  '...BBBBBBBB.....',
  '..BBB....BBB....',
  '..BBB....BBB....',
  '.HHHH....HHHH...',
  '.HHHH....HHHH...'
];

// --- Big hero (16x24) ------------------------------------------------------

const BIG_HEAD: PixMap = [
  '....RRRRRR......',
  '...RRRRRRRRRR...',
  '...RRRRRRRRRR...',
  '...HHHSSSKS.....',
  '..HSHSSSSKSS....',
  '..HSHHSSSKSSS...',
  '..HHSSSSKKKKK...',
  '....SSSSSSSS....'
];

const BIG_TORSO: PixMap = [
  '...RRBRRBRR.....',
  '..RRRBRRBRRR....',
  '.RRRRBBBBRRRR...',
  '.RRRBBBBBBRRR...',
  '.SSRBBYYBBRSS...',
  '.SSSBBBBBBSSS...',
  '.SSBBBBBBBBSS...',
  '..SBBBBBBBBS....',
  '...BBBBBBBB.....',
  '...BBBBBBBB.....'
];

const BIG_IDLE: PixMap = [
  ...BIG_HEAD, ...BIG_TORSO,
  '...BBB..BBB.....',
  '...BBB..BBB.....',
  '...BBB..BBB.....',
  '..HHHH..HHHH....',
  '.HHHHH..HHHHH...',
  '.HHHHH..HHHHH...'
];

const BIG_RUN0: PixMap = [
  ...BIG_HEAD, ...BIG_TORSO,
  '..BBB....BBB....',
  '..BBB....BBB....',
  '.BBB......BBB...',
  '.HHHH......HHHH.',
  'HHHHH......HHHH.',
  'HHHHH......HHHH.'
];

const BIG_RUN1: PixMap = [
  ...BIG_HEAD, ...BIG_TORSO,
  '....BBBB........',
  '....BBBB........',
  '....BBBB........',
  '....HHHH........',
  '...HHHHH........',
  '...HHHHH........'
];

const BIG_JUMP: PixMap = [
  ...BIG_HEAD,
  '...RRBRRBR.SS...',
  '..RRRBRRBRRR....',
  '.RRRRBBBBRRR....',
  '.RRRBBBBBBRR....',
  '.SSRBBYYBBR.....',
  '.SSSBBBBBBB.....',
  '.SSBBBBBBBB.....',
  '..SBBBBBBBB.....',
  '...BBB.BBB......',
  '..BBBB.BBBB.....',
  '..HHHH.HHHH.....',
  '..HHHH.HHHH.....',
  '................',
  '................',
  '................',
  '................'
];

const BIG_CROUCH: PixMap = [
  '................', '................', '................', '................',
  '................', '................', '................', '................',
  '................', '................', '................', '................',
  ...BIG_HEAD,
  '..RRRBBBBRRR....',
  '.SSBBBBBBBBSS...',
  '..HHHH..HHHH....',
  '.HHHHH..HHHHH...'
];

// --- Enemies ---------------------------------------------------------------

const PAL_GRUB: Palette = { N: '#a85820', D: '#5c2c10', W: '#ffffff', K: '#181818' };

const GRUB_BODY: PixMap = [
  '......NNNN......',
  '....NNNNNNNN....',
  '...NNNNNNNNNN...',
  '..NNWKNNNNKWNN..',
  '.NNNNNNNNNNNNNN.',
  '.NNNNNNNNNNNNNN.',
  '.NNNNNNNNNNNNNN.',
  '..NNNNNNNNNNNN..',
  '..DDNNNNNNNNDD..'
];

const GRUB0: PixMap = [
  '................', '................', '................',
  ...GRUB_BODY,
  '.DDDD......DDDD.',
  '.DDDD......DDDD.',
  '................', '................'
];

const GRUB1: PixMap = [
  '................', '................', '................',
  ...GRUB_BODY,
  '...DDDD..DDDD...',
  '...DDDD..DDDD...',
  '................', '................'
];

const GRUB_FLAT: PixMap = [
  '................', '................', '................', '................',
  '................', '................', '................', '................',
  '................', '................',
  '..NNNNNNNNNNNN..',
  '.NNWKNNNNNNKWNN.',
  '.DDDDDDDDDDDDDD.',
  'DDDDDDDDDDDDDDDD',
  '................', '................'
];

const PAL_SHELLY: Palette = {
  Q: '#a8e870', E: '#30a838', e: '#1e7424', U: '#f0e0b0', K: '#181818'
};

const SHELLY0: PixMap = [
  '................', '................',
  '.........QQQ....',
  '........QQKQ....',
  '....EEEEQQQQ....',
  '..EEEEEEEEQQ....',
  '.EEeEEeEEeEE....',
  '.EEEEEEEEEEE....',
  '.eEEeEEeEEeE....',
  '..UUUUUUUUU.....',
  '..QQ..QQ........',
  '..QQ..QQ........',
  '................', '................', '................', '................'
];

const SHELLY1: PixMap = [
  '................', '................',
  '.........QQQ....',
  '........QQKQ....',
  '....EEEEQQQQ....',
  '..EEEEEEEEQQ....',
  '.EEeEEeEEeEE....',
  '.EEEEEEEEEEE....',
  '.eEEeEEeEEeE....',
  '..UUUUUUUUU.....',
  '...QQ..QQ.......',
  '...QQ..QQ.......',
  '................', '................', '................', '................'
];

const SHELL: PixMap = [
  '................',
  '....EEEEEEEE....',
  '..EEEEEEEEEEEE..',
  '.EEeEEeEEeEEeEE.',
  '.EEEEEEEEEEEEEE.',
  '.eEEeEEeEEeEEeE.',
  '..UUUUUUUUUUUU..',
  '...UUUUUUUUUU...',
  '................', '................', '................', '................'
];

const PAL_BUZZ: Palette = { W: '#e8f4ff', Z: '#f8d020', K: '#181818' };

const BUZZ0: PixMap = [
  '................', '................',
  '..WW......WW....',
  '.WWWW....WWWW...',
  '.WWWW....WWWW...',
  '..ZZZZZZZZZZ....',
  '.ZZKKZZZZKKZZ...',
  '.ZZZZKKKKZZZZ...',
  '.KKKKZZZZKKKK...',
  '..ZZZZZZZZZZ....',
  '...ZZZZZZZZ.....',
  '................', '................', '................', '................', '................'
];

const BUZZ1: PixMap = [
  '................', '................', '................', '................',
  '..WW......WW....',
  '..ZZZZZZZZZZ....',
  '.ZZKKZZZZKKZZ...',
  '.ZZZZKKKKZZZZ...',
  '.KKKKZZZZKKKK...',
  '..ZZZZZZZZZZ....',
  '...ZZZZZZZZ.....',
  '................', '................', '................', '................', '................'
];

const PAL_FISH: Palette = { P: '#f08828', W: '#ffffff', K: '#181818' };

const FISH0: PixMap = [
  '................', '................', '................',
  '......PPPPPP....',
  '..P..PPPPPPPP...',
  '..PPPPPPKWPPPP..',
  '..PPPPPPPPPPPP..',
  '..P..PPPPPPPP...',
  '......PPPPPP....',
  '................', '................', '................', '................',
  '................', '................', '................'
];

const FISH1: PixMap = [
  '................', '................', '................',
  '......PPPPPP....',
  '.....PPPPPPPP...',
  '..P.PPPPKWPPPP..',
  '..PPPPPPPPPPPP..',
  '.....PPPPPPPP...',
  '......PPPPPP....',
  '................', '................', '................', '................',
  '................', '................', '................'
];

const PAL_PLANT: Palette = { V: '#e03028', W: '#ffffff', T: '#2c9430', K: '#181818' };

const PLANT_STEM: PixMap = [
  '......TT........',
  '...T..TT..T.....',
  '...TTTTTTTT.....',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........',
  '......TT........'
];

const PLANT0: PixMap = [
  '.....VVVVV......',
  '...VVWVVVWVV....',
  '..VVVVVVVVVVV...',
  '..WWWWWWWWWWW...',
  '..VVVVVVVVVVV...',
  '...VVWVVVWVV....',
  '.....VVVVV......',
  ...PLANT_STEM
];

const PLANT1: PixMap = [
  '.....VVVVV......',
  '...VVWVVVWVV....',
  '..VVVVVVVVVVV...',
  '..WWWW...WWWW...',
  '..VVVV.K.VVVV...',
  '...VVWVVVWVV....',
  '.....VVVVV......',
  ...PLANT_STEM
];

const PAL_SPIKY: Palette = { O: '#e87820', D: '#8a4410', W: '#ffffff', K: '#181818' };

const SPIKY0: PixMap = [
  '................', '................', '................', '................',
  '..K..K..K..K....',
  '..KKK.KKK.KKK...',
  '..OOOOOOOOOOO...',
  '.OOWKOOOOOKWOO..',
  '.OOOOOOOOOOOOO..',
  '..OOOOOOOOOOO...',
  '..DD..DD..DD....',
  '................', '................', '................', '................', '................'
];

const SPIKY1: PixMap = [
  '................', '................', '................', '................',
  '..K..K..K..K....',
  '..KKK.KKK.KKK...',
  '..OOOOOOOOOOO...',
  '.OOWKOOOOOKWOO..',
  '.OOOOOOOOOOOOO..',
  '..OOOOOOOOOOO...',
  '...DD..DD..DD...',
  '................', '................', '................', '................', '................'
];

const PAL_BULLET: Palette = { K: '#383844', W: '#e8e8f0' };

const BULLET: PixMap = [
  '................',
  '....KKKKKKKK....',
  '..KKKKKKKKKKKK..',
  '.KKKKKKWWKKKKKK.',
  '.KKKKKKKKKKKKKK.',
  '..KKKKKKKKKKKK..',
  '....KKKKKKKK....',
  '................'
];

const PAL_BOSS: Palette = {
  Z: '#f8d020', Q: '#d8a868', E: '#287830', e: '#1a5420',
  K: '#181818', W: '#ffffff', V: '#e03028', U: '#e8d8a8', D: '#6a3c14', R: '#a01818'
};

const BOSS_TOP: PixMap = [
  '.....Z..Z..Z....................',
  '.....ZZZZZZZ....................',
  '....QQQQQQQQQ...................',
  '...QQWKQQQWKQQ..................',
  '...QQQQQQQQQQQ..................',
  '...QQRRRRRRRQQ..................',
  '....QQQQQQQQQ...................',
  '......QQQQQ..K..K..K............',
  '.....QQQQQ..KKKKKKKKKK..........',
  '....EEEEEEEEEEEEEEEEEEEE........',
  '...EEeEEeEEeEEeEEeEEeEEE........',
  '..EEEEEEEEEEEEEEEEEEEEEE........',
  '..eEEeEEeEEeEEeEEeEEeEEe........',
  '..EEEEEEEEEEEEEEEEEEEEEE........',
  '...UUUUUUUUUUUUUUUUUUUU.........',
  '..QQQ.UUUUUUUUUUUUUU.QQQ........',
  '..QQQ..UUUUUUUUUUUU..QQQ........'
];

const BOSS0: PixMap = [
  ...BOSS_TOP,
  '...DDDD..DDDD..DDDD.............',
  '..DDDDD..DDDD..DDDDD............',
  '................................'
];

const BOSS1: PixMap = [
  ...BOSS_TOP,
  '....DDDD.DDDD.DDDD..............',
  '....DDDD.DDDD.DDDD..............',
  '................................'
];

// --- Items -------------------------------------------------------------

const PAL_COIN: Palette = { C: '#c89010', c: '#f8d020', W: '#fff8d0' };

const COIN0: PixMap = [
  '................', '................', '................',
  '.....CCCCCC.....',
  '....CccccccC....',
  '...CcWWcccccC...',
  '...CccccccccC...',
  '...CccccccccC...',
  '...CccccccccC...',
  '...CccccccccC...',
  '....CccccccC....',
  '.....CCCCCC.....',
  '................', '................', '................', '................'
];

const COIN1: PixMap = [
  '................', '................', '................',
  '......CCCC......',
  '.....CccccC.....',
  '....CcWccccC....',
  '....CccccccC....',
  '....CccccccC....',
  '....CccccccC....',
  '....CccccccC....',
  '.....CccccC.....',
  '......CCCC......',
  '................', '................', '................', '................'
];

const COIN2: PixMap = [
  '................', '................', '................',
  '.......CC.......',
  '.......CC.......',
  '.......CC.......',
  '.......CC.......',
  '.......CC.......',
  '.......CC.......',
  '.......CC.......',
  '.......CC.......',
  '.......CC.......',
  '................', '................', '................', '................'
];

const PAL_SHROOM_RED: Palette = { R: '#e03c28', W: '#ffffff', U: '#f8d8a8', K: '#181818' };
const PAL_SHROOM_GREEN: Palette = { R: '#28a838', W: '#ffffff', U: '#f8d8a8', K: '#181818' };

const SHROOM: PixMap = [
  '................', '................',
  '.....RRRRRR.....',
  '...RRWWRRRRRR...',
  '..RRWWRRRRWWRR..',
  '.RRRRRRRRRRRRRR.',
  '.RRWWRRRRRRWWRR.',
  '.RRRRRRRRRRRRRR.',
  '..UUUUUUUUUUUU..',
  '...UUKUUUUKUU...',
  '...UUUUUUUUUU...',
  '....UUUUUUUU....',
  '................', '................', '................', '................'
];

const PAL_FLOWER: Palette = { V: '#e85820', W: '#ffffff', Z: '#f8d020', T: '#2c9430' };

const FLOWER: PixMap = [
  '................',
  '.....VVVVVV.....',
  '....VWWWWWWV....',
  '....VWZZZZWV....',
  '....VWZZZZWV....',
  '....VWWWWWWV....',
  '.....VVVVVV.....',
  '.......TT.......',
  '...TT..TT..TT...',
  '....TTTTTTTT....',
  '.......TT.......',
  '.......TT.......',
  '................', '................', '................', '................'
];

const PAL_STAR: Palette = { Z: '#f8d020', K: '#181818' };

const STAR: PixMap = [
  '................', '................',
  '.......ZZ.......',
  '......ZZZZ......',
  '......ZZZZ......',
  '.ZZZZZZZZZZZZZZ.',
  '..ZZZZZZZZZZZZ..',
  '...ZZZKZZKZZZ...',
  '....ZZZZZZZZ....',
  '...ZZZZZZZZZZ...',
  '..ZZZZ....ZZZZ..',
  '.ZZZ........ZZZ.',
  '................', '................', '................', '................'
];

const PAL_SPRING: Palette = { M: '#c8c8d8', m: '#888898' };

const SPRING_EXT: PixMap = [
  '................', '................', '................', '................',
  '................', '................',
  '..MMMMMMMMMMMM..',
  '.....mm..mm.....',
  '....mm..mm......',
  '.....mm..mm.....',
  '....mm..mm......',
  '..MMMMMMMMMMMM..',
  '................', '................', '................', '................'
];

const SPRING_CMP: PixMap = [
  '................', '................', '................', '................',
  '................', '................', '................', '................',
  '................',
  '..MMMMMMMMMMMM..',
  '....mmm.mmm.....',
  '..MMMMMMMMMMMM..',
  '................', '................', '................', '................'
];

const PAL_FLAG: Palette = { V: '#e03028', M: '#c8c8d8', W: '#ffffff' };

const FLAG_PENNANT: PixMap = [
  'VVVVVVVVVV......',
  'VVVVVVVV........',
  'VVVVVV..........',
  'VVVV............',
  'VV..............'
];

const CHECKPOINT = (flagColor: string): { map: PixMap; pal: Palette } => ({
  pal: { M: '#c8c8d8', V: flagColor },
  map: [
    '................', '................',
    '.......M........',
    '.......MVVVV....',
    '.......MVVVV....',
    '.......MVV......',
    '.......M........',
    '.......M........',
    '.......M........',
    '.......M........',
    '.......M........',
    '.......M........',
    '.......M........',
    '.......M........',
    '......MMM.......',
    '................'
  ]
});

/** Generate every character/item sprite texture. */
export function generateSprites(scene: Phaser.Scene): void {
  // Hero: small, big and fire variants
  pix(scene, 'h-s-idle', SMALL_IDLE, PAL_HERO);
  pix(scene, 'h-s-run0', SMALL_RUN0, PAL_HERO);
  pix(scene, 'h-s-run1', SMALL_RUN1, PAL_HERO);
  pix(scene, 'h-s-jump', SMALL_JUMP, PAL_HERO);
  pix(scene, 'h-s-dead', SMALL_DEAD, PAL_HERO);
  pix(scene, 'h-b-idle', BIG_IDLE, PAL_HERO);
  pix(scene, 'h-b-run0', BIG_RUN0, PAL_HERO);
  pix(scene, 'h-b-run1', BIG_RUN1, PAL_HERO);
  pix(scene, 'h-b-jump', BIG_JUMP, PAL_HERO);
  pix(scene, 'h-b-crouch', BIG_CROUCH, PAL_HERO);
  pix(scene, 'h-f-idle', BIG_IDLE, PAL_HERO_FIRE);
  pix(scene, 'h-f-run0', BIG_RUN0, PAL_HERO_FIRE);
  pix(scene, 'h-f-run1', BIG_RUN1, PAL_HERO_FIRE);
  pix(scene, 'h-f-jump', BIG_JUMP, PAL_HERO_FIRE);
  pix(scene, 'h-f-crouch', BIG_CROUCH, PAL_HERO_FIRE);

  // Enemies
  pix(scene, 'grub0', GRUB0, PAL_GRUB);
  pix(scene, 'grub1', GRUB1, PAL_GRUB);
  pix(scene, 'grub-flat', GRUB_FLAT, PAL_GRUB);
  pix(scene, 'shelly0', SHELLY0, PAL_SHELLY);
  pix(scene, 'shelly1', SHELLY1, PAL_SHELLY);
  pix(scene, 'shell', SHELL, PAL_SHELLY);
  pix(scene, 'buzz0', BUZZ0, PAL_BUZZ);
  pix(scene, 'buzz1', BUZZ1, PAL_BUZZ);
  pix(scene, 'fish0', FISH0, PAL_FISH);
  pix(scene, 'fish1', FISH1, PAL_FISH);
  pix(scene, 'plant0', PLANT0, PAL_PLANT);
  pix(scene, 'plant1', PLANT1, PAL_PLANT);
  pix(scene, 'spiky0', SPIKY0, PAL_SPIKY);
  pix(scene, 'spiky1', SPIKY1, PAL_SPIKY);
  pix(scene, 'bullet', BULLET, PAL_BULLET);
  pix(scene, 'boss0', BOSS0, PAL_BOSS);
  pix(scene, 'boss1', BOSS1, PAL_BOSS);

  // Items
  pix(scene, 'coin0', COIN0, PAL_COIN);
  pix(scene, 'coin1', COIN1, PAL_COIN);
  pix(scene, 'coin2', COIN2, PAL_COIN);
  pix(scene, 'shroom', SHROOM, PAL_SHROOM_RED);
  pix(scene, 'shroom-1up', SHROOM, PAL_SHROOM_GREEN);
  pix(scene, 'flower', FLOWER, PAL_FLOWER);
  pix(scene, 'star', STAR, PAL_STAR);
  pix(scene, 'spring0', SPRING_EXT, PAL_SPRING);
  pix(scene, 'spring1', SPRING_CMP, PAL_SPRING);
  pix(scene, 'flag-pennant', FLAG_PENNANT, PAL_FLAG);
  const cpOff = CHECKPOINT('#888898');
  const cpOn = CHECKPOINT('#e03028');
  pix(scene, 'checkpoint0', cpOff.map, cpOff.pal);
  pix(scene, 'checkpoint1', cpOn.map, cpOn.pal);
}

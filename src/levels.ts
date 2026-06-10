// Level definitions. Pure data module (no Phaser imports) so it is unit-testable.
//
// Maps are built from "screens": blocks of 17 rows x 20 columns that are
// concatenated horizontally. This guarantees vertical alignment and keeps
// every level readable and easy to edit.
//
// LEGEND
//   (space) empty
//   X  solid ground (theme texture)        #  solid block (metal/stone)
//   I  ice block (solid)                   B  brick (breakable when big)
//   ?  question block: coin                M  question block: powerup
//   *  question block: star                k  brick: multi-coin
//   h  hidden block: 1-up                  -  one-way platform
//   (  pipe top left   )  pipe top right   [  pipe body left  ]  pipe body right
//   W  warp pipe top-left (warps pair up in order of appearance: 0<->1, 2<->3)
//   ^  spikes                              s  spring
//   L  lava surface    l  lava body        =  moving platform (horizontal)
//   |  moving platform (vertical)          F  falling platform
//   r  firebar anchor (solid + rotating fire)
//   c  cannon (solid, fires bullets)       o  coin
//   C  checkpoint                          G  goal flagpole base
//   1  player start                        D  boss gate (solid until boss dies)
//   g  grub (walker)                       K  shelly (stomp into shell)
//   b  buzz (flyer; rendered as fish in water levels)
//   P  plant (rises from pipes)            Y  spiky (cannot be stomped)
//   R  boss

import { ROWS } from './config';

export type ThemeKey =
  | 'grass'
  | 'night'
  | 'underground'
  | 'sky'
  | 'water'
  | 'desert'
  | 'ice'
  | 'lava'
  | 'castle';

export interface ThemeDef {
  name: string;
  skyTop: number;
  skyBottom: number;
  hillFar: number;
  hillNear: number;
  ground: { base: number; dark: number; light: number; accent: number };
  music: 'overworld' | 'underground' | 'water' | 'castle' | 'boss';
  fish?: boolean;
  dark?: boolean;
}

export const THEMES: Record<ThemeKey, ThemeDef> = {
  grass: {
    name: 'grass', skyTop: 0x63a8ff, skyBottom: 0xa8d8ff, hillFar: 0x7ec850, hillNear: 0x4ca33c,
    ground: { base: 0xb06a3c, dark: 0x7a4220, light: 0x52c437, accent: 0x2f8c22 }, music: 'overworld'
  },
  night: {
    name: 'night', skyTop: 0x1a1c3c, skyBottom: 0x3c3f78, hillFar: 0x2c5a34, hillNear: 0x1e4026,
    ground: { base: 0x8a5430, dark: 0x5c3418, light: 0x3a9a2c, accent: 0x256e1a }, music: 'overworld', dark: true
  },
  underground: {
    name: 'underground', skyTop: 0x10101c, skyBottom: 0x181a2a, hillFar: 0x20223a, hillNear: 0x282c48,
    ground: { base: 0x3c6ab0, dark: 0x24437a, light: 0x5c8ad0, accent: 0x456f9e }, music: 'underground', dark: true
  },
  sky: {
    name: 'sky', skyTop: 0x4a90e0, skyBottom: 0x9cd8ff, hillFar: 0xc8e8ff, hillNear: 0xffffff,
    ground: { base: 0xd8d8e8, dark: 0x9a9ab8, light: 0xffffff, accent: 0xbcbcd8 }, music: 'overworld'
  },
  water: {
    name: 'water', skyTop: 0x1c5aa8, skyBottom: 0x0c2c58, hillFar: 0x174a8c, hillNear: 0x123c74,
    ground: { base: 0xc8a050, dark: 0x8a6c30, light: 0xe8cc80, accent: 0xb08840 }, music: 'water', fish: true
  },
  desert: {
    name: 'desert', skyTop: 0xffc868, skyBottom: 0xffe8a8, hillFar: 0xe8b868, hillNear: 0xc89448,
    ground: { base: 0xe0b868, dark: 0xa88038, light: 0xf8d890, accent: 0xd0a850 }, music: 'overworld'
  },
  ice: {
    name: 'ice', skyTop: 0x88c8e8, skyBottom: 0xd8f0ff, hillFar: 0xb8dff5, hillNear: 0x90c4e4,
    ground: { base: 0x68a8d8, dark: 0x3c78a8, light: 0xb8e0f8, accent: 0x88c0e8 }, music: 'overworld'
  },
  lava: {
    name: 'lava', skyTop: 0x2c1018, skyBottom: 0x581c20, hillFar: 0x401418, hillNear: 0x301014,
    ground: { base: 0x585868, dark: 0x343440, light: 0x787888, accent: 0x4a4a58 }, music: 'castle', dark: true
  },
  castle: {
    name: 'castle', skyTop: 0x181018, skyBottom: 0x2c1c28, hillFar: 0x241620, hillNear: 0x1c121c,
    ground: { base: 0x787888, dark: 0x44444f, light: 0x9898a8, accent: 0x60606e }, music: 'boss', dark: true
  }
};

export interface LevelDef {
  name: string;
  theme: ThemeKey;
  time: number;
  /** Row index of the water surface; everything below is swimmable. */
  water?: number;
  /** Ground friction multiplier (1 = normal, lower = slippery). */
  friction?: number;
  map: string[];
}

const E = '                    ';
const G = 'XXXXXXXXXXXXXXXXXXXX';

type RowSpec = Record<number, string>;

/** Build one 17x20 screen. Throws at module load if a row has a bad width. */
function scr(rows: RowSpec = {}): string[] {
  const out: string[] = [];
  for (let r = 0; r < ROWS; r++) {
    const row = rows[r] ?? E;
    if (row.length !== 20) {
      throw new Error(`screen row ${r} must be 20 chars, got ${row.length}: "${row}"`);
    }
    out.push(row);
  }
  return out;
}

/** Concatenate screens horizontally into a full level map. */
function lvl(...screens: string[][]): string[] {
  const rows: string[] = [];
  for (let r = 0; r < ROWS; r++) rows.push(screens.map((s) => s[r]).join(''));
  return rows;
}

const FLAT = scr({ 15: G, 16: G });

const FLAG_END = scr({
  12: '   XX               ',
  13: '   XXXX             ',
  14: '   XXXXX    G       ',
  15: G,
  16: G
});

// ---------------------------------------------------------------------------
// Level 1 - GREEN HILLS (tutorial: move, jump, blocks, first enemies)
// ---------------------------------------------------------------------------
const L1 = lvl(
  scr({ 12: '          oooo      ', 14: '  1                 ', 15: G, 16: G }),
  scr({ 11: '  ?   B?MB          ', 14: '              g     ', 15: G, 16: G }),
  scr({ 11: '              oooo  ', 12: '        P           ', 13: '        ()          ', 14: '        []          ', 15: G, 16: G }),
  scr({ 12: '      oooo          ', 14: '              g     ', 15: 'XXXXXX    XXXXXXXXXX', 16: 'XXXXXX    XXXXXXXXXX' }),
  scr({ 8: '     B*B            ', 11: '    B?M?B           ', 14: '           K   g    ', 15: G, 16: G }),
  scr({ 12: '        XX          ', 13: '      XXXX          ', 14: '    XXXXXX          ', 15: 'XXXXXXXXXXXX    XXXX', 16: 'XXXXXXXXXXXX    XXXX' }),
  scr({ 11: '      k             ', 13: '          o o o o   ', 14: ' C       g    g     ', 15: G, 16: G }),
  scr({ 9: '           ooo      ', 13: '    ()              ', 14: '    []      s       ', 15: G, 16: G }),
  FLAG_END
);

// ---------------------------------------------------------------------------
// Level 2 - PIPE WORKS (pipes, plants, warp pipe secret)
// ---------------------------------------------------------------------------
const L2 = lvl(
  scr({ 12: '        oooo        ', 14: '  1                 ', 15: G, 16: G }),
  scr({ 12: '              P     ', 13: '    ()        ()    ', 14: '    []   g    []    ', 15: G, 16: G }),
  scr({ 11: '        ()          ', 12: '        []          ', 13: '        []          ', 14: '  K     []          ', 15: 'XXXXXXXXXXXX   XXXXX', 16: 'XXXXXXXXXXXX   XXXXX' }),
  scr({ 11: '   B?B              ', 13: '          W)        ', 14: '          []    g   ', 15: G, 16: G }),
  scr({ 10: '                 ooo', 12: '    P               ', 13: '    ()    ()        ', 14: '    []  Y []        ', 15: G, 16: G }),
  scr({ 8: '              ooo   ', 14: ' C         s        ', 15: G, 16: G }),
  scr({ 11: '         ()         ', 12: '   ()    []    ()   ', 13: '   []    []    []   ', 14: '   []    []    []   ', 15: 'XX                XX', 16: 'XX                XX' }),
  scr({ 2: '    W)              ', 3: '    [] oooooo       ', 4: '   ##########       ', 14: '        g    g      ', 15: G, 16: G }),
  scr({ 11: '     B B B          ', 14: '   K     K      g   ', 15: G, 16: G }),
  FLAG_END
);

// ---------------------------------------------------------------------------
// Level 3 - UNDER THE HILLS (underground: brick mazes, secrets)
// ---------------------------------------------------------------------------
const L3 = lvl(
  scr({ 0: G, 1: G, 12: '      ooo           ', 14: '  1                 ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 8: '    BBBBBBBB        ', 11: '        BkB         ', 14: '      g      g      ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 7: '       oooo         ', 8: '      BBBBBB        ', 14: '        K           ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 10: '      h             ', 12: '      ooooo         ', 15: 'XXXXXX     XXXXXXXXX', 16: 'XXXXXX     XXXXXXXXX' }),
  scr({ 0: G, 1: G, 11: '     B*B   BBB      ', 14: '          g  g  g   ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 11: '        k k         ', 14: ' C                  ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 12: '     X     X        ', 13: '     X     X        ', 14: '     X  Y  X        ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 9: '      oooooo        ', 10: '      ------        ', 14: '    K        K      ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 14: '      G             ', 15: G, 16: G })
);

// ---------------------------------------------------------------------------
// Level 4 - SKY BRIDGES (platforming over the void)
// ---------------------------------------------------------------------------
const L4 = lvl(
  scr({ 13: '            ----    ', 14: '  1                 ', 15: 'XXXXXXXXXX          ', 16: 'XXXXXXXXXX          ' }),
  scr({ 9: '          b         ', 11: '        ----        ', 12: '              ----  ', 13: '  ----              ' }),
  scr({ 10: '      ooo           ', 12: '    =        =      ' }),
  scr({ 8: '            b       ', 12: '  FF   FF   FF      ' }),
  scr({ 7: '         ooo        ', 14: ' C        s         ', 15: 'XXXXXXXXXXXXXXX     ', 16: 'XXXXXXXXXXXXXXX     ' }),
  scr({ 9: '       oo           ', 12: '    |         |     ' }),
  scr({ 8: '      b      b      ', 11: '   BB    BB    BB   ' }),
  scr({ 7: '              ooo   ', 9: '              =     ', 11: '         FF         ', 13: '   =                ' }),
  scr({ 8: '   B*B              ', 10: '        ----        ', 12: '              ----  ' }),
  scr({ 14: '        G           ', 15: G, 16: G })
);

// ---------------------------------------------------------------------------
// Level 5 - SUNSET RIDGE (cannons, shells, spikes at dusk)
// ---------------------------------------------------------------------------
const L5 = lvl(
  scr({ 12: '        oooo        ', 14: '  1                 ', 15: G, 16: G }),
  scr({ 12: '        c           ', 13: '        #           ', 14: '        #      g    ', 15: G, 16: G }),
  scr({ 11: '   B?B   B?B        ', 14: '        K     K     ', 15: G, 16: G }),
  scr({ 14: '     ^^^            ', 15: 'XXXXXXXXXX    XXXXXX', 16: 'XXXXXXXXXX    XXXXXX' }),
  scr({ 11: '   M                ', 12: '        c     c     ', 13: '        #     #     ', 14: '        #     #     ', 15: G, 16: G }),
  scr({ 11: '        B*B         ', 14: ' C                  ', 15: G, 16: G }),
  scr({ 12: '     ooooo          ', 14: '    Y    Y    Y     ', 15: G, 16: G }),
  scr({ 12: '   c        c       ', 13: '   #        #       ', 14: '   #        #       ', 15: 'XXXXXX  XXXXXX  XXXX', 16: 'XXXXXX  XXXXXX  XXXX' }),
  scr({ 14: '  K   g  g  g       ', 15: G, 16: G }),
  FLAG_END
);

// ---------------------------------------------------------------------------
// Level 6 - CORAL CAVERN (underwater: swim physics, fish, urchins)
// ---------------------------------------------------------------------------
const L6 = lvl(
  scr({ 12: '      oooo          ', 14: '  1                 ', 15: G, 16: G }),
  scr({ 10: '        b           ', 12: '    XX              ', 13: '    XX     b        ', 15: G, 16: G }),
  scr({ 11: '      X     X       ', 12: '      X     X       ', 13: '      X  o  X       ', 14: '      X  o  X       ', 15: G, 16: G }),
  scr({ 5: '       ooooo        ', 14: '     Y     Y        ', 15: G, 16: G }),
  scr({ 6: '     XXXXXXX        ', 7: '     XXXXXXX        ', 12: '       b   b        ', 15: G, 16: G }),
  scr({ 11: '          M         ', 14: ' C                  ', 15: G, 16: G }),
  scr({ 9: '     X       X      ', 10: '     X       X      ', 11: '     X       X      ', 12: '     X       X      ', 13: '     X       X      ', 14: '     X   Y   X      ', 15: G, 16: G }),
  scr({ 8: '      o  o  o       ', 10: '    o  o  o  o      ', 12: '      b    b        ', 15: G, 16: G }),
  scr({ 14: '        G           ', 15: G, 16: G })
);

// ---------------------------------------------------------------------------
// Level 7 - DUNE DASH (fast desert run)
// ---------------------------------------------------------------------------
const L7 = lvl(
  scr({ 12: '        ooooo       ', 14: '  1                 ', 15: G, 16: G }),
  scr({ 14: '    g  g  g  g      ', 15: G, 16: G }),
  scr({ 14: '      ^^^^   s      ', 15: G, 16: G }),
  scr({ 11: '    ()              ', 12: '    []    P         ', 13: '    []    ()        ', 14: '    []    []        ', 15: G, 16: G }),
  scr({ 10: '             ooo    ', 12: '   c                ', 13: '   #                ', 14: '   #        K       ', 15: G, 16: G }),
  scr({ 11: '       M            ', 14: ' C                  ', 15: G, 16: G }),
  scr({ 12: '    oo    oo    oo  ', 15: 'XXXX  XXXX  XXXX  XX', 16: 'XXXX  XXXX  XXXX  XX' }),
  scr({ 11: '     BBBB?BBBB      ', 14: '      Y      Y      ', 15: G, 16: G }),
  scr({ 8: '          ooo       ', 14: '   s   g     g      ', 15: G, 16: G }),
  FLAG_END
);

// ---------------------------------------------------------------------------
// Level 8 - FROST PEAK (slippery ice, falling platforms)
// ---------------------------------------------------------------------------
const L8 = lvl(
  scr({ 12: '        oooo        ', 14: '  1                 ', 15: G, 16: G }),
  scr({ 9: '            b       ', 12: '        III         ', 14: '   III              ', 15: G, 16: G }),
  scr({ 11: '       ooooo        ', 15: 'XXXXXXX     XXXXXXXX', 16: 'XXXXXXX     XXXXXXXX' }),
  scr({ 14: '    K        K      ', 15: G, 16: G }),
  scr({ 12: '   FF   FF   FF     ', 15: 'XXXX            XXXX', 16: 'XXXX            XXXX' }),
  scr({ 11: '          M         ', 14: ' C                  ', 15: G, 16: G }),
  scr({ 11: '     I     I        ', 12: '     I     I        ', 13: '     I     I        ', 14: '     I  b  I        ', 15: G, 16: G }),
  scr({ 12: '       oooo         ', 14: '        ^^^         ', 15: G, 16: G }),
  scr({ 9: '     I*I            ', 12: '   III   III   III  ', 15: 'XX                XX', 16: 'XX                XX' }),
  FLAG_END
);

// ---------------------------------------------------------------------------
// Level 9 - MAGMA WORKS (lava, firebars, moving platforms)
// ---------------------------------------------------------------------------
const L9 = lvl(
  scr({ 12: '        oooo        ', 14: '  1                 ', 15: G, 16: G }),
  scr({ 13: '        ##          ', 15: 'XXXXXXLLLLLLXXXXXXXX', 16: 'XXXXXXllllllXXXXXXXX' }),
  scr({ 9: '        ooo         ', 12: '         r          ', 15: G, 16: G }),
  scr({ 12: '     =      =       ', 15: 'XXXLLLLLLLLLLLLLXXXX', 16: 'XXXlllllllllllllXXXX' }),
  scr({ 10: '       Y            ', 11: '      ####          ', 14: '             Y      ', 15: G, 16: G }),
  scr({ 11: '      M             ', 12: '             c      ', 13: '             #      ', 14: ' C           #      ', 15: G, 16: G }),
  scr({ 8: '      oo    oo      ', 12: '     |       |      ', 15: 'XXXLLLLLLLLLLLLLXXXX', 16: 'XXXlllllllllllllXXXX' }),
  scr({ 10: '     r        r     ', 15: G, 16: G }),
  scr({ 12: '   FF    FF    FF   ', 15: 'XXLLLLLLLLLLLLLLLLXX', 16: 'XXllllllllllllllllXX' }),
  scr({ 12: '   ##               ', 13: '   ####             ', 14: '   #####    G       ', 15: G, 16: G })
);

// ---------------------------------------------------------------------------
// Level 10 - THE KING'S KEEP (castle gauntlet + boss fight)
// ---------------------------------------------------------------------------
const L10 = lvl(
  scr({ 0: G, 1: G, 14: '  1                 ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 12: '      r      r      ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 13: '     ##    ##       ', 15: 'XXXLLLLLLLLLLLLXXXXX', 16: 'XXXllllllllllllXXXXX' }),
  scr({ 0: G, 1: G, 9: G, 14: ' C  ^^^   ^^^       ', 15: G, 16: G }),
  scr({ 0: G, 1: G, 12: '        r     c     ', 13: '              #     ', 14: '              #     ', 15: G, 16: G }),
  scr({
    0: G, 1: G,
    2: '                ##  ', 3: '                ##  ', 4: '                ##  ',
    5: '                ##  ', 6: '                ##  ', 7: '                ##  ',
    8: '                ##  ', 9: '                ##  ', 10: '                ##  ',
    15: G, 16: G
  }),
  scr({ 0: G, 1: G, 14: '         R          ', 15: G, 16: G }),
  scr({
    0: G, 1: G,
    9: '  D                 ', 10: '  D                 ', 11: '  D                 ',
    12: '  D                 ', 13: '  D                 ', 14: '  D        G        ',
    15: G, 16: G
  })
);

export const LEVELS: LevelDef[] = [
  { name: 'GREEN HILLS', theme: 'grass', time: 300, map: L1 },
  { name: 'PIPE WORKS', theme: 'grass', time: 300, map: L2 },
  { name: 'UNDER THE HILLS', theme: 'underground', time: 250, map: L3 },
  { name: 'SKY BRIDGES', theme: 'sky', time: 300, map: L4 },
  { name: 'SUNSET RIDGE', theme: 'night', time: 300, map: L5 },
  { name: 'CORAL CAVERN', theme: 'water', time: 350, water: 3, map: L6 },
  { name: 'DUNE DASH', theme: 'desert', time: 250, map: L7 },
  { name: 'FROST PEAK', theme: 'ice', time: 300, friction: 0.3, map: L8 },
  { name: 'MAGMA WORKS', theme: 'lava', time: 350, map: L9 },
  { name: "THE KING'S KEEP", theme: 'castle', time: 400, map: L10 }
];

/** Every character with a meaning in level maps (used by tests). */
export const LEGEND = new Set([
  ' ', 'X', '#', 'I', 'B', '?', 'M', '*', 'k', 'h', '-', '(', ')', '[', ']',
  'W', '^', 'L', 'l', 's', '=', '|', 'F', 'r', 'c', 'o', 'C', 'G', '1',
  'g', 'K', 'b', 'P', 'Y', 'R', 'D'
]);

// FLAT is exported for potential reuse / tests of the screen builder.
export const FLAT_SCREEN = FLAT;

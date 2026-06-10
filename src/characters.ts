// Playable characters. Pure data module: each entry describes the facial
// features and outfit used by the procedural head/outfit builder in
// gfx3d/models.ts.

export type HairStyle =
  | 'cap' // classic hero cap
  | 'buzz' // very short, hugging the skull
  | 'spiky' // short and messy on top, shaved sides
  | 'swept' // quiff swept up and back
  | 'volume' // big voluminous hair
  | 'fade' // short top, faded sides
  | 'shortgray' // short neat crop
  | 'bald';

export type BeardStyle = 'none' | 'full' | 'goatee' | 'mustache' | 'stubble';

export type ShirtStyle = 'overalls' | 'polo' | 'stripes' | 'tee' | 'zip' | 'blazer' | 'jacket';

export type HatStyle =
  | 'propeller' // spinning propeller beanie
  | 'tophat' // distinguished top hat
  | 'party' // birthday cone with pompom
  | 'viking' // horned helmet
  | 'pirate' // tricorn with skull mark
  | 'cowboy' // wide-brim western hat
  | 'jester' // three-pointed fool's cap with bells
  | 'sajkaca' // traditional Serbian military/folk cap
  | 'slumm' // slouchy urban beanie
  | 'snapback'; // structured baseball cap

export interface CharacterDef {
  id: string;
  name: string;
  role: string;
  skin: number;
  /** Head proportions relative to the base sphere (1 = round). */
  faceWidth?: number;
  faceLength?: number;
  earSize?: number;
  noseSize?: number;
  eyeColor?: number;
  /** Eyebrow thickness multiplier (1 = normal, ~1.5 = heavy). */
  browWeight?: number;
  hair: HairStyle;
  hairColor: number;
  beard: BeardStyle;
  beardColor: number;
  /** For full beards: how long below the chin (0.3 trimmed .. 1 long). */
  beardLength?: number;
  /** Extra light stubble layer on the jaw (in addition to beard style). */
  stubble?: boolean;
  /** Rectangular glasses: frame color + thickness. */
  glasses?: { color: number; weight: number };
  /** Signature funny hat. */
  hat?: HatStyle;
  smile?: boolean;
  shirt: ShirtStyle;
  shirtColor: number;
  shirtAccent?: number;
  /** Overall (trousers) color; classic blue by default. */
  overalls?: number;
}

/** The original capped hero; kept as the internal model default. */
export const CLASSIC_BRO: CharacterDef = {
  id: 'bro',
  name: 'Pixel Bro',
  role: 'The Classic',
  skin: 0xf8c8a0,
  hair: 'cap',
  hairColor: 0x4a2a12,
  beard: 'mustache',
  beardColor: 0x4a2a12,
  shirt: 'overalls',
  shirtColor: 0xe03c28
};

export const CHARACTERS: CharacterDef[] = [
  {
    // slim face, clean dark buzz cut, thin mustache + light stubble, smiling
    id: 'nikola',
    name: 'Nikola',
    role: 'Technical PM',
    skin: 0xeec09e,
    faceWidth: 0.97,
    faceLength: 1.05,
    browWeight: 1.1,
    hair: 'buzz',
    hairColor: 0x261c12,
    beard: 'mustache',
    beardColor: 0x261c12,
    stubble: true,
    smile: true,
    hat: 'snapback',
    shirt: 'zip',
    shirtColor: 0x1c1c22,
    shirtAccent: 0xf4f4f0,
    overalls: 0x2c8878
  },
  {
    // narrow face, short silver hair, thin rectangular glasses, gray stubble
    id: 'filip',
    name: 'Filip',
    role: 'Engineering',
    skin: 0xf0c8aa,
    faceWidth: 0.95,
    faceLength: 1.06,
    noseSize: 1.08,
    browWeight: 0.9,
    hair: 'shortgray',
    hairColor: 0x9c9c9a,
    beard: 'stubble',
    beardColor: 0x80796f,
    glasses: { color: 0x44444a, weight: 0.9 },
    hat: 'sajkaca',
    shirt: 'blazer',
    shirtColor: 0x9a9aa0,
    shirtAccent: 0x1c1c20,
    overalls: 0x7a2434
  },
  {
    // wide face, big wavy dark hair, thick rectangular glasses, trimmed beard
    id: 'ivan',
    name: 'Ivan',
    role: 'Solution Advisor',
    skin: 0xf6d2b6,
    faceWidth: 1.1,
    faceLength: 1.02,
    browWeight: 1.35,
    hair: 'volume',
    hairColor: 0x3a2616,
    beard: 'full',
    beardColor: 0x32200f,
    beardLength: 0.42,
    glasses: { color: 0x23232b, weight: 1.5 },
    hat: 'tophat',
    shirt: 'tee',
    shirtColor: 0x4a4a50,
    overalls: 0x2e7d32
  },
  {
    // long bald head, light horseshoe mustache + chin beard, gray tee
    id: 'sinisa',
    name: 'Sinisa',
    role: 'Developer',
    skin: 0xf0c8a6,
    faceWidth: 0.94,
    faceLength: 1.13,
    earSize: 1.25,
    noseSize: 1.12,
    browWeight: 0.8,
    hair: 'bald',
    hairColor: 0x9a7848,
    beard: 'goatee',
    beardColor: 0x8a6840,
    hat: 'viking',
    shirt: 'tee',
    shirtColor: 0xb8b8bc,
    overalls: 0xc86c1e
  },
  {
    // round full face, short messy dark top, dense long beard, striped polo
    id: 'djordje',
    name: 'Djordje',
    role: 'Front End',
    skin: 0xecb88e,
    faceWidth: 1.07,
    faceLength: 1.0,
    browWeight: 1.5,
    hair: 'spiky',
    hairColor: 0x221810,
    beard: 'full',
    beardColor: 0x20160e,
    beardLength: 0.9,
    hat: 'party',
    shirt: 'stripes',
    shirtColor: 0xf4f4f0,
    shirtAccent: 0x3858a8,
    overalls: 0x6a30a8
  },
  {
    // longer fair face, light-brown quiff swept up, clean shaven, black polo
    id: 'milos',
    name: 'Milos',
    role: 'Frontend Developer',
    skin: 0xf4cfae,
    faceWidth: 0.98,
    faceLength: 1.07,
    browWeight: 0.95,
    eyeColor: 0x6a4a28,
    hair: 'swept',
    hairColor: 0x96703c,
    beard: 'none',
    beardColor: 0x96703c,
    hat: 'cowboy',
    shirt: 'polo',
    shirtColor: 0x1e2228,
    overalls: 0xb8901c
  },
  {
    // rounder face, dark skin-fade haircut, defined goatee, olive jacket
    id: 'nemanja',
    name: 'Nemanja',
    role: 'QA Tester',
    skin: 0xeebd98,
    faceWidth: 1.05,
    faceLength: 1.0,
    browWeight: 1.45,
    hair: 'fade',
    hairColor: 0x241a10,
    beard: 'goatee',
    beardColor: 0x241a10,
    stubble: true,
    hat: 'slumm',
    shirt: 'jacket',
    shirtColor: 0x8a8a6c,
    overalls: 0xb03a64
  }
];

export function characterById(id: string | undefined): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

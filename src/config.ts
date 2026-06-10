// Global tuning constants. All speeds in px/s, accelerations in px/s^2.
// Pure data module: no Phaser imports (kept testable in node).

export const TILE = 16;
export const VIEW_W = 480;
export const VIEW_H = 272; // 17 tile rows
export const ROWS = 17;

export const GRAVITY = 1100;

export const PHYSICS = {
  maxWalk: 102,
  maxRun: 168,
  accelGround: 620,
  accelAir: 420,
  dragGround: 700,
  skidDecel: 1500,
  jumpVel: 332,
  jumpRunBonus: 46, // extra jump velocity at full run speed
  jumpCutFactor: 0.42, // velocity multiplier when jump released while rising
  coyoteMs: 90,
  bufferMs: 130,
  stompBounce: 215,
  stompBounceHeld: 330,
  maxFall: 360,
  wallSlideMaxFall: 70,
  wallJumpVx: 175,
  wallJumpVy: 315,
  springVel: 520,
  // Water physics
  waterGravityScale: 0.28,
  swimVel: 165,
  waterMaxFall: 110,
  waterMaxMove: 80
} as const;

export const ENEMY = {
  walkSpeed: 38,
  shellSpeed: 200,
  flyAmplitude: 28,
  flyPeriodMs: 2100,
  bulletSpeed: 95,
  plantCycleMs: 3400,
  bossHp: 6
} as const;

export const RULES = {
  startLives: 3,
  levelTimeSec: 300,
  hurryAtSec: 60,
  coinScore: 200,
  brickScore: 50,
  powerupScore: 1000,
  stompBase: 100,
  coinFor1Up: 100,
  timeBonusPerSec: 10,
  flagMaxBonus: 5000,
  invulnMsAfterHit: 2000,
  starMs: 10000
} as const;

export const FONT = {
  family: '"Press Start 2P", "Courier New", monospace',
  // Phaser text resolution multiplier so small text stays crisp when scaled
  res: 3
} as const;

export const SAVE_KEY = 'super-pixel-bros-v1';
export const LEVEL_COUNT = 10;

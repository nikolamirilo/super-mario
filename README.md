# Super Pixel Bros

A production-ready, Mario-style 2D platformer for the browser. Built with **Phaser 3 + TypeScript + Vite**. Ten handcrafted levels, a boss fight, and a full set of advanced platforming mechanics.

All art and audio are generated procedurally at runtime (original pixel art and chiptunes, zero binary assets, no copyrighted material).

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
```

Production build and preview:

```bash
npm run build    # typecheck + bundle to dist/
npm run preview  # serve the production build
```

Run the test suite:

```bash
npm test
```

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys / A, D | Left / Right buttons |
| Jump (hold = higher) | Space, Z, W or Up | A button |
| Run / throw fireball | Shift or X | B button |
| Crouch / enter warp pipe | Down or S | Down button |
| Pause | P or Esc | Pause button |
| Mute | M | Pause menu |

On-screen touch controls appear automatically on phones and tablets.

## The 10 levels

1. **Green Hills** - movement, blocks and first enemies
2. **Pipe Works** - pipes, plants and a secret warp zone
3. **Under the Hills** - underground brick maze with hidden 1-up
4. **Sky Bridges** - moving and crumbling platforms over the void
5. **Sunset Ridge** - cannons, shells and spike traps at dusk
6. **Coral Cavern** - full swimming physics, fish and urchins
7. **Dune Dash** - fast desert sprint
8. **Frost Peak** - slippery ice physics
9. **Magma Works** - lava, firebars and vertical movers
10. **The King's Keep** - castle gauntlet ending in a boss fight

## Game mechanics

Movement: acceleration and skidding, walk/run speeds, variable jump height, coyote time, jump buffering, wall slide + wall jump, crouching, swim physics in water levels, slippery ice friction, springs, camera lookahead with deadzone.

Power-ups: mushroom (grow), fire flower (throw bouncing fireballs), star (invincibility + music speed-up), 1-up mushrooms, 100 coins = extra life.

World: question blocks, breakable bricks with debris, multi-coin blocks, hidden blocks, warp pipes, one-way platforms, moving platforms (horizontal/vertical), falling platforms, checkpoints, flagpole finish with height bonus and time bonus.

Enemies: grubs, shellies (stomp into a kickable shell that mows down enemies for combo points), buzz flyers, fish, pipe plants, spikies (no stomping), cannons with bullets, rotating firebars, and a 6-hit boss with projectiles and rage mode.

Scoring: stomp combo chains with doubling values, per-level best scores persisted to localStorage, level unlock progression.

## Architecture

```
src/
  main.ts            game bootstrap + Phaser config
  config.ts          all tuning constants (physics, rules, scoring)
  levels.ts          10 levels as ASCII screen blocks + theme definitions
  types.ts           shared types
  audio.ts           WebAudio synth: all SFX + 6 original chiptune tracks
  input.ts           unified keyboard + touch input with edge detection
  save.ts            localStorage persistence with in-memory fallback
  gfx/
    sprites.ts       ASCII pixel-art sprite generation (hero, enemies, items)
    tiles.ts         procedural tiles, parallax backgrounds, UI buttons
  objects/
    Player.ts        movement, power states, damage, star, swim
    enemies.ts       Grub, Shelly, Buzz, Plant, Spiky, Bullet, Boss
    items.ts         power-ups, springs, checkpoints
    platforms.ts     moving + falling platforms
    projectiles.ts   fireballs, boss bolts, firebars
  scenes/
    BootScene        texture generation + save load
    TitleScene       animated title
    LevelSelectScene 10-level map with unlocks and best scores
    GameScene        level builder, collisions, camera, game flow
    UIScene          HUD, touch controls, pause menu
    ResultScene      level clear / game over / victory
tests/
  levels.test.ts     94 level-integrity tests (structure, pairs, reachability)
```

Levels are authored as vertical-aligned 17x20 ASCII "screens" concatenated horizontally; the builder merges tile runs into single physics bodies for performance. See the legend at the top of `src/levels.ts` to design new levels.

## Notes

- This is an original homage: characters, art, music and level designs are created from scratch for this project.
- Tested with Node 20+.

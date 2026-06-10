# Super Pixel Bros 3D

A production-ready, Mario-style platformer for the browser, now rendered in full 3D. Built with **Three.js + TypeScript + Vite**. Ten handcrafted levels, a boss fight, and a complete set of advanced platforming mechanics, played as a classic side-scroller inside a low-poly 3D world with real lighting, shadows, fog and themed scenery.

All art and audio are generated procedurally at runtime (original low-poly models built from primitives and synthesized chiptunes - zero binary assets, no copyrighted material).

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
| Double jump (press again mid-air) | Space, Z, W or Up | A button |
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

## Characters

Before starting, pick your hero on the character select screen (press C on the level select to change later). There are seven playable team members, each with a procedurally built 3D likeness (hair, beard, glasses, outfit) that stays on through every power-up; fire form swaps everyone into the classic white and red suit so the power state is always readable. The choice is saved between sessions.

## Game mechanics

Movement: acceleration and skidding, walk/run speeds, variable jump height, double jump with a mid-air somersault (recharged by landing, wall jumps, stomps and springs), coyote time, jump buffering, wall slide + wall jump, crouching, swim physics in water levels, slippery ice friction, springs, camera lookahead with deadzone.

Power-ups: mushroom (grow), fire flower (throw bouncing fireballs), star (invincibility + music speed-up), 1-up mushrooms, 100 coins = extra life.

World: question blocks, breakable bricks with debris, multi-coin blocks, hidden blocks, warp pipes, one-way platforms, moving platforms (horizontal/vertical), falling platforms, checkpoints, flagpole finish with height bonus and time bonus.

Enemies: grubs, shellies (stomp into a kickable shell that mows down enemies for combo points), buzz flyers, fish, pipe plants, spikies (no stomping), cannons with bullets, rotating firebars, and a 6-hit boss with projectiles and rage mode.

Scoring: stomp combo chains with doubling values, per-level best scores persisted to localStorage, level unlock progression.

## The 3D presentation

Gameplay stays on a 2D plane (the same pixel-based physics the levels were tuned for), while everything renders as real 3D:

- Procedural low-poly character puppets with run/jump/swim/skid animation, built entirely from primitives at runtime
- Per-theme environments: parallax hills, trees, cacti, icebergs, coral, seaweed, stalactites, castle columns with flickering torches, drifting volumetric-style clouds, stars and moon on dark levels
- Real-time lighting with soft shadows that follow the camera, plus per-theme fog and gradient skies
- Translucent animated water volume on swim levels, pulsing emissive lava, glowing firebars and projectiles
- Instanced-mesh particles: dust, sparks, brick debris, splashes, bubbles and flagpole fireworks
- Perspective camera with the original deadzone + lookahead follow logic and screen shake

## Architecture

```
src/
  main.ts            bootstrap + scene registry
  config.ts          all tuning constants (physics, rules, scoring)
  levels.ts          10 levels as ASCII screen blocks + theme definitions
  types.ts           shared types
  session.ts         run state shared between scenes (score, coins, lives)
  audio.ts           WebAudio synth: all SFX + 6 original chiptune tracks
  input.ts           unified keyboard + touch input with edge detection
  save.ts            localStorage persistence with in-memory fallback
  engine/
    core.ts          WebGL renderer, fixed-step loop, scene manager
    physics.ts       AABB platformer physics (Arcade-compatible semantics)
    timers.ts        scene-local timers and tweens
  gfx3d/
    common.ts        primitive part builders, material cache, helpers
    models.ts        procedural character/item/prop models
    world.ts         merged static level geometry from the ASCII maps
    environment.ts   skies, fog, lights, themed background scenery
    particles.ts     instanced particle pools
  objects/
    base.ts          entity base + event bus
    Player.ts        movement, power states, damage, star, swim, puppet anim
    enemies.ts       Grub, Shelly, Buzz, Plant, Spiky, Bullet, Boss
    items.ts         power-ups, springs, checkpoints
    platforms.ts     moving + falling platforms
    projectiles.ts   fireballs, boss bolts, firebars
  scenes3d/
    GameScene.ts     level builder, collisions, camera, game flow
    menus.ts         title / level select / results over a 3D diorama
    hud.ts           DOM HUD, touch controls, pause menu, score popups
tests/
  levels.test.ts     94 level-integrity tests (structure, pairs, reachability)
```

Levels are authored as vertical-aligned 17x20 ASCII "screens" concatenated horizontally; physics uses a static solid grid plus dynamic AABBs, and the renderer merges static tiles into a handful of draw calls. See the legend at the top of `src/levels.ts` to design new levels.

## Notes

- This is an original homage: characters, art, music and level designs are created from scratch for this project.
- Gameplay logic, level data and tuning constants are shared with the original 2D version (preserved in git history), so the 3D version plays identically.
- Tested with Node 20+.

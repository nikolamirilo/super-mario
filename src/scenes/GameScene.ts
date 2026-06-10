import Phaser from 'phaser';
import { LEVELS, THEMES, LevelDef, ThemeDef } from '../levels';
import { TILE, ROWS, RULES, LEVEL_COUNT } from '../config';
import { audio } from '../audio';
import { saves } from '../save';
import { InputManager } from '../input';
import { TileLookup } from '../types';
import { Player } from '../objects/Player';
import { Boss, Bullet, Buzz, Enemy, Grub, Plant, Shelly, Spiky } from '../objects/enemies';
import { BossBall, Firebar, Fireball } from '../objects/projectiles';
import { Checkpoint, PowerItem, Spring } from '../objects/items';
import { FallingPlatform, MovingPlatform } from '../objects/platforms';
import type { UIScene } from './UIScene';

interface GameData {
  level: number;
  fresh?: boolean;
  spawn?: { x: number; y: number };
}

interface WarpPoint {
  cx: number;
  topY: number;
}

interface CannonSpec {
  x: number;
  y: number;
  nextAt: number;
}

type BlockSprite = Phaser.Physics.Arcade.Sprite;

export class GameScene extends Phaser.Scene implements TileLookup {
  private levelIndex = 0;
  private def!: LevelDef;
  private theme!: ThemeDef;
  private inp!: InputManager;
  private player!: Player;

  private solidGrid: boolean[][] = [];
  private solidObjs: Phaser.GameObjects.GameObject[] = [];
  private onewayObjs: Phaser.GameObjects.GameObject[] = [];
  private gateTiles: Phaser.GameObjects.Image[] = [];
  private hazards: Phaser.GameObjects.Zone[] = [];
  private lavaZones: Phaser.GameObjects.Zone[] = [];

  private blocks!: Phaser.Physics.Arcade.StaticGroup;
  private coins!: Phaser.Physics.Arcade.StaticGroup;
  private walkers!: Phaser.Physics.Arcade.Group;
  private floaters!: Phaser.Physics.Arcade.Group;
  private items!: Phaser.Physics.Arcade.Group;
  private fireballs!: Phaser.Physics.Arcade.Group;
  private bossBalls!: Phaser.Physics.Arcade.Group;
  private springs: Spring[] = [];
  private checkpoints: Checkpoint[] = [];
  private movers: MovingPlatform[] = [];
  private fallers: FallingPlatform[] = [];
  private firebars: Firebar[] = [];
  private cannons: CannonSpec[] = [];
  private warps: WarpPoint[] = [];

  private worldW = 0;
  private spawn = { x: 32, y: 200 };
  private checkpointSpawn: { x: number; y: number } | null = null;
  private boss: Boss | null = null;
  private bossActivated = false;
  private bossDefeated = false;

  private flagX = 0;
  private flagBaseY = 0;
  private flagPennant: Phaser.GameObjects.Image | null = null;
  private finishing = false;
  private warping = false;
  private dying = false;
  private stompCombo = 0;
  private levelStartScore = 0;
  private levelStartCoins = 0;
  private timeLeft = 300;
  private hurryOn = false;
  private ridingPlatform: MovingPlatform | null = null;

  private skyTile!: Phaser.GameObjects.TileSprite;
  private hillsFar!: Phaser.GameObjects.TileSprite;
  private hillsNear!: Phaser.GameObjects.TileSprite;

  private dustFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private debrisFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private popFx!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() {
    super('game');
  }

  init(data: GameData): void {
    this.levelIndex = Phaser.Math.Clamp(data.level ?? 0, 0, LEVEL_COUNT - 1);
    this.def = LEVELS[this.levelIndex];
    this.theme = THEMES[this.def.theme];
    if (data.fresh) {
      this.registry.set('score', 0);
      this.registry.set('coins', 0);
      this.registry.set('lives', RULES.startLives);
    }
    this.checkpointSpawn = data.spawn ?? null;
    // reset per-restart state
    this.solidObjs = [];
    this.onewayObjs = [];
    this.gateTiles = [];
    this.hazards = [];
    this.lavaZones = [];
    this.springs = [];
    this.checkpoints = [];
    this.movers = [];
    this.fallers = [];
    this.firebars = [];
    this.cannons = [];
    this.warps = [];
    this.boss = null;
    this.bossActivated = false;
    this.bossDefeated = false;
    this.flagPennant = null;
    this.finishing = false;
    this.warping = false;
    this.dying = false;
    this.stompCombo = 0;
    this.ridingPlatform = null;
  }

  create(): void {
    const map = this.def.map;
    this.worldW = map[0].length * TILE;
    this.timeLeft = this.def.time;
    this.levelStartScore = (this.registry.get('score') as number) ?? 0;
    this.levelStartCoins = (this.registry.get('coins') as number) ?? 0;

    // custom scene events can double up across restarts; clear ours first
    ['player-dust', 'player-splash', 'player-bubble', 'player-died',
      'boss-shoot', 'boss-dead', 'fireball-pop'].forEach((e) => this.events.removeAllListeners(e));

    this.inp = new InputManager(this);
    this.createBackground();
    this.createGroups();
    this.buildLevel(map);
    this.createPlayer();
    this.createParticles();
    this.createColliders();
    this.createEvents();
    this.createCamera();
    this.createHud();

    if (this.def.water !== undefined) this.createWaterOverlay();

    audio.tempoScale = 1;
    this.hurryOn = false;
    audio.playMusic(this.theme.music);

    // level timer
    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (this.finishing || this.dying || !this.player.alive) return;
        this.timeLeft -= 1;
        this.registry.set('time', this.timeLeft);
        if (this.timeLeft === RULES.hurryAtSec && !this.hurryOn) {
          this.hurryOn = true;
          audio.tempoScale = 1.25;
        }
        if (this.timeLeft <= 0) this.player.kill();
      }
    });
  }

  // -------------------------------------------------------------------------
  // Construction
  // -------------------------------------------------------------------------

  private createGroups(): void {
    this.blocks = this.physics.add.staticGroup();
    this.coins = this.physics.add.staticGroup();
    this.walkers = this.physics.add.group();
    this.floaters = this.physics.add.group();
    this.items = this.physics.add.group();
    this.fireballs = this.physics.add.group();
    this.bossBalls = this.physics.add.group();
  }

  private createBackground(): void {
    const t = this.def.theme;
    this.skyTile = this.add.tileSprite(240, 136, 480, 272, `sky-${t}`)
      .setScrollFactor(0).setDepth(-10);
    this.hillsFar = this.add.tileSprite(240, 272 - 60, 480, 120, `hills-far-${t}`)
      .setScrollFactor(0).setDepth(-9).setAlpha(0.9);
    this.hillsNear = this.add.tileSprite(240, 272 - 50, 480, 120, `hills-near-${t}`)
      .setScrollFactor(0).setDepth(-8);
    if (!this.theme.dark && this.def.theme !== 'water') {
      const rnd = new Phaser.Math.RandomDataGenerator([`clouds${this.levelIndex}`]);
      for (let i = 0; i < 8; i++) {
        this.add.image(rnd.between(0, this.worldW), rnd.between(20, 90), 'cloud')
          .setScrollFactor(0.3, 0).setDepth(-7).setAlpha(0.85);
      }
    }
  }

  private addSolidRun(row: number, col: number, len: number, key: string): void {
    const ts = this.add.tileSprite(
      col * TILE + (len * TILE) / 2, row * TILE + TILE / 2, len * TILE, TILE, key
    );
    ts.setDepth(5);
    this.physics.add.existing(ts, true);
    this.solidObjs.push(ts);
  }

  private addSolidImage(row: number, col: number, key: string, depth = 5): Phaser.GameObjects.Image {
    const img = this.add.image(col * TILE + 8, row * TILE + 8, key);
    img.setDepth(depth);
    this.physics.add.existing(img, true);
    this.solidObjs.push(img);
    return img;
  }

  private addBlock(row: number, col: number, key: string, type: string, content?: string): BlockSprite {
    const b = this.blocks.create(col * TILE + 8, row * TILE + 8, key) as BlockSprite;
    b.setDepth(6);
    b.setData('type', type);
    if (content) b.setData('content', content);
    if (type === 'multicoin') b.setData('remaining', 8);
    if (type === 'hidden') {
      b.setAlpha(0);
      const body = b.body as Phaser.Physics.Arcade.StaticBody;
      body.checkCollision.up = false;
      body.checkCollision.left = false;
      body.checkCollision.right = false;
    }
    return b;
  }

  private addHazard(row: number, col: number, lava: boolean): void {
    const zone = this.add.zone(col * TILE + 8, row * TILE + 10, 14, 10);
    this.physics.add.existing(zone, true);
    (lava ? this.lavaZones : this.hazards).push(zone);
  }

  private buildLevel(map: string[]): void {
    const rows = map.length;
    const cols = map[0].length;
    this.solidGrid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
    const solidChars = new Set(['X', '#', 'I', '(', ')', '[', ']', 'W', 'c', 'r', 'D', 'B', '?', 'M', '*', 'k']);
    const groundKey = `ground-${this.def.theme}`;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = map[r][c];
        if (solidChars.has(ch)) this.solidGrid[r][c] = true;
      }
    }

    for (let r = 0; r < rows; r++) {
      let c = 0;
      while (c < cols) {
        const ch = map[r][c];
        switch (ch) {
          case 'X':
          case '#':
          case 'I': {
            // merge horizontal runs of the same solid into one body
            let len = 1;
            while (c + len < cols && map[r][c + len] === ch) len++;
            const key = ch === 'X' ? groundKey : ch === '#' ? 'metal' : 'ice';
            this.addSolidRun(r, c, len, key);
            c += len;
            continue;
          }
          case '-': {
            let len = 1;
            while (c + len < cols && map[r][c + len] === '-') len++;
            const ts = this.add.tileSprite(
              c * TILE + (len * TILE) / 2, r * TILE + TILE / 2, len * TILE, TILE, 'oneway'
            );
            ts.setDepth(5);
            this.physics.add.existing(ts, true);
            const body = ts.body as Phaser.Physics.Arcade.StaticBody;
            body.checkCollision.down = false;
            body.checkCollision.left = false;
            body.checkCollision.right = false;
            this.onewayObjs.push(ts);
            c += len;
            continue;
          }
          case 'B': this.addBlock(r, c, 'brick', 'brick'); break;
          case 'k': this.addBlock(r, c, 'brick', 'multicoin'); break;
          case '?': this.addBlock(r, c, 'question', 'question', 'coin'); break;
          case 'M': this.addBlock(r, c, 'question', 'question', 'power'); break;
          case '*': this.addBlock(r, c, 'question', 'question', 'star'); break;
          case 'h': this.addBlock(r, c, 'used', 'hidden', 'oneup'); break;
          case '(': this.addSolidImage(r, c, 'pipe-tl'); break;
          case ')': this.addSolidImage(r, c, 'pipe-tr'); break;
          case '[': this.addSolidImage(r, c, 'pipe-bl'); break;
          case ']': this.addSolidImage(r, c, 'pipe-br'); break;
          case 'W': {
            this.addSolidImage(r, c, 'pipe-tl');
            this.warps.push({ cx: c * TILE + TILE, topY: r * TILE });
            break;
          }
          case 'D': {
            const img = this.addSolidImage(r, c, 'gate', 6);
            this.gateTiles.push(img);
            break;
          }
          case 'c': {
            this.addSolidImage(r, c, 'cannon');
            this.cannons.push({ x: c * TILE + 8, y: r * TILE + 4, nextAt: 0 });
            break;
          }
          case 'r': {
            this.addSolidImage(r, c, 'firebase');
            this.firebars.push(new Firebar(this, c * TILE + 8, r * TILE + 8));
            break;
          }
          case '^': {
            this.add.image(c * TILE + 8, r * TILE + 8, 'spike').setDepth(4);
            this.addHazard(r, c, false);
            break;
          }
          case 'L': {
            let len = 1;
            while (c + len < cols && map[r][c + len] === 'L') len++;
            const ts = this.add.tileSprite(
              c * TILE + (len * TILE) / 2, r * TILE + TILE / 2, len * TILE, TILE, 'lava-top'
            );
            ts.setDepth(5);
            const zone = this.add.zone(c * TILE + (len * TILE) / 2, r * TILE + 12, len * TILE, 8);
            this.physics.add.existing(zone, true);
            this.lavaZones.push(zone);
            c += len;
            continue;
          }
          case 'l': {
            let len = 1;
            while (c + len < cols && map[r][c + len] === 'l') len++;
            this.add.tileSprite(
              c * TILE + (len * TILE) / 2, r * TILE + TILE / 2, len * TILE, TILE, 'lava-body'
            ).setDepth(5);
            c += len;
            continue;
          }
          case 'o': {
            const coin = this.coins.create(c * TILE + 8, r * TILE + 8, 'coin0') as Phaser.Physics.Arcade.Sprite;
            coin.setDepth(4);
            coin.play('coin-spin');
            (coin.body as Phaser.Physics.Arcade.StaticBody).setSize(10, 12);
            break;
          }
          case 's': this.springs.push(new Spring(this, c * TILE + 8, (r + 1) * TILE)); break;
          case '=': this.movers.push(new MovingPlatform(this, c * TILE + 8, r * TILE + 4, 'x')); break;
          case '|': this.movers.push(new MovingPlatform(this, c * TILE + 8, r * TILE + 4, 'y')); break;
          case 'F': {
            let len = 1;
            while (c + len < cols && map[r][c + len] === 'F') len++;
            this.fallers.push(new FallingPlatform(this, c * TILE + (len * TILE) / 2, r * TILE + 4));
            c += len;
            continue;
          }
          case 'C': this.checkpoints.push(new Checkpoint(this, c * TILE + 8, (r + 1) * TILE)); break;
          case 'G': {
            this.flagX = c * TILE + 8;
            this.flagBaseY = (r + 1) * TILE;
            this.buildGoal(c, r);
            break;
          }
          case '1': {
            this.spawn = { x: c * TILE + 8, y: (r + 1) * TILE };
            break;
          }
          case 'g': this.walkers.add(new Grub(this, c * TILE + 8, (r + 1) * TILE)); break;
          case 'K': this.walkers.add(new Shelly(this, c * TILE + 8, (r + 1) * TILE, this)); break;
          case 'Y': this.walkers.add(new Spiky(this, c * TILE + 8, (r + 1) * TILE, this)); break;
          case 'b': this.floaters.add(new Buzz(this, c * TILE + 8, (r + 1) * TILE, !!this.theme.fish)); break;
          case 'P': this.floaters.add(new Plant(this, c * TILE + TILE, (r + 1) * TILE)); break;
          case 'R': {
            this.boss = new Boss(this, c * TILE + 16, (r + 1) * TILE);
            this.walkers.add(this.boss);
            this.boss.setCollideWorldBounds(true);
            break;
          }
          default: break;
        }
        c++;
      }
    }
  }

  private buildGoal(col: number, row: number): void {
    const poleH = Math.min(8 * TILE, row * TILE);
    const baseY = (row + 1) * TILE;
    const pole = this.add.image(col * TILE + 8, baseY, 'pole');
    pole.setOrigin(0.5, 1);
    pole.setDisplaySize(4, poleH + TILE);
    pole.setDepth(4);
    this.flagPennant = this.add.image(col * TILE + 10, baseY - poleH - 8, 'flag-pennant');
    this.flagPennant.setOrigin(0, 0);
    this.flagPennant.setDepth(4);
  }

  private createPlayer(): void {
    const start = this.checkpointSpawn ?? this.spawn;
    this.player = new Player(this, start.x, start.y - 1);
    this.player.frictionScale = this.def.friction ?? 1;
    this.player.setCollideWorldBounds(true);
    this.physics.world.setBounds(0, -TILE * 4, this.worldW, ROWS * TILE + TILE * 4);
    this.physics.world.setBoundsCollision(true, true, false, false);
    // re-activate previously reached checkpoints on respawn
    if (this.checkpointSpawn) {
      for (const cp of this.checkpoints) {
        if (Math.abs(cp.x - this.checkpointSpawn.x) < 20) cp.activate();
      }
    }
  }

  private createParticles(): void {
    this.dustFx = this.add.particles(0, 0, 'spark', {
      speed: { min: 8, max: 45 }, scale: { start: 0.8, end: 0 }, lifespan: 280,
      gravityY: 150, tint: 0xd8d8c8, emitting: false
    }).setDepth(12);
    this.sparkFx = this.add.particles(0, 0, 'spark', {
      speed: { min: 30, max: 90 }, scale: { start: 0.9, end: 0 }, lifespan: 420,
      gravityY: 60, tint: [0xf8d020, 0xfff8d0], emitting: false
    }).setDepth(12);
    this.debrisFx = this.add.particles(0, 0, 'debris', {
      speed: { min: 80, max: 160 }, scale: { start: 1, end: 0.4 }, lifespan: 800,
      gravityY: 600, rotate: { start: 0, end: 360 }, emitting: false
    }).setDepth(12);
    this.popFx = this.add.particles(0, 0, 'spark', {
      speed: { min: 40, max: 120 }, scale: { start: 1, end: 0 }, lifespan: 350,
      tint: [0xe84818, 0xf8a020, 0xb060ff], emitting: false
    }).setDepth(12);
  }

  private createColliders(): void {
    const p = this.player;
    const ph = this.physics;

    ph.add.collider(p, this.solidObjs);
    ph.add.collider(p, this.onewayObjs);
    ph.add.collider(p, this.blocks, (_pl, bl) => this.onBlockTouch(bl as BlockSprite));
    ph.add.collider(p, this.movers, (_pl, m) => {
      if (p.body.touching.down) this.ridingPlatform = m as MovingPlatform;
    });
    ph.add.collider(p, this.fallers, (_pl, f) => {
      if (p.body.touching.down) (f as FallingPlatform).trigger();
    });
    ph.add.collider(p, this.springs, (_pl, s) => this.onSpring(s as Spring));

    ph.add.collider(this.walkers, this.solidObjs);
    ph.add.collider(this.walkers, this.blocks);
    ph.add.collider(this.walkers, this.onewayObjs);
    ph.add.collider(this.items, this.solidObjs);
    ph.add.collider(this.items, this.blocks);
    ph.add.collider(this.items, this.onewayObjs);
    ph.add.collider(this.fireballs, this.solidObjs);
    ph.add.collider(this.fireballs, this.blocks);

    ph.add.overlap(p, this.coins, (_pl, c) => this.collectCoin(c as Phaser.Physics.Arcade.Sprite));
    ph.add.overlap(p, this.items, (_pl, i) => this.collectItem(i as PowerItem));
    ph.add.overlap(p, this.walkers, (_pl, e) => this.onEnemyContact(e as Enemy));
    ph.add.overlap(p, this.floaters, (_pl, e) => this.onEnemyContact(e as Enemy));
    ph.add.overlap(p, this.bossBalls, (_pl, b) => {
      const ball = b as BossBall;
      if (!ball.active) return;
      if (this.player.damage(this.time.now)) this.onPlayerDeathStarted();
      ball.destroy();
    });
    ph.add.overlap(p, this.hazards, () => {
      if (this.player.damage(this.time.now)) this.onPlayerDeathStarted();
    });
    ph.add.overlap(p, this.lavaZones, () => {
      if (this.player.alive) {
        this.player.kill();
      }
    });

    ph.add.overlap(this.fireballs, this.walkers, (f, e) => this.fireballHits(f as Fireball, e as Enemy));
    ph.add.overlap(this.fireballs, this.floaters, (f, e) => this.fireballHits(f as Fireball, e as Enemy));

    // sliding shells mow down other enemies
    ph.add.overlap(this.walkers, this.walkers, (a, b) => this.shellHits(a as Enemy, b as Enemy));
    ph.add.overlap(this.walkers, this.floaters, (a, b) => this.shellHits(a as Enemy, b as Enemy));

    ph.add.collider(this.checkpoints, this.solidObjs);
  }

  private createEvents(): void {
    this.events.on('player-dust', (x: number, y: number) => this.dustFx.explode(3, x, y));
    this.events.on('player-splash', (x: number, y: number) => {
      this.dustFx.explode(8, x, y - 6);
    });
    this.events.on('player-bubble', (x: number, y: number) => {
      const b = this.add.image(x, y, 'bubble').setDepth(11);
      this.tweens.add({
        targets: b, y: y - 26, alpha: 0, duration: 900, onComplete: () => b.destroy()
      });
    });
    this.events.on('player-died', () => this.onPlayerDeathStarted());
    this.events.on('boss-shoot', (x: number, y: number, dir: number) => {
      this.bossBalls.add(new BossBall(this, x + dir * 14, y, dir));
      audio.sfx('shoot');
    });
    this.events.on('boss-dead', (x: number, y: number) => {
      this.bossDefeated = true;
      this.addScore(5000, x, y - 20);
      this.popFx.explode(24, x, y - 12);
      this.cameras.main.shake(300, 0.012);
      // open the gate
      this.gateTiles.forEach((g) => {
        const body = g.body as Phaser.Physics.Arcade.StaticBody;
        body.enable = false;
        this.tweens.add({ targets: g, alpha: 0, duration: 600 });
      });
      // restore camera over the exit
      this.cameras.main.setBounds(0, 0, this.worldW, ROWS * TILE);
      audio.sfx('victory');
      audio.playMusic('overworld');
    });
    this.events.on('fireball-pop', (x: number, y: number) => this.popFx.explode(5, x, y));
  }

  private createCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, ROWS * TILE);
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(64, 130);
    cam.setFollowOffset(0, 12);
    cam.fadeIn(350, 8, 8, 16);
  }

  private createHud(): void {
    this.registry.set('time', this.timeLeft);
    this.registry.set('levelName', `${this.levelIndex + 1}. ${this.def.name}`);
    if (this.registry.get('score') === undefined) {
      this.registry.set('score', 0);
      this.registry.set('coins', 0);
      this.registry.set('lives', RULES.startLives);
    }
    this.scene.launch('ui', { levelIndex: this.levelIndex });
  }

  private createWaterOverlay(): void {
    const surfaceY = (this.def.water ?? 0) * TILE;
    const depthPx = ROWS * TILE - surfaceY;
    this.add.rectangle(this.worldW / 2, surfaceY + depthPx / 2, this.worldW, depthPx, 0x2868c8, 0.28)
      .setDepth(20);
    this.add.rectangle(this.worldW / 2, surfaceY + 1, this.worldW, 2, 0xa8d8ff, 0.5).setDepth(20);
    // ambient bubbles
    this.time.addEvent({
      delay: 700,
      loop: true,
      callback: () => {
        const cam = this.cameras.main;
        const x = cam.scrollX + Math.random() * 480;
        const y = surfaceY + 40 + Math.random() * (depthPx - 60);
        this.events.emit('player-bubble', x, y);
      }
    });
  }

  // -------------------------------------------------------------------------
  // TileLookup
  // -------------------------------------------------------------------------

  solidAtPx(x: number, y: number): boolean {
    const c = Math.floor(x / TILE);
    const r = Math.floor(y / TILE);
    if (r < 0 || r >= this.solidGrid.length) return false;
    if (c < 0 || c >= this.solidGrid[0].length) return false;
    return this.solidGrid[r][c];
  }

  // -------------------------------------------------------------------------
  // Interactions
  // -------------------------------------------------------------------------

  private addScore(amount: number, x?: number, y?: number): void {
    this.registry.set('score', ((this.registry.get('score') as number) ?? 0) + amount);
    if (x !== undefined && y !== undefined) this.textPop(x, y, `${amount}`);
  }

  private textPop(x: number, y: number, str: string, color = '#ffffff'): void {
    const t = this.add.text(x, y, str, {
      fontFamily: 'monospace', fontSize: '8px', color, stroke: '#181820', strokeThickness: 2
    }).setOrigin(0.5, 1).setDepth(60).setResolution(3);
    this.tweens.add({
      targets: t, y: y - 22, alpha: 0, duration: 750, ease: 'Cubic.Out',
      onComplete: () => t.destroy()
    });
  }

  private addCoins(n: number, x?: number, y?: number): void {
    let coins = ((this.registry.get('coins') as number) ?? 0) + n;
    this.addScore(RULES.coinScore, x, y);
    if (coins >= RULES.coinFor1Up) {
      coins -= RULES.coinFor1Up;
      this.addLife();
    }
    this.registry.set('coins', coins);
  }

  private addLife(): void {
    this.registry.set('lives', ((this.registry.get('lives') as number) ?? 0) + 1);
    audio.sfx('1up');
  }

  private collectCoin(c: Phaser.Physics.Arcade.Sprite): void {
    if (!c.active) return;
    this.sparkFx.explode(6, c.x, c.y);
    audio.sfx('coin');
    this.addCoins(1, c.x, c.y);
    c.destroy();
  }

  private collectItem(item: PowerItem): void {
    if (!item.active || !item.body.enable) return;
    const now = this.time.now;
    switch (item.kind) {
      case 'shroom':
        if (this.player.power === 'small') this.player.setPower('big');
        this.addScore(RULES.powerupScore, item.x, item.y - 10);
        audio.sfx('powerup');
        break;
      case 'flower':
        this.player.setPower(this.player.power === 'small' ? 'big' : 'fire');
        this.addScore(RULES.powerupScore, item.x, item.y - 10);
        audio.sfx('powerup');
        break;
      case 'star':
        this.player.grantStar(now);
        this.addScore(RULES.powerupScore, item.x, item.y - 10);
        audio.sfx('powerup');
        break;
      case 'oneup':
        this.addLife();
        this.textPop(item.x, item.y - 10, '1UP', '#58f868');
        break;
    }
    item.destroy();
  }

  private onSpring(s: Spring): void {
    if (this.player.body.touching.down && this.player.body.velocity.y >= 0) {
      s.compress();
      this.player.springLaunch();
    }
  }

  private onBlockTouch(block: BlockSprite): void {
    const p = this.player;
    // head bump from below
    if (!p.body.blocked.up) return;
    const body = block.body as Phaser.Physics.Arcade.StaticBody;
    if (Math.abs(p.body.top - body.bottom) > 6) return;
    const overlapX = Math.min(p.body.right, body.right) - Math.max(p.body.left, body.left);
    if (overlapX < 4) return;
    this.bumpBlock(block);
  }

  private bumpBlock(block: BlockSprite): void {
    const type = block.getData('type') as string;
    const now = this.time.now;
    const bx = block.x;
    const by = block.y - 8;

    // bounce enemies standing on the block
    this.allEnemies().forEach((e) => {
      if (!e.dead && Math.abs(e.x - bx) < 14 && Math.abs(e.y - (by + 8 - 16)) < 14 && e.body.blocked.down) {
        this.addScore(e.scoreValue, e.x, e.y - 10);
        e.knockOut(e.x < bx ? -1 : 1);
        audio.sfx('kick');
      }
    });

    const nudge = () => {
      this.tweens.add({ targets: block, y: block.y - 4, yoyo: true, duration: 70 });
    };

    if (type === 'brick') {
      if (this.player.power !== 'small') {
        this.debrisFx.explode(6, bx, by);
        this.addScore(RULES.brickScore, bx, by);
        audio.sfx('break');
        (block.body as Phaser.Physics.Arcade.StaticBody).enable = false;
        block.destroy();
        this.cameras.main.shake(60, 0.004);
      } else {
        nudge();
        audio.sfx('bump');
      }
      return;
    }

    if (type === 'multicoin') {
      const remaining = (block.getData('remaining') as number) - 1;
      block.setData('remaining', remaining);
      this.coinPopFx(bx, by);
      nudge();
      if (remaining <= 0) {
        block.setData('type', 'used');
        block.setTexture('used');
      }
      return;
    }

    if (type === 'question' || type === 'hidden') {
      const content = block.getData('content') as string;
      block.setData('type', 'used');
      block.setTexture('used');
      block.setAlpha(1);
      const body = block.body as Phaser.Physics.Arcade.StaticBody;
      body.checkCollision.up = true;
      body.checkCollision.left = true;
      body.checkCollision.right = true;
      nudge();
      if (content === 'coin') {
        this.coinPopFx(bx, by);
      } else if (content === 'power') {
        this.items.add(new PowerItem(this, bx, by + 8, this.player.power === 'small' ? 'shroom' : 'flower'));
        audio.sfx('powerup');
      } else if (content === 'star') {
        this.items.add(new PowerItem(this, bx, by + 8, 'star'));
        audio.sfx('powerup');
      } else if (content === 'oneup') {
        this.items.add(new PowerItem(this, bx, by + 8, 'oneup'));
        audio.sfx('powerup');
      }
      return;
    }

    // used / gate blocks
    nudge();
    audio.sfx('bump');
    void now;
  }

  private coinPopFx(x: number, y: number): void {
    const c = this.add.sprite(x, y - 8, 'coin0').setDepth(7);
    c.play('coin-spin');
    this.tweens.add({
      targets: c, y: y - 36, duration: 220, yoyo: true, ease: 'Quad.Out',
      onComplete: () => c.destroy()
    });
    this.sparkFx.explode(5, x, y - 20);
    audio.sfx('coin');
    this.addCoins(1, x, y - 24);
  }

  private allEnemies(): Enemy[] {
    return [
      ...(this.walkers.getChildren() as Enemy[]),
      ...(this.floaters.getChildren() as Enemy[])
    ];
  }

  private onEnemyContact(enemy: Enemy): void {
    if (!enemy.active || enemy.dead || !this.player.alive || this.finishing || this.warping) return;
    if (enemy instanceof Plant && !enemy.isDangerous()) return;
    const p = this.player;
    const now = this.time.now;

    // star power destroys on touch
    if (p.hasStar(now)) {
      this.addScore(enemy.scoreValue, enemy.x, enemy.y - 10);
      enemy.knockOut(enemy.x < p.x ? -1 : 1);
      audio.sfx('kick');
      return;
    }

    const falling = p.body.velocity.y > 20;
    const above = p.body.bottom - enemy.body.top < 10;

    // boss has custom rules
    if (enemy instanceof Boss) {
      if (falling && above && enemy.isVulnerableToStomp(now)) {
        enemy.takeHit(now);
        p.bounce(true);
        this.stompCombo = 0;
      } else if (this.player.damage(now)) {
        this.onPlayerDeathStarted();
      }
      return;
    }

    // idle shells get kicked (from top or side)
    if (enemy instanceof Shelly && enemy.mode === 'shell') {
      enemy.kick(p.x < enemy.x ? 1 : -1, now);
      if (falling && above) p.bounce(this.inp.jumpHeld());
      p.invulnUntil = Math.max(p.invulnUntil, now + 120);
      return;
    }

    if (enemy.stompable && falling && above) {
      const value = enemy.squash(now);
      if (value > 0) {
        const combo = Math.min(this.stompCombo, 5);
        const score = value * Math.pow(2, combo);
        this.stompCombo += 1;
        this.addScore(score, enemy.x, enemy.y - 12);
        if (this.stompCombo >= 6) this.addLife();
      }
      p.bounce(this.inp.jumpHeld());
      audio.sfx('stomp');
      return;
    }

    if (this.player.damage(now)) this.onPlayerDeathStarted();
  }

  private fireballHits(ball: Fireball, enemy: Enemy): void {
    if (!ball.active || !enemy.active || enemy.dead) return;
    if (enemy instanceof Plant && !enemy.isDangerous()) return;
    if (enemy instanceof Boss) {
      enemy.takeHit(this.time.now);
      ball.pop();
      return;
    }
    if (!enemy.fireable) {
      ball.pop();
      return;
    }
    this.addScore(enemy.scoreValue, enemy.x, enemy.y - 10);
    enemy.knockOut(ball.body.velocity.x > 0 ? 1 : -1);
    audio.sfx('kick');
    ball.pop();
  }

  private shellHits(a: Enemy, b: Enemy): void {
    let shell: Shelly | null = null;
    let victim: Enemy | null = null;
    if (a instanceof Shelly && a.isLethalShell()) {
      shell = a;
      victim = b;
    } else if (b instanceof Shelly && b.isLethalShell()) {
      shell = b;
      victim = a;
    }
    if (!shell || !victim || victim === shell || victim.dead || !victim.active) return;
    if (victim instanceof Boss) return;
    this.addScore(victim.scoreValue * 2, victim.x, victim.y - 10);
    victim.knockOut(shell.body.velocity.x > 0 ? 1 : -1);
    audio.sfx('kick');
  }

  // -------------------------------------------------------------------------
  // Death / finish flows
  // -------------------------------------------------------------------------

  private onPlayerDeathStarted(): void {
    if (this.dying || !this.scene.isActive()) return;
    if (this.player.alive) return; // damage() returns; only react to real death
    this.dying = true;
    audio.tempoScale = 1;
    this.time.delayedCall(1900, () => {
      const lives = ((this.registry.get('lives') as number) ?? 1) - 1;
      this.registry.set('lives', lives);
      if (lives >= 0) {
        const spawn =
          this.checkpointSpawn ??
          (this.activeCheckpoint() ? { x: this.activeCheckpoint()!.x, y: this.activeCheckpoint()!.y } : undefined);
        this.scene.stop('ui');
        this.scene.restart({ level: this.levelIndex, spawn });
      } else {
        this.gotoResult('gameover');
      }
    });
  }

  private activeCheckpoint(): Checkpoint | null {
    for (const cp of this.checkpoints) if (cp.activated) return cp;
    return null;
  }

  private gotoResult(mode: 'complete' | 'gameover' | 'victory'): void {
    const earned = ((this.registry.get('score') as number) ?? 0) - this.levelStartScore;
    const coinsEarned = ((this.registry.get('coins') as number) ?? 0) - this.levelStartCoins;
    this.scene.stop('ui');
    this.scene.start('result', {
      mode,
      levelIndex: this.levelIndex,
      score: (this.registry.get('score') as number) ?? 0,
      earned,
      coins: Math.max(0, coinsEarned),
      timeUsed: this.def.time - this.timeLeft
    });
  }

  private startFinish(): void {
    if (this.finishing) return;
    this.finishing = true;
    const p = this.player;
    p.controlled = false;
    p.body.setVelocity(0, 0);
    audio.stopMusic();
    audio.sfx('flag');

    // flag height bonus
    const poleTop = this.flagBaseY - 8 * TILE;
    const grabHeight = Phaser.Math.Clamp((this.flagBaseY - p.y) / (this.flagBaseY - poleTop), 0, 1);
    const bonus = Math.round((grabHeight * RULES.flagMaxBonus) / 100) * 100;
    if (bonus > 0) this.addScore(bonus, this.flagX, p.y - 16);

    p.x = this.flagX - 6;
    p.setFlipX(false);

    // slide down the pole
    this.tweens.add({
      targets: p,
      y: this.flagBaseY,
      duration: 600,
      ease: 'Quad.In'
    });
    if (this.flagPennant) {
      this.tweens.add({
        targets: this.flagPennant,
        y: this.flagBaseY - 24,
        duration: 600,
        ease: 'Quad.In'
      });
    }

    this.time.delayedCall(800, () => {
      // hop off and walk right
      p.setFlipX(false);
      this.tweens.add({
        targets: p,
        x: p.x + 56,
        duration: 800,
        onComplete: () => p.setVisible(true)
      });
      // fireworks + time bonus
      audio.sfx('victory');
      for (let i = 0; i < 6; i++) {
        this.time.delayedCall(150 * i, () => {
          this.sparkFx.explode(
            14,
            this.flagX + Phaser.Math.Between(-60, 60),
            this.flagBaseY - Phaser.Math.Between(60, 130)
          );
        });
      }
      const timeBonus = this.timeLeft * RULES.timeBonusPerSec;
      this.addScore(timeBonus, this.flagX + 30, this.flagBaseY - 60);

      this.time.delayedCall(1500, () => {
        const earned = ((this.registry.get('score') as number) ?? 0) - this.levelStartScore;
        const coinsEarned = ((this.registry.get('coins') as number) ?? 0) - this.levelStartCoins;
        saves.unlockUpTo(this.levelIndex + 2);
        saves.recordResult(this.levelIndex, {
          score: earned,
          coins: Math.max(0, coinsEarned),
          time: this.def.time - this.timeLeft
        });
        if (this.levelIndex === LEVEL_COUNT - 1) {
          saves.setBeaten();
          this.gotoResult('victory');
        } else {
          this.gotoResult('complete');
        }
      });
    });
  }

  private tryWarp(): boolean {
    if (this.warps.length < 2 || !this.player.body.blocked.down || !this.inp.down()) return false;
    const p = this.player;
    for (let i = 0; i < this.warps.length; i++) {
      const w = this.warps[i];
      if (Math.abs(p.x - w.cx) <= 10 && Math.abs(p.body.bottom - w.topY) <= 3) {
        const partner = this.warps[i % 2 === 0 ? i + 1 : i - 1];
        if (!partner) return false;
        this.doWarp(w, partner);
        return true;
      }
    }
    return false;
  }

  private doWarp(_from: WarpPoint, to: WarpPoint): void {
    const p = this.player;
    this.warping = true;
    p.controlled = false;
    p.body.enable = false;
    audio.sfx('warp');
    this.tweens.add({
      targets: p,
      y: p.y + 18,
      duration: 450,
      onComplete: () => {
        this.cameras.main.fadeOut(220, 8, 8, 16);
        this.time.delayedCall(260, () => {
          p.setPosition(to.cx, to.topY + 16);
          this.cameras.main.fadeIn(220, 8, 8, 16);
          this.tweens.add({
            targets: p,
            y: to.topY,
            duration: 350,
            onComplete: () => {
              p.body.reset(to.cx, to.topY);
              p.body.enable = true;
              p.controlled = true;
              this.warping = false;
            }
          });
        });
      }
    });
  }

  // -------------------------------------------------------------------------
  // Update loop
  // -------------------------------------------------------------------------

  update(time: number, delta: number): void {
    this.inp.update();

    // parallax
    const cam = this.cameras.main;
    this.skyTile.tilePositionX = cam.scrollX * 0.04;
    this.hillsFar.tilePositionX = cam.scrollX * 0.2;
    this.hillsNear.tilePositionX = cam.scrollX * 0.45;

    if (this.inp.mutePressed()) {
      audio.setMuted(!audio.muted);
      saves.setMuted(audio.muted);
    }
    if (this.inp.pausePressed() && !this.finishing && !this.dying) {
      (this.scene.get('ui') as UIScene).openPause();
      return;
    }

    // water state
    if (this.def.water !== undefined) {
      this.player.inWater = this.player.y > this.def.water * TILE + 4;
    }

    this.player.update(this.inp, time, delta);

    // carried by platforms
    if (this.ridingPlatform && this.player.body.touching.down) {
      this.player.x += this.ridingPlatform.deltaX;
      if (this.ridingPlatform.deltaY > 0) this.player.y += this.ridingPlatform.deltaY;
    }
    this.ridingPlatform = null;

    // ground resets stomp combo
    if (this.player.body.blocked.down) this.stompCombo = 0;

    // camera lookahead
    const targetOffset = -this.player.facing * 26;
    cam.followOffset.x = Phaser.Math.Linear(cam.followOffset.x, targetOffset, 0.04);

    // fire flower shooting
    if (
      this.player.alive && this.player.controlled && this.player.power === 'fire' &&
      this.inp.firePressed() && this.fireballs.countActive(true) < 2
    ) {
      this.fireballs.add(new Fireball(
        this, this.player.x + this.player.facing * 9, this.player.y - 16, this.player.facing
      ));
      audio.sfx('fireball');
    }

    // enemies
    const playerRef = this.player;
    this.allEnemies().forEach((e) => {
      if (!e.active) return;
      if (!e.dead && Math.abs(e.x - playerRef.x) < 560) e.tick(time, delta, playerRef);
      if (e.y > ROWS * TILE + 90) e.destroy();
    });

    // firebars
    for (const fb of this.firebars) {
      fb.update(time, delta);
      if (
        this.player.alive && !this.player.isInvulnerable(time) &&
        fb.hits(this.player.body.left, this.player.body.top, this.player.body.width, this.player.body.height)
      ) {
        if (this.player.damage(time)) this.onPlayerDeathStarted();
      }
    }

    // cannons
    for (const cn of this.cannons) {
      if (time > cn.nextAt) {
        cn.nextAt = time + 3600 + Math.random() * 600;
        const dx = this.player.x - cn.x;
        if (Math.abs(dx) < 280 && Math.abs(dx) > 40 && this.player.alive) {
          const dir = Math.sign(dx) || 1;
          this.floaters.add(new Bullet(this, cn.x + dir * 14, cn.y, dir));
          audio.sfx('shoot');
          this.popFx.explode(4, cn.x + dir * 12, cn.y);
        }
      }
    }

    // checkpoints
    for (const cp of this.checkpoints) {
      if (!cp.activated && Math.abs(cp.x - this.player.x) < 12 && Math.abs(cp.y - this.player.y) < 30) {
        cp.activate();
        this.checkpointSpawn = { x: cp.x, y: cp.y };
        audio.sfx('select');
        this.textPop(cp.x, cp.y - 36, 'CHECKPOINT', '#58f868');
      }
    }

    // boss arena activation
    if (this.boss && !this.bossActivated && !this.boss.dead) {
      if (this.player.x > this.boss.x - 250) {
        this.bossActivated = true;
        const left = Math.max(0, this.boss.x - 280);
        cam.setBounds(left, 0, Math.min(this.worldW - left, 580), ROWS * TILE);
        this.cameras.main.shake(200, 0.006);
      }
    }

    // goal flag
    if (!this.finishing && !this.dying && this.player.alive && this.flagX > 0 &&
      Math.abs(this.player.x - this.flagX) < 6 && (!this.boss || this.bossDefeated)) {
      this.startFinish();
    }

    // warp pipes
    if (!this.warping && !this.finishing && this.player.alive && this.player.controlled) {
      this.tryWarp();
    }

    // fell out of the world
    if (this.player.alive && this.player.y > ROWS * TILE + 48) {
      this.player.kill();
    }
  }
}

import Phaser from 'phaser';
import { LEVELS } from '../levels';
import { LEVEL_COUNT, FONT } from '../config';
import { audio } from '../audio';
import { saves } from '../save';

interface Cell {
  box: Phaser.GameObjects.Rectangle;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

export class LevelSelectScene extends Phaser.Scene {
  private idx = 0;
  private cells: Cell[] = [];
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private starting = false;

  constructor() {
    super('select');
  }

  create(): void {
    this.starting = false;
    this.cells = [];
    const save = saves.get();

    this.add.tileSprite(240, 136, 480, 272, 'sky-grass').setDepth(-10);
    this.add.tileSprite(240, 222, 480, 120, 'hills-near-grass').setDepth(-9).setAlpha(0.7);

    this.add.text(240, 22, 'SELECT LEVEL', {
      fontFamily: FONT.family, fontSize: '16px', color: '#f8d020',
      stroke: '#181820', strokeThickness: 4
    }).setOrigin(0.5).setResolution(FONT.res);

    const totalBest = save.best.reduce((acc, b) => acc + (b?.score ?? 0), 0);
    this.add.text(240, 42, `BEST TOTAL ${String(totalBest).padStart(6, '0')}${save.beaten ? '   [GAME CLEARED]' : ''}`, {
      fontFamily: FONT.family, fontSize: '8px', color: '#ffffff',
      stroke: '#181820', strokeThickness: 2
    }).setOrigin(0.5).setResolution(FONT.res);

    for (let i = 0; i < LEVEL_COUNT; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const x = 240 + (col - 2) * 90;
      const y = 104 + row * 78;
      const locked = i >= save.unlocked;

      const frame = this.add.rectangle(x, y, 66, 50, 0x000000, 0).setStrokeStyle(2, 0xf8d020, 1);
      frame.setVisible(false);
      const box = this.add.rectangle(x, y, 60, 44, locked ? 0x2a2c3c : 0x3858c8, 0.92)
        .setStrokeStyle(2, locked ? 0x44465a : 0x88a8f8, 1);

      this.add.text(x, y - 8, locked ? '?' : `${i + 1}`, {
        fontFamily: FONT.family, fontSize: '16px',
        color: locked ? '#666a80' : '#ffffff', stroke: '#181820', strokeThickness: 3
      }).setOrigin(0.5).setResolution(FONT.res);

      const best = save.best[i];
      this.add.text(x, y + 12, locked ? 'LOCKED' : best ? `${best.score}` : '- - -', {
        fontFamily: FONT.family, fontSize: '7px',
        color: locked ? '#666a80' : best ? '#f8d020' : '#c8c8d8'
      }).setOrigin(0.5).setResolution(FONT.res);

      this.add.text(x, y + 33, locked ? '' : LEVELS[i].name, {
        fontFamily: FONT.family, fontSize: '6px', color: '#e8e8f0',
        stroke: '#181820', strokeThickness: 2
      }).setOrigin(0.5).setResolution(FONT.res);

      box.setInteractive({ useHandCursor: !locked });
      box.on('pointerover', () => this.select(i));
      box.on('pointerdown', () => {
        this.select(i);
        this.launch();
      });

      this.cells.push({ box, frame, locked });
    }

    this.add.text(240, 262, 'ARROWS MOVE   ENTER PLAY   ESC TITLE', {
      fontFamily: FONT.family, fontSize: '7px', color: '#e8e8f0',
      stroke: '#181820', strokeThickness: 2
    }).setOrigin(0.5).setResolution(FONT.res);

    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,ENTER,SPACE,Z,ESC', true, false) as Record<
        string, Phaser.Input.Keyboard.Key
      >;
    }

    // default selection: first unbeaten level
    this.idx = Math.min(save.unlocked - 1, LEVEL_COUNT - 1);
    this.select(this.idx);

    audio.playMusic('title');
    this.cameras.main.fadeIn(300, 8, 8, 16);
  }

  private select(i: number): void {
    this.idx = Phaser.Math.Clamp(i, 0, LEVEL_COUNT - 1);
    this.cells.forEach((c, j) => c.frame.setVisible(j === this.idx));
  }

  private launch(): void {
    const cell = this.cells[this.idx];
    if (cell.locked) {
      audio.sfx('bump');
      return;
    }
    if (this.starting) return;
    this.starting = true;
    audio.sfx('select');
    audio.stopMusic();
    this.cameras.main.fadeOut(300, 8, 8, 16);
    this.time.delayedCall(320, () => this.scene.start('game', { level: this.idx, fresh: true }));
  }

  update(): void {
    if (!this.keys || this.starting) return;
    const J = Phaser.Input.Keyboard.JustDown;
    if (J(this.keys.LEFT) || J(this.keys.A)) {
      this.select(this.idx - 1);
      audio.sfx('select');
    } else if (J(this.keys.RIGHT) || J(this.keys.D)) {
      this.select(this.idx + 1);
      audio.sfx('select');
    } else if (J(this.keys.UP) || J(this.keys.W)) {
      this.select(this.idx - 5);
      audio.sfx('select');
    } else if (J(this.keys.DOWN) || J(this.keys.S)) {
      this.select(this.idx + 5);
      audio.sfx('select');
    } else if (J(this.keys.ENTER) || J(this.keys.SPACE) || J(this.keys.Z)) {
      this.launch();
    } else if (J(this.keys.ESC)) {
      audio.stopMusic();
      this.scene.start('title');
    }
  }
}

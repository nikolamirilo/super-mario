import Phaser from 'phaser';
import { audio } from '../audio';
import { saves } from '../save';
import { FONT, LEVEL_COUNT } from '../config';

interface ResultData {
  mode: 'complete' | 'gameover' | 'victory';
  levelIndex: number;
  score: number;
  earned: number;
  coins: number;
  timeUsed: number;
}

export class ResultScene extends Phaser.Scene {
  private payload!: ResultData;
  private items: Phaser.GameObjects.Text[] = [];
  private actions: (() => void)[] = [];
  private idx = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() {
    super('result');
  }

  init(data: ResultData): void {
    this.payload = data;
    this.items = [];
    this.actions = [];
    this.idx = 0;
  }

  create(): void {
    const { mode, levelIndex, score, earned, coins, timeUsed } = this.payload;
    audio.stopMusic();
    audio.tempoScale = 1;

    const themeKey = mode === 'gameover' ? 'sky-castle' : 'sky-grass';
    this.add.tileSprite(240, 136, 480, 272, themeKey).setDepth(-10);
    this.add.rectangle(240, 136, 480, 272, 0x080810, 0.55);
    this.add.rectangle(240, 136, 360, 216, 0x10121f, 0.92).setStrokeStyle(2, 0xf8d020, 1);

    const titles: Record<ResultData['mode'], [string, string]> = {
      complete: ['LEVEL CLEAR!', '#58f868'],
      gameover: ['GAME OVER', '#f85838'],
      victory: ['KINGDOM SAVED!', '#f8d020']
    };
    const [title, color] = titles[mode];
    this.add.text(240, 58, title, {
      fontFamily: FONT.family, fontSize: '20px', color,
      stroke: '#181820', strokeThickness: 5
    }).setOrigin(0.5).setResolution(FONT.res);

    if (mode === 'victory') {
      this.add.text(240, 82, 'YOU CONQUERED ALL 10 LEVELS', {
        fontFamily: FONT.family, fontSize: '8px', color: '#ffffff'
      }).setOrigin(0.5).setResolution(FONT.res);
      audio.unlock();
      audio.sfx('victory');
    }

    const best = saves.get().best[levelIndex];
    const isNewBest = mode !== 'gameover' && best !== null && best.score === earned && earned > 0;

    const lines: string[] = mode === 'gameover'
      ? [`TOTAL SCORE  ${score}`, '', 'THE KINGDOM STILL NEEDS YOU...']
      : [
          `LEVEL SCORE  ${earned}${isNewBest ? '  * NEW BEST *' : ''}`,
          `TOTAL SCORE  ${score}`,
          `COINS        ${coins}`,
          `TIME         ${timeUsed}s`
        ];
    lines.forEach((line, i) => {
      this.add.text(150, 102 + i * 16, line, {
        fontFamily: FONT.family, fontSize: '8px',
        color: line.includes('NEW BEST') ? '#f8d020' : '#ffffff'
      }).setResolution(FONT.res);
    });

    // menu
    const opts: [string, () => void][] = [];
    if (mode === 'complete') {
      if (levelIndex + 1 < LEVEL_COUNT) {
        opts.push(['NEXT LEVEL', () => this.scene.start('game', { level: levelIndex + 1 })]);
      }
      opts.push(['REPLAY LEVEL', () => this.scene.start('game', { level: levelIndex, fresh: true })]);
      opts.push(['LEVEL SELECT', () => this.scene.start('select')]);
    } else if (mode === 'gameover') {
      opts.push(['TRY AGAIN', () => this.scene.start('game', { level: levelIndex, fresh: true })]);
      opts.push(['LEVEL SELECT', () => this.scene.start('select')]);
    } else {
      opts.push(['LEVEL SELECT', () => this.scene.start('select')]);
      opts.push(['REPLAY FINALE', () => this.scene.start('game', { level: levelIndex, fresh: true })]);
    }

    opts.forEach(([label, action], i) => {
      const t = this.add.text(240, 178 + i * 20, label, {
        fontFamily: FONT.family, fontSize: '10px', color: '#ffffff'
      }).setOrigin(0.5).setResolution(FONT.res);
      t.setInteractive({ useHandCursor: true });
      t.on('pointerover', () => this.select(i));
      t.on('pointerdown', () => this.activate(i));
      this.items.push(t);
      this.actions.push(action);
    });
    this.select(0);

    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('UP,DOWN,W,S,ENTER,SPACE,Z', true, false) as Record<
        string, Phaser.Input.Keyboard.Key
      >;
    }
    this.cameras.main.fadeIn(350, 8, 8, 16);
  }

  private select(i: number): void {
    this.idx = i;
    this.items.forEach((t, j) => {
      t.setColor(j === i ? '#f8d020' : '#ffffff');
      t.setText((j === i ? '> ' : '') + t.text.replace(/^> /, ''));
    });
  }

  private activate(i: number): void {
    audio.sfx('select');
    this.actions[i]();
  }

  update(): void {
    if (!this.keys) return;
    const J = Phaser.Input.Keyboard.JustDown;
    if (J(this.keys.UP) || J(this.keys.W)) {
      this.select((this.idx + this.items.length - 1) % this.items.length);
      audio.sfx('select');
    } else if (J(this.keys.DOWN) || J(this.keys.S)) {
      this.select((this.idx + 1) % this.items.length);
      audio.sfx('select');
    } else if (J(this.keys.ENTER) || J(this.keys.SPACE) || J(this.keys.Z)) {
      this.activate(this.idx);
    }
  }
}

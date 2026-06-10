import Phaser from 'phaser';
import { audio } from '../audio';
import { saves } from '../save';
import { touchState } from '../input';
import { FONT } from '../config';

const isTouchDevice = (): boolean =>
  'ontouchstart' in window || navigator.maxTouchPoints > 0;

/** HUD overlay: score/coins/lives/timer, touch controls and the pause menu. */
export class UIScene extends Phaser.Scene {
  private levelIndex = 0;
  private scoreText!: Phaser.GameObjects.Text;
  private coinText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;

  private pauseOpen = false;
  private pauseContainer: Phaser.GameObjects.Container | null = null;
  private pauseItems: Phaser.GameObjects.Text[] = [];
  private pauseIdx = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() {
    super('ui');
  }

  init(data: { levelIndex: number }): void {
    this.levelIndex = data.levelIndex ?? 0;
    this.pauseOpen = false;
    this.pauseContainer = null;
    this.pauseItems = [];
    this.pauseIdx = 0;
  }

  create(): void {
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('UP,DOWN,W,S,ENTER,SPACE,P,ESC,Z', true, false) as Record<
        string, Phaser.Input.Keyboard.Key
      >;
    }

    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: FONT.family,
      fontSize: '8px',
      color: '#ffffff',
      stroke: '#181820',
      strokeThickness: 3
    };

    // --- HUD ---
    this.scoreText = this.add.text(8, 6, 'SCORE 000000', style).setDepth(10).setResolution(FONT.res);
    this.add.image(150, 10, 'coin0').setScale(0.7).setDepth(10);
    this.coinText = this.add.text(158, 6, 'x00', style).setDepth(10).setResolution(FONT.res);
    const levelName = (this.registry.get('levelName') as string) ?? '';
    this.add.text(240, 6, levelName, { ...style, color: '#f8d020' })
      .setOrigin(0.5, 0).setDepth(10).setResolution(FONT.res);
    this.timeText = this.add.text(388, 6, 'TIME 000', style).setDepth(10).setResolution(FONT.res);
    this.add.image(338, 10, 'shroom').setScale(0.6).setDepth(10);
    this.livesText = this.add.text(346, 6, 'x0', style).setDepth(10).setResolution(FONT.res);

    this.refreshHud();
    this.registry.events.on('changedata', this.onData, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata', this.onData, this);
      this.resetTouch();
    });

    this.showIntroBanner(levelName);
    if (isTouchDevice()) this.buildTouchControls();
  }

  private onData(_parent: unknown, key: string): void {
    if (['score', 'coins', 'lives', 'time'].includes(key)) this.refreshHud();
  }

  private refreshHud(): void {
    const score = (this.registry.get('score') as number) ?? 0;
    const coins = (this.registry.get('coins') as number) ?? 0;
    const lives = (this.registry.get('lives') as number) ?? 0;
    const time = (this.registry.get('time') as number) ?? 0;
    this.scoreText.setText(`SCORE ${String(score).padStart(6, '0')}`);
    this.coinText.setText(`x${String(coins).padStart(2, '0')}`);
    this.livesText.setText(`x${lives}`);
    this.timeText.setText(`TIME ${String(Math.max(0, time)).padStart(3, '0')}`);
    this.timeText.setColor(time <= 60 ? '#f85838' : '#ffffff');
  }

  private showIntroBanner(levelName: string): void {
    const c = this.add.container(0, 0).setDepth(20);
    const bg = this.add.rectangle(240, 130, 480, 64, 0x10101c, 0.88);
    const title = this.add.text(240, 118, levelName, {
      fontFamily: FONT.family, fontSize: '14px', color: '#f8d020',
      stroke: '#181820', strokeThickness: 4
    }).setOrigin(0.5).setResolution(FONT.res);
    const lives = (this.registry.get('lives') as number) ?? 0;
    const sub = this.add.text(240, 140, `LIVES x${lives}`, {
      fontFamily: FONT.family, fontSize: '9px', color: '#ffffff'
    }).setOrigin(0.5).setResolution(FONT.res);
    c.add([bg, title, sub]);
    this.tweens.add({
      targets: c, alpha: 0, delay: 1500, duration: 400,
      onComplete: () => c.destroy()
    });
  }

  // --- Touch controls -------------------------------------------------------

  private resetTouch(): void {
    touchState.left = false;
    touchState.right = false;
    touchState.down = false;
    touchState.jump = false;
    touchState.run = false;
  }

  private buildTouchControls(): void {
    this.input.addPointer(3);
    const make = (
      x: number, y: number, key: string,
      onDown: () => void, onUp: () => void
    ): Phaser.GameObjects.Image => {
      const img = this.add.image(x, y, key).setDepth(15).setAlpha(0.8).setScrollFactor(0);
      img.setInteractive({ useHandCursor: false });
      img.on('pointerdown', () => {
        img.setAlpha(1);
        onDown();
      });
      const release = () => {
        img.setAlpha(0.8);
        onUp();
      };
      img.on('pointerup', release);
      img.on('pointerout', release);
      return img;
    };

    make(34, 238, 'btn-left', () => (touchState.left = true), () => (touchState.left = false));
    make(94, 238, 'btn-right', () => (touchState.right = true), () => (touchState.right = false));
    make(64, 188, 'btn-down', () => (touchState.down = true), () => (touchState.down = false));
    make(388, 238, 'btn-b',
      () => {
        touchState.run = true;
        touchState.fireEdge = true;
      },
      () => (touchState.run = false));
    make(444, 218, 'btn-a', () => (touchState.jump = true), () => (touchState.jump = false));

    const pauseBtn = this.add.image(456, 22, 'btn-pause').setDepth(15).setAlpha(0.8);
    pauseBtn.setInteractive();
    pauseBtn.on('pointerdown', () => this.openPause());
  }

  // --- Pause menu -----------------------------------------------------------

  openPause(): void {
    if (this.pauseOpen) return;
    this.pauseOpen = true;
    this.resetTouch();
    this.scene.pause('game');
    audio.sfx('pause');
    this.buildPauseMenu();
  }

  private buildPauseMenu(): void {
    const c = this.add.container(0, 0).setDepth(30);
    c.add(this.add.rectangle(240, 136, 480, 272, 0x080810, 0.72));
    c.add(this.add.text(240, 70, 'PAUSED', {
      fontFamily: FONT.family, fontSize: '18px', color: '#f8d020',
      stroke: '#181820', strokeThickness: 4
    }).setOrigin(0.5).setResolution(FONT.res));

    const labels = ['RESUME', 'RESTART LEVEL', 'LEVEL SELECT', this.soundLabel()];
    this.pauseItems = labels.map((label, i) => {
      const t = this.add.text(240, 116 + i * 24, label, {
        fontFamily: FONT.family, fontSize: '10px', color: '#ffffff'
      }).setOrigin(0.5).setResolution(FONT.res);
      t.setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => this.activatePauseItem(i));
      t.on('pointerover', () => this.setPauseIdx(i));
      c.add(t);
      return t;
    });
    this.pauseIdx = 0;
    this.setPauseIdx(0);
    this.pauseContainer = c;
  }

  private soundLabel(): string {
    return `SOUND: ${audio.muted ? 'OFF' : 'ON'}`;
  }

  private setPauseIdx(i: number): void {
    this.pauseIdx = i;
    this.pauseItems.forEach((t, j) => {
      t.setColor(j === i ? '#f8d020' : '#ffffff');
      t.setText((j === i ? '> ' : '') + t.text.replace(/^> /, ''));
    });
  }

  private activatePauseItem(i: number): void {
    audio.sfx('select');
    switch (i) {
      case 0:
        this.closePause();
        break;
      case 1: {
        this.closePause(false);
        const game = this.scene.get('game');
        this.scene.stop('ui');
        game.scene.restart({ level: this.levelIndex, fresh: true });
        break;
      }
      case 2:
        this.closePause(false);
        audio.stopMusic();
        this.scene.stop('game');
        this.scene.stop('ui');
        this.scene.start('select');
        break;
      case 3:
        audio.setMuted(!audio.muted);
        saves.setMuted(audio.muted);
        this.pauseItems[3].setText(this.soundLabel());
        this.setPauseIdx(3);
        break;
    }
  }

  private closePause(resume = true): void {
    this.pauseOpen = false;
    this.pauseContainer?.destroy();
    this.pauseContainer = null;
    this.pauseItems = [];
    if (resume) this.scene.resume('game');
  }

  update(): void {
    if (!this.pauseOpen || !this.keys) return;
    const J = Phaser.Input.Keyboard.JustDown;
    if (J(this.keys.UP) || J(this.keys.W)) {
      this.setPauseIdx((this.pauseIdx + this.pauseItems.length - 1) % this.pauseItems.length);
      audio.sfx('select');
    } else if (J(this.keys.DOWN) || J(this.keys.S)) {
      this.setPauseIdx((this.pauseIdx + 1) % this.pauseItems.length);
      audio.sfx('select');
    } else if (J(this.keys.ENTER) || J(this.keys.SPACE) || J(this.keys.Z)) {
      this.activatePauseItem(this.pauseIdx);
    } else if (J(this.keys.P) || J(this.keys.ESC)) {
      this.closePause();
    }
  }
}

import Phaser from 'phaser';
import { audio } from '../audio';
import { FONT } from '../config';

export class TitleScene extends Phaser.Scene {
  private started = false;

  constructor() {
    super('title');
  }

  create(): void {
    this.started = false;
    this.add.tileSprite(240, 136, 480, 272, 'sky-grass').setDepth(-10);
    const far = this.add.tileSprite(240, 212, 480, 120, 'hills-far-grass').setDepth(-9);
    const near = this.add.tileSprite(240, 222, 480, 120, 'hills-near-grass').setDepth(-8);
    this.add.tileSprite(240, 264, 480, 16, 'ground-grass').setDepth(-7);
    for (let i = 0; i < 5; i++) {
      this.add.image(60 + i * 95, 40 + (i % 2) * 26, 'cloud').setAlpha(0.9);
    }
    this.tweens.add({ targets: far, tilePositionX: 480, duration: 60000, repeat: -1 });
    this.tweens.add({ targets: near, tilePositionX: 480, duration: 30000, repeat: -1 });

    const title1 = this.add.text(240, 74, 'SUPER', {
      fontFamily: FONT.family, fontSize: '26px', color: '#f8d020',
      stroke: '#7a2818', strokeThickness: 6
    }).setOrigin(0.5).setResolution(FONT.res);
    const title2 = this.add.text(240, 108, 'PIXEL BROS', {
      fontFamily: FONT.family, fontSize: '30px', color: '#e84838',
      stroke: '#3c1408', strokeThickness: 6
    }).setOrigin(0.5).setResolution(FONT.res);
    this.tweens.add({
      targets: [title1, title2], y: '-=4', yoyo: true, repeat: -1, duration: 1300,
      ease: 'Sine.InOut'
    });

    const hero = this.add.image(240, 226, 'h-b-run0').setScale(2.4);
    this.time.addEvent({
      delay: 180, loop: true,
      callback: () => hero.setTexture(hero.texture.key === 'h-b-run0' ? 'h-b-run1' : 'h-b-run0')
    });

    const prompt = this.add.text(240, 160, 'PRESS ENTER OR TAP TO START', {
      fontFamily: FONT.family, fontSize: '10px', color: '#ffffff',
      stroke: '#181820', strokeThickness: 3
    }).setOrigin(0.5).setResolution(FONT.res);
    this.tweens.add({ targets: prompt, alpha: 0.25, yoyo: true, repeat: -1, duration: 600 });

    this.add.text(240, 252, 'ARROWS / WASD MOVE   SPACE JUMP   SHIFT RUN + FIRE   P PAUSE   M MUTE', {
      fontFamily: FONT.family, fontSize: '7px', color: '#e8e8f0',
      stroke: '#181820', strokeThickness: 2
    }).setOrigin(0.5).setResolution(FONT.res);

    this.add.text(474, 264, 'v1.0', {
      fontFamily: FONT.family, fontSize: '7px', color: '#c8c8d8'
    }).setOrigin(1, 0.5).setResolution(FONT.res);

    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (['Enter', ' ', 'z', 'Z'].includes(e.key)) this.startGame();
    });
    this.input.on('pointerdown', () => this.startGame());
  }

  private startGame(): void {
    if (this.started) return;
    this.started = true;
    audio.unlock();
    audio.sfx('select');
    this.cameras.main.fadeOut(300, 8, 8, 16);
    this.time.delayedCall(320, () => this.scene.start('select'));
  }
}

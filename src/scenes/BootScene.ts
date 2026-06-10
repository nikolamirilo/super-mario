import Phaser from 'phaser';
import { generateAllTextures } from '../gfx';
import { audio } from '../audio';
import { saves } from '../save';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    generateAllTextures(this);

    // global coin spin animation (frames span multiple generated textures)
    if (!this.anims.exists('coin-spin')) {
      this.anims.create({
        key: 'coin-spin',
        frames: [
          { key: 'coin0', frame: '__BASE' },
          { key: 'coin1', frame: '__BASE' },
          { key: 'coin2', frame: '__BASE' },
          { key: 'coin1', frame: '__BASE' }
        ],
        frameRate: 8,
        repeat: -1
      });
    }

    const save = saves.load();
    audio.setMuted(save.muted);

    this.scene.start('title');
  }
}

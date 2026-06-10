import Phaser from 'phaser';
import { generateSprites } from './sprites';
import { generateBackgrounds, generateTiles, generateUi } from './tiles';

/** Generate every texture used by the game. Called once from BootScene. */
export function generateAllTextures(scene: Phaser.Scene): void {
  generateSprites(scene);
  generateTiles(scene);
  generateBackgrounds(scene);
  generateUi(scene);
}

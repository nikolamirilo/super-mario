// Game bootstrap: renderer + scene registry.

import { audio } from './audio';
import { saves } from './save';
import { App } from './engine/core';
import { GameScene } from './scenes3d/GameScene';
import { CharacterSelectScene, LevelSelectScene, ResultScene, TitleScene } from './scenes3d/menus';

// Browsers require a user gesture before audio can start.
const unlock = (): void => audio.unlock();
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);
window.addEventListener('touchend', unlock);

const save = saves.load();
audio.setMuted(save.muted);

const container = document.getElementById('game') as HTMLElement;
const uiRoot = document.getElementById('ui') as HTMLDivElement;

const app = new App(container, uiRoot);
app.register('title', () => new TitleScene());
app.register('chars', () => new CharacterSelectScene());
app.register('select', () => new LevelSelectScene());
app.register('game', () => new GameScene());
app.register('result', () => new ResultScene());
app.start('title');

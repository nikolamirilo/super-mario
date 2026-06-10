// Run state shared between scenes (replaces the Phaser registry).

import { RULES } from './config';

export interface Session {
  score: number;
  coins: number;
  lives: number;
  time: number;
  levelName: string;
}

export const session: Session = {
  score: 0,
  coins: 0,
  lives: RULES.startLives,
  time: 0,
  levelName: ''
};

export function resetSession(): void {
  session.score = 0;
  session.coins = 0;
  session.lives = RULES.startLives;
}

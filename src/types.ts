export type PowerState = 'small' | 'big' | 'fire';

/** Minimal interface objects need from the level (O(1) tile lookups). */
export interface TileLookup {
  solidAtPx(x: number, y: number): boolean;
}

export interface SessionState {
  lives: number;
  score: number;
  coins: number;
}

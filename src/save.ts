import { LEVEL_COUNT, SAVE_KEY } from './config';

export interface BestResult {
  score: number;
  coins: number;
  time: number;
}

export interface SaveData {
  unlocked: number; // number of unlocked levels (1..LEVEL_COUNT)
  best: (BestResult | null)[];
  muted: boolean;
  beaten: boolean; // game completed at least once
  character: string; // selected playable character id
}

function defaults(): SaveData {
  return {
    unlocked: 1,
    best: Array.from({ length: LEVEL_COUNT }, () => null),
    muted: false,
    beaten: false,
    character: 'nikola'
  };
}

/** Persistence with a graceful in-memory fallback when storage is blocked. */
class SaveManager {
  private memory: SaveData = defaults();
  private storageOk = true;

  load(): SaveData {
    if (this.storageOk) {
      try {
        const raw = window.localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<SaveData>;
          this.memory = { ...defaults(), ...parsed, best: this.fixBest(parsed.best) };
        }
      } catch {
        this.storageOk = false;
      }
    }
    return this.memory;
  }

  private fixBest(best: unknown): (BestResult | null)[] {
    const out = defaults().best;
    if (Array.isArray(best)) {
      for (let i = 0; i < Math.min(best.length, LEVEL_COUNT); i++) {
        const b = best[i] as BestResult | null;
        if (b && typeof b.score === 'number') out[i] = b;
      }
    }
    return out;
  }

  save(data: SaveData): void {
    this.memory = data;
    if (!this.storageOk) return;
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      this.storageOk = false;
    }
  }

  get(): SaveData {
    return this.memory;
  }

  unlockUpTo(level: number): void {
    const d = this.get();
    if (level > d.unlocked) {
      d.unlocked = Math.min(level, LEVEL_COUNT);
      this.save(d);
    }
  }

  recordResult(levelIndex: number, result: BestResult): boolean {
    const d = this.get();
    const prev = d.best[levelIndex];
    if (!prev || result.score > prev.score) {
      d.best[levelIndex] = result;
      this.save(d);
      return true;
    }
    return false;
  }

  setMuted(m: boolean): void {
    const d = this.get();
    d.muted = m;
    this.save(d);
  }

  setCharacter(id: string): void {
    const d = this.get();
    d.character = id;
    this.save(d);
  }

  setBeaten(): void {
    const d = this.get();
    d.beaten = true;
    this.save(d);
  }
}

export const saves = new SaveManager();

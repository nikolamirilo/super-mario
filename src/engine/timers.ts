// Tiny timer + tween hub. Each scene owns one; it advances with the scene's
// fixed-step clock, so pausing a scene freezes its timers (Phaser-like).

export type Ease = (t: number) => number;

export const Eases = {
  linear: (t: number) => t,
  quadIn: (t: number) => t * t,
  quadOut: (t: number) => t * (2 - t),
  cubicOut: (t: number) => 1 - Math.pow(1 - t, 3),
  sineInOut: (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t)
} as const;

interface Timer {
  at: number;
  fn: () => void;
  done: boolean;
}

interface Tween {
  start: number;
  duration: number;
  ease: Ease;
  yoyo: boolean;
  repeat: number; // remaining extra cycles (-1 = forever)
  onUpdate: (t: number) => void;
  onComplete?: () => void;
  done: boolean;
}

export class Timeline {
  now = 0;
  private timers: Timer[] = [];
  private tweens: Tween[] = [];

  /** Run fn after ms (scene time). */
  delayedCall(ms: number, fn: () => void): void {
    this.timers.push({ at: this.now + ms, fn, done: false });
  }

  /**
   * Generic tween: onUpdate receives the eased 0..1 progress.
   * With yoyo the progress goes 0->1->0 within one cycle.
   */
  tween(opts: {
    duration: number;
    ease?: Ease;
    yoyo?: boolean;
    repeat?: number;
    delay?: number;
    onUpdate: (t: number) => void;
    onComplete?: () => void;
  }): Tween {
    const tw: Tween = {
      start: this.now + (opts.delay ?? 0),
      duration: Math.max(1, opts.duration),
      ease: opts.ease ?? Eases.linear,
      yoyo: opts.yoyo ?? false,
      repeat: opts.repeat ?? 0,
      onUpdate: opts.onUpdate,
      onComplete: opts.onComplete,
      done: false
    };
    this.tweens.push(tw);
    return tw;
  }

  update(deltaMs: number): void {
    this.now += deltaMs;

    if (this.timers.length > 0) {
      const due = this.timers.filter((t) => !t.done && this.now >= t.at);
      for (const t of due) t.done = true;
      this.timers = this.timers.filter((t) => !t.done);
      for (const t of due) t.fn();
    }

    for (const tw of this.tweens) {
      if (tw.done || this.now < tw.start) continue;
      const cycle = tw.yoyo ? tw.duration * 2 : tw.duration;
      const elapsed = this.now - tw.start;
      if (elapsed >= cycle) {
        if (tw.repeat === -1 || tw.repeat > 0) {
          if (tw.repeat > 0) tw.repeat -= 1;
          tw.start = this.now;
          tw.onUpdate(tw.yoyo ? 0 : 1);
          continue;
        }
        tw.done = true;
        tw.onUpdate(tw.yoyo ? 0 : 1);
        tw.onComplete?.();
        continue;
      }
      let p = elapsed / tw.duration;
      if (tw.yoyo && p > 1) p = 2 - p;
      tw.onUpdate(tw.ease(Math.min(1, Math.max(0, p))));
    }
    this.tweens = this.tweens.filter((t) => !t.done);
  }

  clear(): void {
    this.timers = [];
    this.tweens = [];
  }
}

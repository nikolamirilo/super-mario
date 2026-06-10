// Unified input: keyboard (arrows + WASD, Space/Z jump, Shift/X run) merged
// with the on-screen touch buttons. Engine-agnostic (no framework imports).

/** Shared state written by the on-screen touch controls (hud.ts). */
export const touchState = {
  left: false,
  right: false,
  down: false,
  jump: false,
  run: false,
  /** One-shot flag set by the touch B button (fire). */
  fireEdge: false
};

/** Physical key codes we listen to (KeyboardEvent.code values). */
const CODES = [
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyC',
  'Space', 'KeyZ', 'KeyX', 'KeyM', 'KeyP',
  'ShiftLeft', 'ShiftRight', 'Escape', 'Enter'
] as const;

type Code = (typeof CODES)[number];

/**
 * Global keyboard tracker with per-frame "just pressed" edges.
 * Call beginFrame() exactly once per game frame before reading edges.
 */
class Keyboard {
  private held = new Set<string>();
  private queued = new Set<string>();
  private edges = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (!CODES.includes(e.code as Code)) return;
      // stop the page from scrolling on Space / arrows
      e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      this.queued.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
    });
  }

  beginFrame(): void {
    this.edges = this.queued;
    this.queued = new Set();
  }

  isDown(code: Code): boolean {
    return this.held.has(code);
  }

  justDown(code: Code): boolean {
    return this.edges.has(code);
  }

  anyDown(...codes: Code[]): boolean {
    return codes.some((c) => this.held.has(c));
  }

  anyJustDown(...codes: Code[]): boolean {
    return codes.some((c) => this.edges.has(c));
  }
}

export const keyboard = new Keyboard();

/** High-level game input, shared semantics with the original 2D version. */
export class InputManager {
  private prevTouchJump = false;
  private touchJumpEdge = false;

  /** Call once per frame (after keyboard.beginFrame), before reading edges. */
  update(): void {
    this.touchJumpEdge = touchState.jump && !this.prevTouchJump;
    this.prevTouchJump = touchState.jump;
  }

  left(): boolean {
    return keyboard.anyDown('ArrowLeft', 'KeyA') || touchState.left;
  }

  right(): boolean {
    return keyboard.anyDown('ArrowRight', 'KeyD') || touchState.right;
  }

  down(): boolean {
    return keyboard.anyDown('ArrowDown', 'KeyS') || touchState.down;
  }

  up(): boolean {
    return keyboard.anyDown('ArrowUp', 'KeyW');
  }

  jumpHeld(): boolean {
    return keyboard.anyDown('Space', 'KeyZ', 'ArrowUp', 'KeyW') || touchState.jump;
  }

  jumpPressed(): boolean {
    return keyboard.anyJustDown('Space', 'KeyZ', 'ArrowUp', 'KeyW') || this.touchJumpEdge;
  }

  runHeld(): boolean {
    return keyboard.anyDown('ShiftLeft', 'ShiftRight', 'KeyX') || touchState.run;
  }

  firePressed(): boolean {
    if (touchState.fireEdge) {
      touchState.fireEdge = false;
      return true;
    }
    return keyboard.anyJustDown('KeyX', 'ShiftLeft', 'ShiftRight');
  }

  pausePressed(): boolean {
    return keyboard.anyJustDown('KeyP', 'Escape');
  }

  mutePressed(): boolean {
    return keyboard.anyJustDown('KeyM');
  }

  confirmPressed(): boolean {
    return keyboard.anyJustDown('Enter', 'Space', 'KeyZ');
  }
}

export const resetTouch = (): void => {
  touchState.left = false;
  touchState.right = false;
  touchState.down = false;
  touchState.jump = false;
  touchState.run = false;
  touchState.fireEdge = false;
};

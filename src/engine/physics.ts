// Custom AABB platformer physics. Replicates the Arcade Physics semantics the
// game was originally tuned against: X-then-Y separation, symmetric terminal
// velocity clamping, one-way platforms, bottom-only hidden blocks and
// "blocked" flags. All gameplay units are pixels (16 px = 1 tile), y down.

import { GRAVITY, PHYSICS as P, TILE } from '../config';

export type BoxKind = 'solid' | 'oneway' | 'bottomOnly';

/** A movable/toggleable solid rectangle (blocks, gates, platforms, springs). */
export class SolidBox {
  prevTop: number;

  /** Only the player collides with this box (springs, ride platforms). */
  playerOnly = false;

  constructor(
    public x: number,
    public y: number,
    public w: number,
    public h: number,
    public kind: BoxKind = 'solid',
    public owner: unknown = null,
    public enabled = true
  ) {
    this.prevTop = y;
  }

  get left(): number { return this.x; }
  get right(): number { return this.x + this.w; }
  get top(): number { return this.y; }
  get bottom(): number { return this.y + this.h; }

  /** Call when moving the box manually (platforms) to keep carry logic right. */
  moveTo(x: number, y: number): void {
    this.prevTop = this.y;
    this.x = x;
    this.y = y;
  }

  syncPrev(): void {
    this.prevTop = this.y;
  }
}

export interface HeadHit {
  box: SolidBox;
  overlapX: number;
}

export interface BlockedFlags {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export class Body {
  x = 0; // top-left, px
  y = 0;
  vx = 0;
  vy = 0;

  allowGravity = true;
  gravityScale = 1;
  /** Symmetric |vy| clamp, like Arcade's maxVelocityY. */
  maxVelY: number = P.maxFall;
  bounceY = 0;

  /** Master switch: no integration, no collisions, no overlaps. */
  enable = true;
  /** When false the body moves but passes through everything. */
  collisions = true;
  /** Clamp x into [0, worldW] (player, boss). */
  collideWorldX = false;

  collideTiles = true;
  collideBoxes = true;
  collideOneways = true;
  /** Player flag: enables collision with playerOnly boxes. */
  isPlayer = false;

  blocked: BlockedFlags = { up: false, down: false, left: false, right: false };
  /** Owner of the surface we landed on this step (platform riding, springs). */
  standingOn: unknown = null;
  standingOnBox: SolidBox | null = null;
  /** Solids head-bumped this step (question blocks, bricks). */
  headHits: HeadHit[] = [];

  private prevBottom = 0;
  private prevStandingOnBox: SolidBox | null = null;

  constructor(public w: number, public h: number) {}

  get left(): number { return this.x; }
  get right(): number { return this.x + this.w; }
  get top(): number { return this.y; }
  get bottom(): number { return this.y + this.h; }
  get centerX(): number { return this.x + this.w / 2; }
  get centerY(): number { return this.y + this.h / 2; }

  /** Position the body by feet anchor (center-x, bottom-y). */
  setFeet(cx: number, bottomY: number): void {
    this.x = cx - this.w / 2;
    this.y = bottomY - this.h;
  }

  /** Resize while preserving the feet anchor. */
  resize(w: number, h: number): void {
    const cx = this.centerX;
    const bottom = this.bottom;
    this.w = w;
    this.h = h;
    this.setFeet(cx, bottom);
  }

  /** Hard reposition, clearing motion (Arcade body.reset). */
  reset(cx: number, bottomY: number): void {
    this.setFeet(cx, bottomY);
    this.vx = 0;
    this.vy = 0;
    this.prevBottom = this.bottom;
  }

  intersects(o: { left: number; right: number; top: number; bottom: number }): boolean {
    return this.left < o.right && this.right > o.left && this.top < o.bottom && this.bottom > o.top;
  }

  /** @internal used by PhysicsWorld */
  _beginStep(): void {
    this.prevBottom = this.bottom;
    this.prevStandingOnBox = this.standingOnBox;
    this.blocked.up = false;
    this.blocked.down = false;
    this.blocked.left = false;
    this.blocked.right = false;
    this.standingOn = null;
    this.standingOnBox = null;
    this.headHits = [];
  }

  /** @internal */
  get _prevBottom(): number {
    return this.prevBottom;
  }

  /** @internal */
  get _prevStandingOnBox(): SolidBox | null {
    return this.prevStandingOnBox;
  }
}

const EPS = 0.001;
const ONEWAY_EPS = 1.0;

export class PhysicsWorld {
  /** Static, never-changing solid tiles (ground, pipes, cannons, anchors). */
  private grid: boolean[][] = [];
  private rows = 0;
  private cols = 0;
  worldW = 0;

  /** Dynamic solids: blocks, gates, springs, one-way and moving platforms. */
  boxes: SolidBox[] = [];

  setGrid(grid: boolean[][], worldW: number): void {
    this.grid = grid;
    this.rows = grid.length;
    this.cols = this.rows > 0 ? grid[0].length : 0;
    this.worldW = worldW;
    this.boxes = [];
  }

  addBox(box: SolidBox): SolidBox {
    this.boxes.push(box);
    return box;
  }

  removeBox(box: SolidBox): void {
    const i = this.boxes.indexOf(box);
    if (i >= 0) this.boxes.splice(i, 1);
  }

  solidTileAt(c: number, r: number): boolean {
    if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return false;
    return this.grid[r][c];
  }

  /** Advance one body by dtMs against the static grid + dynamic solids. */
  step(body: Body, dtMs: number): void {
    if (!body.enable) return;
    const dt = dtMs / 1000;

    body._beginStep();

    if (body.allowGravity) {
      body.vy += GRAVITY * body.gravityScale * dt;
    }
    // Arcade maxVelocity clamps both directions
    if (body.vy > body.maxVelY) body.vy = body.maxVelY;
    if (body.vy < -body.maxVelY) body.vy = -body.maxVelY;

    // ---- X axis ----
    body.x += body.vx * dt;

    if (body.collisions) {
      if (body.collideTiles) this.resolveTilesX(body);
      if (body.collideBoxes) this.resolveBoxesX(body);
      if (body.collideWorldX) {
        if (body.x < 0) {
          body.x = 0;
          body.vx = Math.max(0, body.vx);
          body.blocked.left = true;
        } else if (body.right > this.worldW) {
          body.x = this.worldW - body.w;
          body.vx = Math.min(0, body.vx);
          body.blocked.right = true;
        }
      }
    }

    // ---- Y axis ----
    body.y += body.vy * dt;

    if (body.collisions) {
      if (body.collideTiles) this.resolveTilesY(body);
      if (body.collideBoxes) this.resolveBoxesY(body);
    }
  }

  private resolveTilesX(body: Body): void {
    const r0 = Math.max(0, Math.floor((body.top + EPS) / TILE));
    const r1 = Math.min(this.rows - 1, Math.floor((body.bottom - EPS) / TILE));
    if (body.vx > 0) {
      const c = Math.floor((body.right - EPS) / TILE);
      for (let r = r0; r <= r1; r++) {
        if (this.solidTileAt(c, r)) {
          body.x = c * TILE - body.w;
          body.vx = 0;
          body.blocked.right = true;
          return;
        }
      }
    } else if (body.vx < 0) {
      const c = Math.floor((body.left + EPS) / TILE);
      for (let r = r0; r <= r1; r++) {
        if (this.solidTileAt(c, r)) {
          body.x = (c + 1) * TILE;
          body.vx = 0;
          body.blocked.left = true;
          return;
        }
      }
    }
  }

  private resolveTilesY(body: Body): void {
    const c0 = Math.max(0, Math.floor((body.left + EPS) / TILE));
    const c1 = Math.min(this.cols - 1, Math.floor((body.right - EPS) / TILE));
    if (body.vy > 0) {
      const r = Math.floor((body.bottom - EPS) / TILE);
      for (let c = c0; c <= c1; c++) {
        if (this.solidTileAt(c, r)) {
          body.y = r * TILE - body.h;
          this.land(body, null);
          return;
        }
      }
    } else if (body.vy < 0) {
      const r = Math.floor((body.top + EPS) / TILE);
      for (let c = c0; c <= c1; c++) {
        if (this.solidTileAt(c, r)) {
          body.y = (r + 1) * TILE;
          body.vy = 0;
          body.blocked.up = true;
          return;
        }
      }
    }
  }

  private resolveBoxesX(body: Body): void {
    for (const box of this.boxes) {
      if (!box.enabled || box.kind !== 'solid') continue;
      if (box.playerOnly && !body.isPlayer) continue;
      if (!body.intersects(box)) continue;
      // ignore degenerate side contact when standing exactly on top
      if (body.bottom - box.top < EPS || box.bottom - body.top < EPS) continue;
      if (body.vx > 0 && body.right > box.left && body.left < box.left) {
        body.x = box.left - body.w;
        body.vx = 0;
        body.blocked.right = true;
      } else if (body.vx < 0 && body.left < box.right && body.right > box.right) {
        body.x = box.right;
        body.vx = 0;
        body.blocked.left = true;
      }
    }
  }

  private resolveBoxesY(body: Body): void {
    if (body.vy >= 0) {
      // falling or resting: solids and one-way platforms
      for (const box of this.boxes) {
        if (!box.enabled || box.kind === 'bottomOnly') continue;
        if (box.kind === 'oneway' && !body.collideOneways) continue;
        if (box.playerOnly && !body.isPlayer) continue;
        if (!body.intersects(box) || body.bottom <= box.top) continue;
        // land only when we came from above (one-ways track the box's own
        // motion so a rising platform keeps carrying its rider)
        const cameFromAbove =
          body._prevBottom <= (box.kind === 'oneway' ? box.prevTop : box.top) +
            body.vy / 30 + ONEWAY_EPS ||
          body._prevStandingOnBox === box;
        if (!cameFromAbove) continue;
        body.y = box.top - body.h;
        this.land(body, box);
      }
    } else {
      // rising: solids block, hidden blocks only react to head bumps
      for (const box of this.boxes) {
        if (!box.enabled || box.kind === 'oneway') continue;
        if (box.playerOnly && !body.isPlayer) continue;
        if (!body.intersects(box)) continue;
        if (body.top < box.bottom && body.bottom > box.bottom) {
          const overlapX =
            Math.min(body.right, box.right) - Math.max(body.left, box.left);
          body.y = box.bottom;
          body.vy = 0;
          body.blocked.up = true;
          body.headHits.push({ box, overlapX });
        }
      }
    }
  }

  private land(body: Body, box: SolidBox | null): void {
    body.blocked.down = true;
    if (box) {
      body.standingOn = box.owner;
      body.standingOnBox = box;
    }
    if (body.bounceY > 0 && body.vy > 30) {
      body.vy = -body.vy * body.bounceY;
    } else {
      body.vy = 0;
    }
  }
}

/** AABB overlap between two bodies (both must be enabled). */
export function bodiesOverlap(a: Body, b: Body): boolean {
  return a.enable && b.enable && a.intersects(b);
}

/** AABB overlap between a body and a plain rect. */
export function bodyOverlapsRect(
  a: Body,
  r: { left: number; right: number; top: number; bottom: number }
): boolean {
  return a.enable && a.intersects(r);
}

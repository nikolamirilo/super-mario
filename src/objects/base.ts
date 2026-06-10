// Entity base + shared game context handed to every object.

import * as THREE from 'three';
import { Body, PhysicsWorld } from '../engine/physics';
import { Timeline } from '../engine/timers';
import { Effects } from '../gfx3d/particles';
import { placePx } from '../gfx3d/common';
import { TileLookup } from '../types';

type Handler = (...args: unknown[]) => void;

/** Minimal event emitter (player-died, boss-shoot, ...). */
export class EventBus {
  private map = new Map<string, Handler[]>();

  on(name: string, fn: Handler): void {
    const list = this.map.get(name) ?? [];
    list.push(fn);
    this.map.set(name, list);
  }

  emit(name: string, ...args: unknown[]): void {
    const list = this.map.get(name);
    if (list) for (const fn of [...list]) fn(...args);
  }

  clear(): void {
    this.map.clear();
  }
}

export interface GameCtx {
  physics: PhysicsWorld;
  timeline: Timeline;
  fx: Effects;
  /** Root group all entity models attach to. */
  root: THREE.Group;
  lookup: TileLookup;
  events: EventBus;
}

export abstract class Entity {
  body: Body;
  model: THREE.Group;
  active = true;
  /** Extra z offset for the model (depth placement). */
  protected zOffset = 0;

  constructor(protected ctx: GameCtx, w: number, h: number, model: THREE.Group) {
    this.body = new Body(w, h);
    this.model = model;
    ctx.root.add(model);
  }

  /** Gameplay position: x = feet center, y = feet bottom (px). */
  get x(): number {
    return this.body.centerX;
  }

  get y(): number {
    return this.body.bottom;
  }

  setPosition(cx: number, bottomY: number): void {
    this.body.setFeet(cx, bottomY);
  }

  /** Copy physics position into the 3D model. */
  syncModel(): void {
    placePx(this.model, this.body.centerX, this.body.bottom, this.zOffset);
  }

  destroy(): void {
    if (!this.active) return;
    this.active = false;
    this.ctx.root.remove(this.model);
  }
}

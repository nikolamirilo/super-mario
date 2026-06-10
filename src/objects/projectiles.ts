import Phaser from 'phaser';

/** Player fireball: bounces along the ground, kills most enemies. */
export class Fireball extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: Phaser.Scene, x: number, y: number, dir: number) {
    super(scene, x, y, 'fireball');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(9);
    this.body.setCircle(3, 1, 1);
    this.body.setVelocity(dir * 235, 60);
    this.body.setBounceY(0.55);
    scene.time.delayedCall(2600, () => {
      if (this.active) this.pop();
    });
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.rotation += delta * 0.02;
    // keep the bounce lively
    if (this.body.blocked.down && Math.abs(this.body.velocity.y) < 40) {
      this.body.setVelocityY(-170);
    }
    if (this.body.blocked.left || this.body.blocked.right) this.pop();
  }

  pop(): void {
    this.scene?.events.emit('fireball-pop', this.x, this.y);
    this.destroy();
  }
}

/** Boss projectile: a slow magic bolt lobbed at the player. */
export class BossBall extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: Phaser.Scene, x: number, y: number, dir: number) {
    super(scene, x, y, 'fireball');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setTint(0xb060ff);
    this.setScale(1.4);
    this.setDepth(9);
    this.body.setCircle(3, 1, 1);
    this.body.setAllowGravity(false);
    this.body.setVelocityX(dir * 110);
    scene.time.delayedCall(4000, () => {
      if (this.active) this.destroy();
    });
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.rotation -= delta * 0.015;
  }
}

/** Rotating chain of fire around an anchor block (castle hazard). */
export class Firebar {
  balls: Phaser.GameObjects.Image[] = [];
  private angle: number;

  constructor(
    scene: Phaser.Scene,
    public cx: number,
    public cy: number,
    count = 5,
    private speed = 0.0022
  ) {
    this.angle = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const ball = scene.add.image(cx, cy, 'fireball');
      ball.setDepth(7);
      this.balls.push(ball);
    }
  }

  update(_time: number, delta: number): void {
    this.angle += delta * this.speed;
    this.balls.forEach((b, i) => {
      const r = 10 + i * 11;
      b.setPosition(this.cx + Math.cos(this.angle) * r, this.cy + Math.sin(this.angle) * r);
    });
  }

  /** Circle collision against the player body. */
  hits(px: number, py: number, pw: number, ph: number): boolean {
    for (const b of this.balls) {
      const cx = Phaser.Math.Clamp(b.x, px, px + pw);
      const cy = Phaser.Math.Clamp(b.y, py, py + ph);
      const dx = b.x - cx;
      const dy = b.y - cy;
      if (dx * dx + dy * dy < 16) return true;
    }
    return false;
  }

  destroy(): void {
    this.balls.forEach((b) => b.destroy());
    this.balls = [];
  }
}

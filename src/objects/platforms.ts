import Phaser from 'phaser';

/**
 * Moving platform (horizontal or vertical). Driven by velocity so Arcade
 * collision separation works; riders are carried by GameScene using the
 * per-frame delta values.
 */
export class MovingPlatform extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  deltaX = 0;
  deltaY = 0;
  private prevX: number;
  private prevY: number;
  private min: number;
  private max: number;
  private axis: 'x' | 'y';
  private dir = 1;
  private speed = 38;

  constructor(scene: Phaser.Scene, x: number, y: number, axis: 'x' | 'y', range = 48) {
    super(scene, x, y, 'mover');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.axis = axis;
    this.min = (axis === 'x' ? x : y) - range;
    this.max = (axis === 'x' ? x : y) + range;
    this.prevX = x;
    this.prevY = y;
    this.setDepth(5);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    // only collide on top so the player can pass from below on vertical movers
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;
    if (axis === 'x') this.body.setVelocityX(this.speed);
    else this.body.setVelocityY(this.speed);
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    const pos = this.axis === 'x' ? this.x : this.y;
    if (pos >= this.max) this.dir = -1;
    else if (pos <= this.min) this.dir = 1;
    if (this.axis === 'x') this.body.setVelocityX(this.speed * this.dir);
    else this.body.setVelocityY(this.speed * this.dir);
    this.deltaX = this.x - this.prevX;
    this.deltaY = this.y - this.prevY;
    this.prevX = this.x;
    this.prevY = this.y;
  }
}

/** Platform that shakes and falls shortly after being stepped on. */
export class FallingPlatform extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  private homeX: number;
  private homeY: number;
  private phase: 'idle' | 'shaking' | 'falling' = 'idle';

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'faller');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.homeX = x;
    this.homeY = y;
    this.setDepth(5);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;
  }

  trigger(): void {
    if (this.phase !== 'idle') return;
    this.phase = 'shaking';
    this.scene.tweens.add({
      targets: this,
      x: this.homeX + 1.5,
      yoyo: true,
      repeat: 7,
      duration: 45,
      onComplete: () => {
        if (!this.active) return;
        this.phase = 'falling';
        this.body.setAllowGravity(true);
        this.scene.time.delayedCall(2600, () => this.reset());
      }
    });
  }

  private reset(): void {
    if (!this.active) return;
    this.phase = 'idle';
    this.body.setAllowGravity(false);
    this.body.setVelocity(0, 0);
    this.setPosition(this.homeX, this.homeY);
    this.body.reset(this.homeX, this.homeY);
    this.body.setImmovable(true);
    this.setAlpha(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 350 });
  }
}

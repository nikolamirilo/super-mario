import Phaser from 'phaser';

export type PowerItemKind = 'shroom' | 'flower' | 'star' | 'oneup';

const TEXTURES: Record<PowerItemKind, string> = {
  shroom: 'shroom',
  flower: 'flower',
  star: 'star',
  oneup: 'shroom-1up'
};

/** Power-ups that emerge from question blocks. */
export class PowerItem extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  kind: PowerItemKind;
  private live = false;
  private dir = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: PowerItemKind) {
    super(scene, x, y, TEXTURES[kind]);
    this.kind = kind;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setDepth(4); // emerges behind the block (blocks are depth 6)
    this.body.enable = false;
    // rise out of the block, then activate
    scene.tweens.add({
      targets: this,
      y: y - 16,
      duration: 650,
      ease: 'Linear',
      onComplete: () => this.activate()
    });
  }

  private activate(): void {
    this.live = true;
    this.setDepth(8);
    this.body.enable = true;
    this.body.setSize(12, 13);
    this.body.setOffset(2, 3);
    if (this.kind === 'flower') {
      this.body.setAllowGravity(false);
      this.body.setImmovable(true);
    } else if (this.kind === 'star') {
      this.body.setVelocityX(85 * this.dir);
      this.body.setBounceY(1);
    } else {
      this.body.setVelocityX(55 * this.dir);
    }
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.live) return;
    if (this.kind === 'shroom' || this.kind === 'oneup') {
      if (this.body.blocked.left) this.dir = 1;
      else if (this.body.blocked.right) this.dir = -1;
      this.body.setVelocityX(55 * this.dir);
    } else if (this.kind === 'star') {
      if (this.body.blocked.left) this.dir = 1;
      else if (this.body.blocked.right) this.dir = -1;
      this.body.setVelocityX(85 * this.dir);
      if (this.body.blocked.down) this.body.setVelocityY(-240);
      const hue = (time * 0.001) % 1;
      this.setTint(Phaser.Display.Color.HSLToColor(hue, 0.9, 0.75).color);
    }
  }
}

/** Bouncy spring. */
export class Spring extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'spring0');
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setOrigin(0.5, 1);
    this.setDepth(5);
    const body = this.body as unknown as Phaser.Physics.Arcade.StaticBody;
    body.setSize(14, 10);
    body.setOffset(1, 6);
  }

  compress(): void {
    this.setTexture('spring1');
    this.scene.time.delayedCall(140, () => {
      if (this.active) this.setTexture('spring0');
    });
  }
}

/** Mid-level checkpoint flag. */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  activated = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'checkpoint0');
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setOrigin(0.5, 1);
    this.setDepth(4);
  }

  activate(): void {
    if (this.activated) return;
    this.activated = true;
    this.setTexture('checkpoint1');
  }
}

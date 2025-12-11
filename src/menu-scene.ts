import 'phaser';

export function menu(): Phaser.Types.Scenes.SettingsConfig | Phaser.Types.Scenes.CreateSceneFromObjectConfig {
  const size = 24;
  const count = 100;
  const speed = 300;
  let sprites: Phaser.Physics.Arcade.Sprite[] = [];

  return {
    key: 'MenuScene',
    preload() {
        const graphics = this.make.graphics();
        graphics.fillStyle(0xff0000, 0.4);
        graphics.fillRect(0, 0, size, size);
        graphics.generateTexture('rect', size, size);
        graphics.destroy();
    },
    create() {
      sprites = [];
  
      for (let i = 0; i < count; i++) {
        const x = Phaser.Math.Between(size, 750 - size);
        const y = Phaser.Math.Between(size, 550 - size);
        const sprite = this.physics.add.sprite(x, y, 'rect');
        sprite.setBlendMode(Phaser.BlendModes.ADD);
        sprite.setVelocity(Phaser.Math.Between(-speed, speed), Phaser.Math.Between(-speed, speed));
        sprite.setCollideWorldBounds(true);
        sprite.setBounce(1);
        sprites.push(sprite);
      }

      this.physics.add.collider(sprites, sprites);
    },
  }
}

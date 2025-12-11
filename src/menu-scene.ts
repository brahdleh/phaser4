import 'phaser';

export function menu(): Phaser.Types.Scenes.SettingsConfig | Phaser.Types.Scenes.CreateSceneFromObjectConfig {
  const size = 24;
  const count = 100;
  const speed = 300;
  const maxSpeed = speed * 10; // Cap maximum velocity
  const checkInterval = 60; // Reset energy every ~1 second at 60fps
  let sprites: Phaser.Physics.Arcade.Sprite[] = [];
  let initialEnergy = 0;
  let frameCount = 0;
  let statsText: Phaser.GameObjects.Text;

  // Calculate total kinetic energy of the system
  function getTotalEnergy(): number {
    let energy = 0;
    for (const sprite of sprites) {
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (body) {
        const vx = body.velocity.x;
        const vy = body.velocity.y;
        energy += vx * vx + vy * vy; // mass = 1, so KE proportional to v²
      }
    }
    return energy;
  }

  // Scale all velocities by a factor
  function scaleVelocities(factor: number): void {
    for (const sprite of sprites) {
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (body) {
        body.velocity.x *= factor;
        body.velocity.y *= factor;
      }
    }
  }

  // Clamp velocities to maxSpeed
  function clampVelocities(): void {
    for (const sprite of sprites) {
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (body) {
        const speed = body.velocity.length();
        if (speed > maxSpeed) {
          body.velocity.normalize().scale(maxSpeed);
        }
      }
    }
  }

  // Calculate velocity statistics (mean speed and standard deviation)
  function getVelocityStats(): { avgSpeed: number; stdDev: number } {
    const speeds: number[] = [];
    for (const sprite of sprites) {
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (body) {
        speeds.push(body.velocity.length());
      }
    }
    
    const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
    const variance = speeds.reduce((sum, s) => sum + (s - avgSpeed) ** 2, 0) / speeds.length;
    const stdDev = Math.sqrt(variance);
    
    return { avgSpeed, stdDev };
  }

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
        sprite.setBounce(0.99); // Slightly inelastic to reduce energy accumulation
        sprite.setMaxVelocity(maxSpeed); // Built-in velocity cap
        sprites.push(sprite);
      }

      this.physics.add.collider(sprites, sprites);

      // Add stats text display at the bottom
      statsText = this.add.text(10, 560, '', {
        fontSize: '14px',
        fontFamily: 'monospace',
        color: '#ffffff',
      });

      // Store initial energy after first frame settles
      this.time.delayedCall(100, () => {
        initialEnergy = getTotalEnergy();
      });
    },
    update() {
      if (initialEnergy === 0) return; // Wait for initial energy to be set

      frameCount++;
      if (frameCount < checkInterval) return;
      frameCount = 0;

      // Always reset energy to initial value every interval
      const currentEnergy = getTotalEnergy();
      
      // Scale velocities to restore initial energy (regardless of whether it increased or decreased)
      if (currentEnergy > 0) {
        const scaleFactor = Math.sqrt(initialEnergy / currentEnergy);
        scaleVelocities(scaleFactor);
      }

      // Clamp any individual runaway velocities
      clampVelocities();

      // Update stats display
      const avgEnergy = currentEnergy / count;
      const initialAvgEnergy = initialEnergy / count;
      const { avgSpeed, stdDev } = getVelocityStats();
      const energyRatio = (currentEnergy / initialEnergy * 100).toFixed(1);
      
      statsText.setText(
        `Energy: ${avgEnergy.toFixed(0)} avg (initial: ${initialAvgEnergy.toFixed(0)}, ratio: ${energyRatio}%)  |  ` +
        `Speed: ${avgSpeed.toFixed(1)} avg ± ${stdDev.toFixed(1)} std`
      );
    },
  }
}

import 'phaser';
import { calculateEstimates, formatNumber, formatTime, type SimulationState } from './kinetic-theory.js';

export function menu(): Phaser.Types.Scenes.SettingsConfig | Phaser.Types.Scenes.CreateSceneFromObjectConfig {
  const size = 16;
  const count = 100;
  const speed = 300;
  const maxSpeed = speed * 8;
  
  // Evaporation boundary settings
  const boundaryY = 80; // Y position of the evaporation boundary
  const escapeVelocity = -300; // Minimum upward velocity to break through (negative = upward)
  
  // Energy/temperature settings
  const initialTemperature = speed * speed * 2; // Starting average kinetic energy per particle
  let targetTotalEnergy = initialTemperature * count; // Total system energy - decreases as particles escape
  
  let sprites: Phaser.Physics.Arcade.Sprite[] = [];
  let escapedCount = 0;
  let statsText: Phaser.GameObjects.Text;
  let boundaryLine: Phaser.GameObjects.Graphics;
  let boundaryGlow: Phaser.GameObjects.Graphics;
  
  // Kinetic theory estimation panel
  let estimationPanel: Phaser.GameObjects.Graphics;
  
  // Throttling
  const updateInterval = 60; // ~1 second at 60fps
  let frameCount = 0;

  // Calculate velocity statistics for remaining particles
  function getVelocityStats(): { avgSpeed: number; stdDev: number;} {
    if (sprites.length === 0) return { avgSpeed: 0, stdDev: 0 };
    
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

  // Calculate total system energy
  function getTotalEnergy(): number {
    let energy = 0;
    for (const sprite of sprites) {
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (body) {
        energy += body.velocity.x ** 2 + body.velocity.y ** 2;
      }
    }
    return energy;
  }

  // Calculate temperature (average kinetic energy per particle)
  function getTemperature(): number {
    if (sprites.length === 0) return 0;
    return getTotalEnergy() / sprites.length;
  }

  // Clamp velocities to maxSpeed and return excess energy
  function clampVelocitiesAndGetExcess(): number {
    let excessEnergy = 0;
    
    for (const sprite of sprites) {
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (!body) continue;
      
      const currentSpeed = body.velocity.length();
      if (currentSpeed > maxSpeed) {
        // Calculate excess energy before clamping
        const currentEnergy = currentSpeed * currentSpeed;
        const clampedEnergy = maxSpeed * maxSpeed;
        excessEnergy += currentEnergy - clampedEnergy;
        
        // Clamp the velocity
        body.velocity.normalize().scale(maxSpeed);
      }
    }
    
    return excessEnergy;
  }

  // Distribute energy evenly across all particles (only those below boundary)
  function distributeEnergy(energyToAdd: number): void {
    // Only distribute to particles still in the liquid phase
    const eligibleSprites = sprites.filter(s => s.getData('belowBoundary'));
    if (eligibleSprites.length === 0 || energyToAdd <= 0) return;
    
    const energyPerParticle = energyToAdd / eligibleSprites.length;
    
    for (const sprite of eligibleSprites) {
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (!body) continue;
      
      const currentEnergy = body.velocity.x ** 2 + body.velocity.y ** 2;
      const newEnergy = currentEnergy + energyPerParticle;
      
      if (currentEnergy > 0) {
        const scaleFactor = Math.sqrt(newEnergy / currentEnergy);
        body.velocity.x *= scaleFactor;
        body.velocity.y *= scaleFactor;
      } else {
        // If particle is stationary, give it random velocity
        const newSpeed = Math.sqrt(energyPerParticle);
        const angle = Math.random() * Math.PI * 2;
        body.velocity.x = Math.cos(angle) * newSpeed;
        body.velocity.y = Math.sin(angle) * newSpeed;
      }
    }
  }

  // Maintain system energy - add energy if below target total
  function maintainEnergy(): void {
    if (sprites.length === 0) return;
    
    const currentEnergy = getTotalEnergy();
    
    // Only add energy if below target (let 0.99 bounce handle excess)
    if (currentEnergy < targetTotalEnergy) {
      const energyDeficit = targetTotalEnergy - currentEnergy;
      distributeEnergy(energyDeficit);
    }
  }


  return {
    key: 'MenuScene',
    preload() {
      // Create particle texture with gradient
      const graphics = this.make.graphics();
      graphics.fillStyle(0x00aaff, 0.6);
      graphics.fillCircle(size / 2, size / 2, size / 2);
      graphics.fillStyle(0x88ddff, 0.4);
      graphics.fillCircle(size / 2 - 2, size / 2 - 2, size / 4);
      graphics.generateTexture('particle', size, size);
      graphics.destroy();
    },
    create() {
      sprites = [];
      escapedCount = 0;

      // Dark gradient background
      const bg = this.add.graphics();
      bg.fillGradientStyle(0x0a0a1a, 0x0a0a1a, 0x1a1a3a, 0x1a1a3a, 1);
      bg.fillRect(0, 0, 800, 600);

      // Create the boundary glow effect
      boundaryGlow = this.add.graphics();
      boundaryGlow.lineStyle(12, 0xff6600, 0.15);
      boundaryGlow.lineBetween(0, boundaryY, 800, boundaryY);
      boundaryGlow.lineStyle(6, 0xff8800, 0.25);
      boundaryGlow.lineBetween(0, boundaryY, 800, boundaryY);

      // Create the boundary line
      boundaryLine = this.add.graphics();
      boundaryLine.lineStyle(2, 0xff4400, 0.8);
      boundaryLine.lineBetween(0, boundaryY, 800, boundaryY);
      
      // Dashed pattern overlay
      boundaryLine.lineStyle(2, 0xffaa00, 0.6);
      for (let x = 0; x < 800; x += 20) {
        boundaryLine.lineBetween(x, boundaryY, x + 10, boundaryY);
      }

      // Boundary label
      this.add.text(10, boundaryY - 25, 'EVAPORATION BOUNDARY', {
        fontSize: '11px',
        fontFamily: 'monospace',
        color: '#ff8844',
      });

      // Escape velocity indicator
      this.add.text(10, boundaryY + 5, `escape velocity: ${Math.abs(escapeVelocity)}`, {
        fontSize: '10px',
        fontFamily: 'monospace',
        color: '#886644',
      });

      // Set world bounds - open at the top, closed at bottom (above estimation panel)
      this.physics.world.setBounds(0, -200, 800, 620, true, true, false, true);

      // Create particles in the lower region (liquid phase) - above the estimation panel
      for (let i = 0; i < count; i++) {
        const x = Phaser.Math.Between(size, 800 - size);
        const y = Phaser.Math.Between(boundaryY + size + 50, 390 - size); // Stay above estimation panel
        const sprite = this.physics.add.sprite(x, y, 'particle');
        sprite.setBlendMode(Phaser.BlendModes.ADD);
        
        // Use circular distribution (polar coords) to avoid diagonal bias
        const angle = Math.random() * Math.PI * 2;
        const magnitude = Math.sqrt(Math.random()) * speed; // sqrt for uniform disk distribution
        sprite.setVelocity(
          Math.cos(angle) * magnitude,
          Math.sin(angle) * magnitude
        );
        sprite.setBounce(0.99); // Slightly inelastic to prevent energy accumulation
        sprite.setCollideWorldBounds(true);
        
        // Store data for boundary logic
        sprite.setData('belowBoundary', true);
        
        sprites.push(sprite);
      }

      this.physics.add.collider(sprites, sprites);

      // Stats display (moved up to make room for estimation panel)
      statsText = this.add.text(10, 400, '', {
        fontSize: '13px',
        fontFamily: 'monospace',
        color: '#aaddff',
      });
      
      // === KINETIC THEORY ESTIMATION PANEL (STATIC - based on initial conditions) ===
      
      // Calculate predictions ONCE based on initial conditions
      const boxHeight = 600 - boundaryY - size;
      const initialState: SimulationState = {
        N: count,
        N0: count,
        totalEnergy: initialTemperature * count,
        escapeVelocity: Math.abs(escapeVelocity),
        boxHeight: boxHeight,
        elapsedTime: 0,
      };
      const est = calculateEstimates(initialState);
      
      // Panel background
      estimationPanel = this.add.graphics();
      estimationPanel.fillStyle(0x0a1520, 0.95);
      estimationPanel.fillRoundedRect(0, 420, 800, 180, 8);
      estimationPanel.lineStyle(2, 0x1a4a6a, 0.8);
      estimationPanel.strokeRoundedRect(0, 420, 800, 180, 8);
      
      // Decorative header line
      estimationPanel.lineStyle(1, 0x2a8aaa, 0.6);
      estimationPanel.lineBetween(10, 445, 790, 445);
      
      // Panel title
      this.add.text(10, 425, '⚛ KINETIC THEORY PREDICTIONS (from initial conditions)', {
        fontSize: '12px',
        fontFamily: 'JetBrains Mono, Fira Code, monospace',
        color: '#4af0ff',
        fontStyle: 'bold',
      });
      
      // Formula reference (small)
      this.add.text(790, 425, 'Maxwell-Boltzmann 2D', {
        fontSize: '9px',
        fontFamily: 'monospace',
        color: '#3a7a8a',
      }).setOrigin(1, 0);
      
      // Create estimation text labels (3 columns) - ALL STATIC VALUES
      const col1X = 15, col2X = 280, col3X = 545;
      const startY = 455;
      const lineHeight = 18;
      
      // Column 1: Temperature & Speed (STATIC)
      this.add.text(col1X, startY, '◆ THERMAL PROPERTIES', {
        fontSize: '10px', fontFamily: 'monospace', color: '#ff9944', fontStyle: 'bold'
      });
      this.add.text(col1X, startY + lineHeight, 
        `T₀ = ${formatNumber(est.temperature, 0)} (avg v²)`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col1X, startY + lineHeight * 2, 
        `v_th = √(2T) = ${formatNumber(est.thermalSpeed, 1)} px/frame`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col1X, startY + lineHeight * 3, 
        `x = v_esc/v_th = ${formatNumber(est.dimensionlessThreshold, 3)}`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col1X, startY + lineHeight * 4, 
        `v_p=${formatNumber(est.mostProbableSpeed, 0)}  <v>=${formatNumber(est.meanSpeed, 0)}  v_rms=${formatNumber(est.rmsSpeed, 0)}`, {
        fontSize: '10px', fontFamily: 'monospace', color: '#88aacc'
      });
      this.add.text(col1X, startY + lineHeight * 5, 
        `P(v > v_esc) = ${(est.escapeFraction * 100).toFixed(2)}%`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#ffaa66'
      });
      
      // Column 2: Escape Dynamics (STATIC)
      this.add.text(col2X, startY, '◆ PREDICTED ESCAPE DYNAMICS', {
        fontSize: '10px', fontFamily: 'monospace', color: '#ff9944', fontStyle: 'bold'
      });
      this.add.text(col2X, startY + lineHeight, 
        `dN/dt|₀ ≈ -${formatNumber(est.escapeRate, 3)} particles/s`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col2X, startY + lineHeight * 2, 
        `τ (decay const) = ${formatTime(est.decayTimeConstant)}`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col2X, startY + lineHeight * 3, 
        `t½ = τ·ln(2) = ${formatTime(est.halfLife)}`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col2X, startY + lineHeight * 4, 
        `N(t) = N₀·exp(-t/τ)`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#88ff88'
      });
      this.add.text(col2X, startY + lineHeight * 5, 
        `Exponential decay model`, {
        fontSize: '10px', fontFamily: 'monospace', color: '#88aacc'
      });
      
      // Column 3: Energy Transport (STATIC)
      this.add.text(col3X, startY, '◆ ENERGY TRANSPORT', {
        fontSize: '10px', fontFamily: 'monospace', color: '#ff9944', fontStyle: 'bold'
      });
      this.add.text(col3X, startY + lineHeight, 
        `<E>_esc = ${formatNumber(est.meanEscapeEnergy, 0)} (escaping particles)`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col3X, startY + lineHeight * 2, 
        `<E>_bulk = ${formatNumber(est.temperature, 0)} (bulk average)`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      const energyBiasRatio = est.temperature > 0 ? est.meanEscapeEnergy / est.temperature : 0;
      this.add.text(col3X, startY + lineHeight * 3, 
        `Energy bias: ${formatNumber(energyBiasRatio, 2)}× bulk avg`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col3X, startY + lineHeight * 4, 
        `dE/dt|₀ ≈ -${formatNumber(est.energyLossRate, 1)} energy/s`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#ff8888'
      });
      const coolingText = energyBiasRatio > 1.5 
        ? '↳ Hot particles preferentially escape → cooling'
        : '↳ Near-threshold regime';
      const coolingColor = energyBiasRatio > 1.5 ? '#66ccff' : '#88aacc';
      this.add.text(col3X, startY + lineHeight * 5, coolingText, {
        fontSize: '10px', fontFamily: 'monospace', color: coolingColor
      });
    },
    update() {
      // Process each particle for boundary logic
      for (let i = sprites.length - 1; i >= 0; i--) {
        const sprite = sprites[i];
        const body = sprite.body as Phaser.Physics.Arcade.Body;
        if (!body) continue;

        const isBelowBoundary = sprite.getData('belowBoundary');
        
        // Check if particle is trying to cross the boundary from below
        if (isBelowBoundary && sprite.y <= boundaryY + size / 2) {
          // Check if particle has enough upward velocity to escape
          if (body.velocity.y <= escapeVelocity) {
            // Particle has enough energy - allow it to pass through
            sprite.setData('belowBoundary', false);
            sprite.setCollideWorldBounds(false); // Now it can leave the world
            
            // Visual feedback - make it glow brighter as it escapes
            sprite.setTint(0xffff88);
            sprite.setAlpha(0.9);
          } else {
            // Particle doesn't have enough energy - bounce back
            body.velocity.y = Math.abs(body.velocity.y); // Reflect downward
            sprite.y = boundaryY + size / 2 + 1; // Push back below boundary
          }
        }

        // Check if escaped particle is out of sight - destroy it
        if (!isBelowBoundary && sprite.y < -50) {
          // Subtract this particle's energy from the target (system cools)
          const particleEnergy = body.velocity.x ** 2 + body.velocity.y ** 2;
          targetTotalEnergy -= particleEnergy;
          
          sprite.destroy();
          sprites.splice(i, 1);
          escapedCount++;
        }
      }

      // Update boundary glow based on activity near boundary
      const nearBoundary = sprites.filter(s => {
        const body = s.body as Phaser.Physics.Arcade.Body;
        return s.y < boundaryY + 100 && body && body.velocity.y < -200;
      }).length;
      
      boundaryGlow.clear();
      const glowIntensity = Math.min(0.5, 0.15 + nearBoundary * 0.05);
      boundaryGlow.lineStyle(12, 0xff6600, glowIntensity);
      boundaryGlow.lineBetween(0, boundaryY, 800, boundaryY);
      boundaryGlow.lineStyle(6, 0xff8800, glowIntensity + 0.1);
      boundaryGlow.lineBetween(0, boundaryY, 800, boundaryY);

      // Throttled operations - once per second
      frameCount++;
      if (frameCount >= updateInterval) {
        frameCount = 0;

        // Energy management: clamp velocities and redistribute excess energy
        const excessEnergy = clampVelocitiesAndGetExcess();
        if (excessEnergy > 0) {
          distributeEnergy(excessEnergy);
        }

        // Maintain energy - add energy if system has cooled below target
        maintainEnergy();

        // Update stats
        const remaining = sprites.length;
        const temperature = getTemperature();
        const { avgSpeed, stdDev } = getVelocityStats();
        const percentEvaporated = ((escapedCount / count) * 100).toFixed(1);
        
        statsText.setText(
          `Particles: ${remaining}/${count} (${percentEvaporated}% evaporated)  |  ` +
          `Temp: ${temperature.toFixed(0)} |  ` +
          `Speed: ${avgSpeed.toFixed(0)} ± ${stdDev.toFixed(0)}`
        );
        
        // Kinetic theory panel is STATIC - no updates here
      }
    },
  }
}

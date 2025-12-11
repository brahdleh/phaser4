import 'phaser';
import { PHYSICS, UNITS, ELEMENTS, PLANETS, type Element } from './physics-constants.js';

export function menu(): Phaser.Types.Scenes.SettingsConfig | Phaser.Types.Scenes.CreateSceneFromObjectConfig {
  // ═══════════════════════════════════════════════════════════════════════════════
  // SIMULATION CONFIGURATION
  // ═══════════════════════════════════════════════════════════════════════════════
  
  // Select planet (Earth-like for now)
  const planet = PLANETS.EARTH_LIKE;
  
  // Particle settings
  const particleSize = 12;
  const particleCount = 150; // Smaller number for atmospheric escape simulation
  
  // Visual planet settings
  const planetCenterY = 700; // Center below visible canvas
  const planetRadius = 800; // Large radius so we see a gentle curve
  const atmosphereHeight = 400; // Height of atmosphere layer
  const exosphereY = planetCenterY - planetRadius - atmosphereHeight; // Where particles can escape
  
  // State management
  let particles: Phaser.Physics.Arcade.Sprite[] = [];
  let escapedCount = 0;
  let elapsedTime = 0; // Simulation time in seconds
  
  // UI elements
  let statsText: Phaser.GameObjects.Text;
  let planetSurface: Phaser.GameObjects.Graphics;
  let atmosphereGradient: Phaser.GameObjects.Graphics;
  let estimationPanel: Phaser.GameObjects.Graphics;
  
  // Throttling for performance
  const updateInterval = 60; // ~1 second at 60fps
  let frameCount = 0;

  // ═══════════════════════════════════════════════════════════════════════════════
  // HELPER FUNCTIONS
  // ═══════════════════════════════════════════════════════════════════════════════
  
  /** Calculate escape velocity at exosphere (m/s) */
  function calculateEscapeVelocity(): number {
    return Math.sqrt(2 * PHYSICS.G * planet.mass / (planet.radius + atmosphereHeight));
  }
  
  /** Calculate scale height of atmosphere (m) */
  function calculateScaleHeight(): number {
    // H = k_B * T / (m * g)
    // Using average molecular mass from planet composition
    const avgMass = getAverageMolecularMass();
    const g = PHYSICS.G * planet.mass / (planet.radius ** 2);
    return (PHYSICS.k_B * planet.temperature) / (avgMass * g);
  }
  
  /** Get average molecular mass from planet composition (kg) */
  function getAverageMolecularMass(): number {
    let totalMass = 0;
    let totalFraction = 0;
    
    for (const [symbol, fraction] of Object.entries(planet.composition)) {
      const element = ELEMENTS[symbol];
      if (element) {
        totalMass += element.mass * PHYSICS.u * fraction;
        totalFraction += fraction;
      }
    }
    
    return totalFraction > 0 ? totalMass / totalFraction : 28 * PHYSICS.u; // Default to N2
  }
  
  /** Get velocity statistics for display */
  function getVelocityStats(): { avgSpeed: number; maxSpeed: number } {
    if (particles.length === 0) return { avgSpeed: 0, maxSpeed: 0 };
    
    let totalSpeed = 0;
    let maxSpeed = 0;
    
    for (const particle of particles) {
      const body = particle.body as Phaser.Physics.Arcade.Body;
      if (body) {
        const speed = body.velocity.length();
        totalSpeed += speed;
        maxSpeed = Math.max(maxSpeed, speed);
      }
    }
    
    return {
      avgSpeed: totalSpeed / particles.length,
      maxSpeed
    };
  }


  return {
    key: 'MenuScene',
    preload() {
      // Create particle textures for different elements
      for (const [symbol, element] of Object.entries(ELEMENTS)) {
        const graphics = this.make.graphics();
        graphics.fillStyle(element.color, 0.7);
        graphics.fillCircle(particleSize / 2, particleSize / 2, particleSize / 2);
        graphics.fillStyle(element.color, 0.4);
        graphics.fillCircle(particleSize / 2 - 2, particleSize / 2 - 2, particleSize / 4);
        graphics.generateTexture(`particle_${symbol}`, particleSize, particleSize);
        graphics.destroy();
      }
    },
    create() {
      particles = [];
      escapedCount = 0;
      elapsedTime = 0;

      // ═══════════════════════════════════════════════════════════════════════════
      // BACKGROUND - Deep space
      // ═══════════════════════════════════════════════════════════════════════════
      const bg = this.add.graphics();
      bg.fillGradientStyle(0x000010, 0x000010, 0x0a0a1a, 0x0a0a2a, 1);
      bg.fillRect(0, 0, 800, 600);
      
      // Add some stars
      for (let i = 0; i < 100; i++) {
        const x = Math.random() * 800;
        const y = Math.random() * 400;
        const brightness = 0.3 + Math.random() * 0.7;
        const star = this.add.circle(x, y, Math.random() * 1.5, 0xffffff, brightness);
      }

      // ═══════════════════════════════════════════════════════════════════════════
      // PLANET SURFACE - Earth-like with curved horizon
      // ═══════════════════════════════════════════════════════════════════════════
      planetSurface = this.add.graphics();
      
      // Draw planet surface (large circle, we only see the top curve)
      planetSurface.fillStyle(0x1a4a2a, 1); // Earth green
      planetSurface.fillCircle(400, planetCenterY, planetRadius);
      
      // Add surface detail - ocean blue patches
      planetSurface.fillStyle(0x0a3a5a, 0.7);
      planetSurface.fillCircle(200, planetCenterY - 50, planetRadius * 0.3);
      planetSurface.fillCircle(600, planetCenterY + 20, planetRadius * 0.4);
      
      // Add continents (lighter green)
      planetSurface.fillStyle(0x2a5a3a, 0.8);
      planetSurface.fillCircle(350, planetCenterY - 20, planetRadius * 0.25);
      planetSurface.fillCircle(500, planetCenterY - 80, planetRadius * 0.2);

      // ═══════════════════════════════════════════════════════════════════════════
      // ATMOSPHERE GRADIENT - Multiple layers
      // ═══════════════════════════════════════════════════════════════════════════
      atmosphereGradient = this.add.graphics();
      
      // Troposphere (lowest, thickest)
      atmosphereGradient.fillStyle(0x4488cc, 0.15);
      atmosphereGradient.fillCircle(400, planetCenterY, planetRadius + 50);
      
      // Stratosphere
      atmosphereGradient.fillStyle(0x6699dd, 0.10);
      atmosphereGradient.fillCircle(400, planetCenterY, planetRadius + 120);
      
      // Mesosphere
      atmosphereGradient.fillStyle(0x88aaee, 0.06);
      atmosphereGradient.fillCircle(400, planetCenterY, planetRadius + 200);
      
      // Thermosphere
      atmosphereGradient.fillStyle(0xaaccff, 0.03);
      atmosphereGradient.fillCircle(400, planetCenterY, planetRadius + 300);
      
      // Exosphere boundary (where particles can escape)
      const exosphereGraphics = this.add.graphics();
      exosphereGraphics.lineStyle(1, 0xff4444, 0.3);
      for (let angle = 0; angle < Math.PI; angle += 0.05) {
        const x1 = 400 + Math.cos(angle) * (planetRadius + atmosphereHeight);
        const y1 = planetCenterY + Math.sin(angle) * (planetRadius + atmosphereHeight);
        const x2 = 400 + Math.cos(angle + 0.05) * (planetRadius + atmosphereHeight);
        const y2 = planetCenterY + Math.sin(angle + 0.05) * (planetRadius + atmosphereHeight);
        if (y1 < 600 && y2 < 600) {
          exosphereGraphics.lineBetween(x1, y1, x2, y2);
        }
      }

      // ═══════════════════════════════════════════════════════════════════════════
      // PLANET INFO DISPLAY
      // ═══════════════════════════════════════════════════════════════════════════
      this.add.text(10, 10, `🌍 ${planet.name}`, {
        fontSize: '18px',
        fontFamily: 'monospace',
        color: '#4af0ff',
        fontStyle: 'bold',
      });
      
      const escVel = calculateEscapeVelocity();
      const scaleH = calculateScaleHeight();
      
      this.add.text(10, 35, 
        `Mass: ${(planet.mass / UNITS.EARTH_MASS).toFixed(2)} M⊕  |  ` +
        `Radius: ${(planet.radius / UNITS.EARTH_RADIUS).toFixed(2)} R⊕  |  ` +
        `Temp: ${planet.temperature} K`, {
        fontSize: '11px',
        fontFamily: 'monospace',
        color: '#88ccff',
      });
      
      this.add.text(10, 52,
        `Escape Velocity: ${(escVel / 1000).toFixed(2)} km/s  |  ` +
        `Scale Height: ${(scaleH / 1000).toFixed(1)} km`, {
        fontSize: '11px',
        fontFamily: 'monospace',
        color: '#88ccff',
      });

      // ═══════════════════════════════════════════════════════════════════════════
      // CREATE PARTICLES - Mixed composition from planet atmosphere
      // ═══════════════════════════════════════════════════════════════════════════
      
      // Set world bounds - particles can escape through the top
      this.physics.world.setBounds(0, -500, 800, 900, true, true, false, false);
      
      // Create particles based on planet composition
      const compositionEntries = Object.entries(planet.composition);
      
      for (let i = 0; i < particleCount; i++) {
        // Select element based on composition probabilities
        let random = Math.random();
        let selectedSymbol = compositionEntries[0][0];
        
        for (const [symbol, fraction] of compositionEntries) {
          random -= fraction;
          if (random <= 0) {
            selectedSymbol = symbol;
            break;
          }
        }
        
        const element = ELEMENTS[selectedSymbol];
        if (!element) continue;
        
        // Spawn particles in the atmosphere (not too close to surface or exosphere)
        const x = Phaser.Math.Between(particleSize * 2, 800 - particleSize * 2);
        const y = Phaser.Math.Between(250, 380); // Mid-atmosphere region
        
        const particle = this.physics.add.sprite(x, y, `particle_${selectedSymbol}`);
        particle.setBlendMode(Phaser.BlendModes.ADD);
        particle.setData('element', selectedSymbol);
        particle.setData('mass', element.mass);
        
        // Initial random velocity (thermal motion)
        const angle = Math.random() * Math.PI * 2;
        const speed = 50 + Math.random() * 150; // Placeholder speeds for now
        particle.setVelocity(
          Math.cos(angle) * speed,
          Math.sin(angle) * speed
        );
        
        particle.setBounce(0.95); // Some energy loss on collision
        particle.setCollideWorldBounds(true);
        
        particles.push(particle);
      }
      
      // Enable collisions between particles
      this.physics.add.collider(particles, particles);

      // ═══════════════════════════════════════════════════════════════════════════
      // STATS DISPLAY
      // ═══════════════════════════════════════════════════════════════════════════
      statsText = this.add.text(10, 380, '', {
        fontSize: '12px',
        fontFamily: 'monospace',
        color: '#aaddff',
      });

      // ═══════════════════════════════════════════════════════════════════════════
      // JEANS ESCAPE PHYSICS PANEL (bottom)
      // ═══════════════════════════════════════════════════════════════════════════
      
      // Panel background
      estimationPanel = this.add.graphics();
      estimationPanel.fillStyle(0x0a1520, 0.95);
      estimationPanel.fillRoundedRect(0, 420, 800, 180, 8);
      estimationPanel.lineStyle(2, 0x1a4a6a, 0.8);
      estimationPanel.strokeRoundedRect(0, 420, 800, 180, 8);
      
      // Decorative header line
      estimationPanel.lineStyle(1, 0x2a8aaa, 0.6);
      estimationPanel.lineBetween(10, 448, 790, 448);
      
      // Panel title
      this.add.text(10, 425, '⚛ JEANS ESCAPE PHYSICS', {
        fontSize: '13px',
        fontFamily: 'JetBrains Mono, Fira Code, monospace',
        color: '#4af0ff',
        fontStyle: 'bold',
      });
      
      // Formula reference
      this.add.text(790, 425, 'Maxwell-Boltzmann Distribution', {
        fontSize: '9px',
        fontFamily: 'monospace',
        color: '#3a7a8a',
      }).setOrigin(1, 0);
      
      // Placeholder content - will be filled with real physics later
      const col1X = 15, col2X = 280, col3X = 545;
      const startY = 458;
      const lineHeight = 18;
      
      // Column 1: Atmospheric parameters
      this.add.text(col1X, startY, '◆ ATMOSPHERE PROPERTIES', {
        fontSize: '10px', fontFamily: 'monospace', color: '#ff9944', fontStyle: 'bold'
      });
      this.add.text(col1X, startY + lineHeight, 
        `Temperature: ${planet.temperature} K`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col1X, startY + lineHeight * 2,
        `Escape Velocity: ${(escVel / 1000).toFixed(2)} km/s`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col1X, startY + lineHeight * 3,
        `Scale Height: ${(scaleH / 1000).toFixed(1)} km`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
      });
      this.add.text(col1X, startY + lineHeight * 4,
        `[Physics calculations pending]`, {
        fontSize: '10px', fontFamily: 'monospace', color: '#666666', fontStyle: 'italic'
      });
      
      // Column 2: Composition
      this.add.text(col2X, startY, '◆ ATMOSPHERIC COMPOSITION', {
        fontSize: '10px', fontFamily: 'monospace', color: '#ff9944', fontStyle: 'bold'
      });
      let row = 1;
      for (const [symbol, fraction] of Object.entries(planet.composition)) {
        const element = ELEMENTS[symbol];
        if (element) {
          this.add.text(col2X, startY + lineHeight * row,
            `${element.symbol}: ${(fraction * 100).toFixed(1)}% (${element.mass.toFixed(1)} u)`, {
            fontSize: '11px', fontFamily: 'monospace', color: '#aaddff'
          });
          row++;
        }
      }
      
      // Column 3: Escape dynamics (placeholder)
      this.add.text(col3X, startY, '◆ ESCAPE DYNAMICS', {
        fontSize: '10px', fontFamily: 'monospace', color: '#ff9944', fontStyle: 'bold'
      });
      this.add.text(col3X, startY + lineHeight,
        `[To be calculated]`, {
        fontSize: '11px', fontFamily: 'monospace', color: '#666666', fontStyle: 'italic'
      });
      this.add.text(col3X, startY + lineHeight * 2,
        `Jeans parameter λ = GMm/(kTr)`, {
        fontSize: '10px', fontFamily: 'monospace', color: '#88aacc'
      });
      this.add.text(col3X, startY + lineHeight * 3,
        `Escape flux φ ~ n·v·exp(-λ)`, {
        fontSize: '10px', fontFamily: 'monospace', color: '#88aacc'
      });
      this.add.text(col3X, startY + lineHeight * 4,
        `Lighter molecules escape faster`, {
        fontSize: '10px', fontFamily: 'monospace', color: '#88ff88'
      });
    },
    update(time: number, delta: number) {
      // Update elapsed time
      elapsedTime += delta / 1000; // Convert to seconds
      
      // ═══════════════════════════════════════════════════════════════════════════
      // CHECK FOR ESCAPED PARTICLES
      // ═══════════════════════════════════════════════════════════════════════════
      for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        const body = particle.body as Phaser.Physics.Arcade.Body;
        if (!body) continue;
        
        // If particle has escaped to space (above exosphere and still going up)
        if (particle.y < -100) {
          const element = particle.getData('element');
          console.log(`${element} molecule escaped!`);
          
          particle.destroy();
          particles.splice(i, 1);
          escapedCount++;
        }
      }
      
      // ═══════════════════════════════════════════════════════════════════════════
      // SIMPLE GRAVITY - Pull particles toward planet
      // ═══════════════════════════════════════════════════════════════════════════
      const gravityStrength = 50; // Pixels per second^2
      
      for (const particle of particles) {
        const body = particle.body as Phaser.Physics.Arcade.Body;
        if (!body) continue;
        
        // Apply downward gravity
        body.velocity.y += gravityStrength * (delta / 1000);
        
        // Prevent particles from going below visible atmosphere
        if (particle.y > 400) {
          particle.y = 400;
          body.velocity.y = -Math.abs(body.velocity.y) * 0.8; // Bounce back up
        }
      }
      
      // ═══════════════════════════════════════════════════════════════════════════
      // UPDATE STATS (throttled)
      // ═══════════════════════════════════════════════════════════════════════════
      frameCount++;
      if (frameCount >= updateInterval) {
        frameCount = 0;
        
        const remaining = particles.length;
        const { avgSpeed, maxSpeed } = getVelocityStats();
        const percentEscaped = ((escapedCount / particleCount) * 100).toFixed(1);
        
        // Count particles by element
        const elementCounts: Record<string, number> = {};
        for (const particle of particles) {
          const element = particle.getData('element');
          elementCounts[element] = (elementCounts[element] || 0) + 1;
        }
        
        const compositionStr = Object.entries(elementCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([sym, count]) => `${sym}:${count}`)
          .join(' ');
        
        statsText.setText(
          `Particles: ${remaining}/${particleCount} (${percentEscaped}% escaped)  |  ` +
          `Time: ${elapsedTime.toFixed(1)}s\n` +
          `Avg Speed: ${avgSpeed.toFixed(0)} px/s  |  Max: ${maxSpeed.toFixed(0)}  |  ${compositionStr}`
        );
      }
    },
  }
}

/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PHYSICAL CONSTANTS AND ELEMENT DATA FOR ATMOSPHERIC ESCAPE SIMULATION
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Real physics constants and atomic/molecular data for accurate Jeans escape
 * calculations in the exoplanet atmospheric harvesting game.
 * 
 * All SI units unless otherwise noted.
 */

// ─────────────────────────────────────────────────────────────────────────────
// UNIVERSAL CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

export const PHYSICS = {
  /** Gravitational constant (m³ kg⁻¹ s⁻²) */
  G: 6.67430e-11,
  
  /** Boltzmann constant (J K⁻¹) */
  k_B: 1.380649e-23,
  
  /** Avogadro's number (mol⁻¹) */
  N_A: 6.02214076e23,
  
  /** Universal gas constant R = k_B × N_A (J mol⁻¹ K⁻¹) */
  R: 8.314462618,
  
  /** Atomic mass unit (kg) */
  u: 1.66053906660e-27,
  
  /** Speed of light (m s⁻¹) */
  c: 299792458,
  
  /** Stefan-Boltzmann constant (W m⁻² K⁻⁴) */
  sigma: 5.670374419e-8,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// USEFUL UNIT CONVERSIONS
// ─────────────────────────────────────────────────────────────────────────────

export const UNITS = {
  /** Earth masses to kg */
  EARTH_MASS: 5.972e24,
  
  /** Earth radii to meters */
  EARTH_RADIUS: 6.371e6,
  
  /** Jupiter masses to kg */
  JUPITER_MASS: 1.898e27,
  
  /** Jupiter radii to meters */
  JUPITER_RADIUS: 6.9911e7,
  
  /** Solar masses to kg */
  SOLAR_MASS: 1.989e30,
  
  /** Astronomical unit to meters */
  AU: 1.496e11,
  
  /** Year to seconds */
  YEAR: 365.25 * 24 * 3600,
  
  /** Day to seconds */
  DAY: 24 * 3600,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// ATMOSPHERIC ELEMENTS AND MOLECULES
// ─────────────────────────────────────────────────────────────────────────────

export interface Element {
  symbol: string;
  name: string;
  mass: number;        // Atomic/molecular mass (u - atomic mass units)
  color: number;       // Hex color for rendering
  value: number;       // Base economic value in game
  rarity: number;      // 0-1, affects spawn probability
  description: string;
}

export const ELEMENTS: Record<string, Element> = {
  // ─── Light Elements (escape easily) ───
  H2: {
    symbol: 'H₂',
    name: 'Hydrogen',
    mass: 2.016,
    color: 0x88aaff,
    value: 1,
    rarity: 1.0,
    description: 'Most abundant, escapes rapidly'
  },
  
  He: {
    symbol: 'He',
    name: 'Helium',
    mass: 4.003,
    color: 0xffaa88,
    value: 5,
    rarity: 0.7,
    description: 'Noble gas, second lightest'
  },
  
  // ─── Medium Elements ───
  H2O: {
    symbol: 'H₂O',
    name: 'Water Vapor',
    mass: 18.015,
    color: 0x66ccff,
    value: 15,
    rarity: 0.5,
    description: 'Essential for life'
  },
  
  CH4: {
    symbol: 'CH₄',
    name: 'Methane',
    mass: 16.043,
    color: 0xaaff88,
    value: 12,
    rarity: 0.4,
    description: 'Organic compound, fuel source'
  },
  
  NH3: {
    symbol: 'NH₃',
    name: 'Ammonia',
    mass: 17.031,
    color: 0xffff88,
    value: 18,
    rarity: 0.3,
    description: 'Nitrogen compound, valuable'
  },
  
  N2: {
    symbol: 'N₂',
    name: 'Nitrogen',
    mass: 28.014,
    color: 0x88ddff,
    value: 20,
    rarity: 0.6,
    description: 'Earth atmosphere main component'
  },
  
  O2: {
    symbol: 'O₂',
    name: 'Oxygen',
    mass: 31.998,
    color: 0x88ff88,
    value: 25,
    rarity: 0.5,
    description: 'Essential for respiration'
  },
  
  // ─── Heavy Elements (harder to escape) ───
  Ar: {
    symbol: 'Ar',
    name: 'Argon',
    mass: 39.948,
    color: 0xaa88ff,
    value: 40,
    rarity: 0.3,
    description: 'Noble gas, common on Earth'
  },
  
  CO2: {
    symbol: 'CO₂',
    name: 'Carbon Dioxide',
    mass: 44.010,
    color: 0xff8888,
    value: 30,
    rarity: 0.4,
    description: 'Greenhouse gas'
  },
  
  Kr: {
    symbol: 'Kr',
    name: 'Krypton',
    mass: 83.798,
    color: 0xff88ff,
    value: 100,
    rarity: 0.1,
    description: 'Rare noble gas'
  },
  
  Xe: {
    symbol: 'Xe',
    name: 'Xenon',
    mass: 131.293,
    color: 0xff66ff,
    value: 200,
    rarity: 0.05,
    description: 'Very rare, extremely valuable'
  },
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// EXOPLANET TEMPLATES
// ─────────────────────────────────────────────────────────────────────────────

export interface PlanetTemplate {
  name: string;
  mass: number;           // kg
  radius: number;         // meters
  temperature: number;    // Kelvin (exosphere temperature)
  distanceFromStar: number; // AU
  description: string;
  unlockCost: number;     // Game currency to unlock
  composition: Record<string, number>; // Element symbol -> relative abundance
}

export const PLANETS: Record<string, PlanetTemplate> = {
  // ─── Tutorial Planet ───
  MARS_LIKE: {
    name: 'Kepler-62f',
    mass: 0.107 * UNITS.EARTH_MASS,
    radius: 0.532 * UNITS.EARTH_RADIUS,
    temperature: 210,
    distanceFromStar: 1.52,
    description: 'Small, cold Mars-like world. Easy escape, low gravity.',
    unlockCost: 0,
    composition: {
      H2: 0.6,
      He: 0.2,
      CO2: 0.15,
      N2: 0.05,
    }
  },
  
  // ─── Earth-like ───
  EARTH_LIKE: {
    name: 'Proxima b',
    mass: 1.27 * UNITS.EARTH_MASS,
    radius: 1.1 * UNITS.EARTH_RADIUS,
    temperature: 234,
    distanceFromStar: 0.05,
    description: 'Earth-twin in habitable zone. Balanced escape rates.',
    unlockCost: 1000,
    composition: {
      N2: 0.6,
      O2: 0.25,
      H2O: 0.1,
      Ar: 0.03,
      CO2: 0.02,
    }
  },
  
  // ─── Super-Earth ───
  SUPER_EARTH: {
    name: 'HD 85512 b',
    mass: 3.6 * UNITS.EARTH_MASS,
    radius: 1.6 * UNITS.EARTH_RADIUS,
    temperature: 298,
    distanceFromStar: 0.26,
    description: 'Massive super-Earth. High gravity retains heavy elements.',
    unlockCost: 5000,
    composition: {
      N2: 0.4,
      O2: 0.2,
      Ar: 0.15,
      CO2: 0.15,
      Kr: 0.05,
      Xe: 0.05,
    }
  },
  
  // ─── Hot Jupiter ───
  HOT_JUPITER: {
    name: 'HD 209458 b',
    mass: 0.69 * UNITS.JUPITER_MASS,
    radius: 1.38 * UNITS.JUPITER_RADIUS,
    temperature: 1130,
    distanceFromStar: 0.047,
    description: 'Scorching hot gas giant. Extreme escape rates!',
    unlockCost: 10000,
    composition: {
      H2: 0.7,
      He: 0.25,
      H2O: 0.03,
      CH4: 0.02,
    }
  },
  
  // ─── Mini-Neptune ───
  MINI_NEPTUNE: {
    name: 'GJ 1214 b',
    mass: 6.55 * UNITS.EARTH_MASS,
    radius: 2.678 * UNITS.EARTH_RADIUS,
    temperature: 555,
    distanceFromStar: 0.014,
    description: 'Thick H/He envelope. High-volume gas extraction.',
    unlockCost: 15000,
    composition: {
      H2: 0.5,
      He: 0.3,
      H2O: 0.1,
      CH4: 0.05,
      NH3: 0.05,
    }
  },
  
  // ─── Ice Giant ───
  ICE_GIANT: {
    name: 'Neptune Analog',
    mass: 17.15 * UNITS.EARTH_MASS,
    radius: 3.88 * UNITS.EARTH_RADIUS,
    temperature: 72,
    distanceFromStar: 30,
    description: 'Cold ice giant. Slow escape, rich in heavy volatiles.',
    unlockCost: 25000,
    composition: {
      H2: 0.3,
      He: 0.25,
      H2O: 0.2,
      CH4: 0.15,
      NH3: 0.05,
      Ar: 0.05,
    }
  },
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// GAME BALANCE CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

export const GAME = {
  /** Simulation speed multiplier (game seconds per real second) */
  TIME_SCALE: 1e6,
  
  /** Distance scale factor (pixels per meter) - for visual representation */
  DISTANCE_SCALE: 1e-5,
  
  /** Particle count for visualization */
  PARTICLE_COUNT: 200,
  
  /** Maximum particle speed (pixels/frame) for clamping */
  MAX_PARTICLE_SPEED: 1600,
  
  /** Canvas dimensions */
  CANVAS_WIDTH: 800,
  CANVAS_HEIGHT: 600,
  
  /** Escape boundary Y position */
  BOUNDARY_Y: 80,
  
  /** Starting credits */
  STARTING_CREDITS: 0,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// HELPER FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

/** Convert atomic mass units to kg */
export function massInKg(massInU: number): number {
  return massInU * PHYSICS.u;
}

/** Get element by symbol */
export function getElement(symbol: string): Element | undefined {
  return ELEMENTS[symbol];
}

/** Get all element symbols as array */
export function getAllElementSymbols(): string[] {
  return Object.keys(ELEMENTS);
}

/** Get planet template by key */
export function getPlanet(key: string): PlanetTemplate | undefined {
  return PLANETS[key];
}

/** Get all planet keys as array */
export function getAllPlanetKeys(): string[] {
  return Object.keys(PLANETS);
}


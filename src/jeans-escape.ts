/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * JEANS ESCAPE PHYSICS FOR ATMOSPHERIC LOSS
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Physically accurate Jeans escape calculations for exoplanet atmospheres.
 * 
 * JEANS ESCAPE THEORY:
 * ───────────────────────
 * Atmospheric particles in the high-velocity tail of the Maxwell-Boltzmann
 * distribution can exceed escape velocity and be lost to space. This is the
 * dominant atmospheric loss mechanism for many planets.
 * 
 * KEY FORMULA:
 *   Φ = n × (v_th / 2√π) × (1 + λ) × exp(-λ)
 * 
 * Where:
 *   λ = (m × v_esc²) / (2kT) = Jeans parameter (escape energy / thermal energy)
 *   v_th = √(2kT/m) = thermal velocity
 *   v_esc = √(2GM/r) = escape velocity
 *   n = number density at exobase
 * 
 * REGIME CLASSIFICATION:
 *   λ >> 1: Bound atmosphere (negligible escape)
 *   λ ~ 1:  Intermediate (significant escape)
 *   λ << 1: Hydrodynamic escape (blow-off)
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { PHYSICS, UNITS, massInKg, type Element, type PlanetTemplate } from './physics-constants.js';

// ─────────────────────────────────────────────────────────────────────────────
// CORE PHYSICS CALCULATIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculate escape velocity from a planet's surface
 * 
 * v_esc = √(2GM/r)
 * 
 * @param planetMass - Planet mass (kg)
 * @param planetRadius - Planet radius (m)
 * @returns Escape velocity (m/s)
 */
export function escapeVelocity(planetMass: number, planetRadius: number): number {
  return Math.sqrt(2 * PHYSICS.G * planetMass / planetRadius);
}

/**
 * Calculate thermal velocity for a given element at temperature T
 * 
 * v_th = √(2kT/m)
 * 
 * This is the RMS velocity in one dimension (vertical for escape).
 * 
 * @param temperature - Temperature (K)
 * @param elementMass - Atomic/molecular mass (u)
 * @returns Thermal velocity (m/s)
 */
export function thermalVelocity(temperature: number, elementMass: number): number {
  const mass = massInKg(elementMass);
  return Math.sqrt(2 * PHYSICS.k_B * temperature / mass);
}

/**
 * Calculate Jeans parameter λ
 * 
 * λ = (m × v_esc²) / (2kT) = escape energy / thermal energy
 * 
 * Physical interpretation:
 *   λ >> 15: Effectively no escape (bound)
 *   λ ~ 1-15: Jeans escape regime
 *   λ << 1: Hydrodynamic escape (blow-off)
 * 
 * Rule of thumb: λ > 15 needed to retain atmosphere over Gyr timescales
 * 
 * @param vEsc - Escape velocity (m/s)
 * @param vTh - Thermal velocity (m/s)
 * @returns Jeans parameter (dimensionless)
 */
export function jeansParameter(vEsc: number, vTh: number): number {
  return (vEsc * vEsc) / (2 * vTh * vTh);
}

/**
 * Alternative: Calculate Jeans parameter directly from planet/element parameters
 */
export function jeansParameterDirect(
  planetMass: number,
  planetRadius: number,
  temperature: number,
  elementMass: number
): number {
  const mass = massInKg(elementMass);
  return (PHYSICS.G * planetMass * mass) / (planetRadius * PHYSICS.k_B * temperature);
}

/**
 * Calculate Jeans escape flux
 * 
 * Φ = n × (v_th / 2√π) × (1 + λ) × exp(-λ)
 * 
 * This gives the number of particles crossing the exobase per unit area per unit time.
 * 
 * @param numberDensity - Number density at exobase (particles/m³)
 * @param vTh - Thermal velocity (m/s)
 * @param lambda - Jeans parameter
 * @returns Escape flux (particles m⁻² s⁻¹)
 */
export function jeansEscapeFlux(
  numberDensity: number,
  vTh: number,
  lambda: number
): number {
  const sqrtPi = Math.sqrt(Math.PI);
  return numberDensity * (vTh / (2 * sqrtPi)) * (1 + lambda) * Math.exp(-lambda);
}

/**
 * Calculate total escape rate from a planet
 * 
 * dN/dt = Φ × A
 * 
 * where A = 4πr² is the exobase surface area
 * 
 * @param flux - Escape flux (particles m⁻² s⁻¹)
 * @param planetRadius - Planet radius at exobase (m)
 * @returns Escape rate (particles/s)
 */
export function totalEscapeRate(flux: number, planetRadius: number): number {
  const surfaceArea = 4 * Math.PI * planetRadius * planetRadius;
  return flux * surfaceArea;
}

/**
 * Calculate atmospheric loss timescale
 * 
 * τ = N / (dN/dt)
 * 
 * Time for atmosphere to be completely lost at current rate.
 * 
 * @param totalParticles - Total number of particles in atmosphere
 * @param escapeRate - Escape rate (particles/s)
 * @returns Loss timescale (seconds)
 */
export function lossTimescale(totalParticles: number, escapeRate: number): number {
  return escapeRate > 0 ? totalParticles / escapeRate : Infinity;
}

// ─────────────────────────────────────────────────────────────────────────────
// HIGH-LEVEL SIMULATION INTERFACE
// ─────────────────────────────────────────────────────────────────────────────

export interface AtmosphericSpecies {
  element: Element;
  numberDensity: number;  // particles/m³ at exobase
  fraction: number;        // Mole fraction (0-1)
}

export interface JeansEscapeResult {
  element: Element;
  
  // Velocities
  escapeVelocity: number;       // m/s
  thermalVelocity: number;      // m/s
  
  // Jeans parameter
  lambda: number;               // dimensionless
  regime: 'bound' | 'jeans' | 'hydrodynamic';
  
  // Escape rates
  escapeFlux: number;           // particles m⁻² s⁻¹
  escapeRate: number;           // particles/s (total)
  massLossRate: number;         // kg/s
  
  // Timescales
  lossTimescale: number;        // seconds
  lossTimescaleYears: number;   // years
  
  // Game metrics
  particlesPerGameSecond: number; // For game mechanics
  creditsPerGameSecond: number;   // Economic value
}

/**
 * Calculate Jeans escape for a single atmospheric species
 */
export function calculateJeansEscape(
  planet: PlanetTemplate,
  species: AtmosphericSpecies,
  timeScale: number = 1e6  // Game time multiplier
): JeansEscapeResult {
  // Calculate velocities
  const vEsc = escapeVelocity(planet.mass, planet.radius);
  const vTh = thermalVelocity(planet.temperature, species.element.mass);
  
  // Calculate Jeans parameter
  const lambda = jeansParameter(vEsc, vTh);
  
  // Determine escape regime
  let regime: 'bound' | 'jeans' | 'hydrodynamic';
  if (lambda > 15) {
    regime = 'bound';
  } else if (lambda < 1.5) {
    regime = 'hydrodynamic';
  } else {
    regime = 'jeans';
  }
  
  // Calculate escape flux and rate
  const flux = jeansEscapeFlux(species.numberDensity, vTh, lambda);
  const rate = totalEscapeRate(flux, planet.radius);
  
  // Mass loss rate
  const particleMass = massInKg(species.element.mass);
  const massRate = rate * particleMass;
  
  // Calculate total particles in atmosphere (rough estimate)
  // Assume scale height H ~ kT/(mg) and atmosphere extends to ~5H
  const g = PHYSICS.G * planet.mass / (planet.radius * planet.radius);
  const scaleHeight = (PHYSICS.k_B * planet.temperature) / (particleMass * g);
  const atmosphereVolume = 4 * Math.PI * planet.radius * planet.radius * 5 * scaleHeight;
  const totalParticles = species.numberDensity * atmosphereVolume;
  
  // Loss timescale
  const tau = lossTimescale(totalParticles, rate);
  const tauYears = tau / UNITS.YEAR;
  
  // Game metrics (scaled by time multiplier)
  const particlesPerGameSec = rate * timeScale;
  const creditsPerGameSec = particlesPerGameSec * species.element.value;
  
  return {
    element: species.element,
    escapeVelocity: vEsc,
    thermalVelocity: vTh,
    lambda,
    regime,
    escapeFlux: flux,
    escapeRate: rate,
    massLossRate: massRate,
    lossTimescale: tau,
    lossTimescaleYears: tauYears,
    particlesPerGameSecond: particlesPerGameSec,
    creditsPerGameSecond: creditsPerGameSec,
  };
}

/**
 * Calculate Jeans escape for all species in an atmosphere
 */
export function calculateAtmosphericEscape(
  planet: PlanetTemplate,
  timeScale: number = 1e6
): JeansEscapeResult[] {
  // Estimate exobase number density (rough approximation)
  // At exobase, pressure is ~1 nPa, typical altitude ~500 km above surface
  const exobaseAltitude = 500e3; // meters
  const exobaseRadius = planet.radius + exobaseAltitude;
  const exobasePressure = 1e-9; // Pa (very rough estimate)
  
  // From ideal gas law: n = P / (kT)
  const totalDensity = exobasePressure / (PHYSICS.k_B * planet.temperature);
  
  // Create species array with densities from composition
  const speciesList: AtmosphericSpecies[] = [];
  
  for (const [symbol, fraction] of Object.entries(planet.composition)) {
    const element = ELEMENTS[symbol];
    if (!element) continue;
    
    // Account for rarity in actual density
    const effectiveFraction = fraction * element.rarity;
    const density = totalDensity * effectiveFraction;
    
    speciesList.push({
      element,
      numberDensity: density,
      fraction: effectiveFraction,
    });
  }
  
  // Calculate escape for each species
  return speciesList.map(species => 
    calculateJeansEscape(planet, species, timeScale)
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// GAME MECHANICS HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculate how heating affects escape rate
 * 
 * Since λ ∝ 1/T, and Φ ∝ √T × exp(-λ):
 * - Heating increases v_th (more energetic particles)
 * - Heating decreases λ (easier to escape)
 * - Net effect: escape rate increases dramatically with temperature
 * 
 * @param baseResult - Base escape calculation
 * @param temperatureMultiplier - Multiplier for temperature (>1 = hotter)
 * @returns New escape result with modified temperature
 */
export function applyHeating(
  baseResult: JeansEscapeResult,
  planet: PlanetTemplate,
  species: AtmosphericSpecies,
  temperatureMultiplier: number,
  timeScale: number = 1e6
): JeansEscapeResult {
  const heatedPlanet: PlanetTemplate = {
    ...planet,
    temperature: planet.temperature * temperatureMultiplier,
  };
  
  return calculateJeansEscape(heatedPlanet, species, timeScale);
}

/**
 * Calculate injection benefit
 * 
 * Injecting light gases (like H2) increases the number density, which
 * increases the collision rate and can help heavier molecules escape
 * through collisions. This is a simplified model.
 * 
 * @param baseRate - Base escape rate
 * @param injectionRate - Number of particles injected per second
 * @param collisionEfficiency - How efficiently injected particles help others escape (0-1)
 * @returns Enhanced escape rate
 */
export function calculateInjectionBoost(
  baseRate: number,
  injectionRate: number,
  collisionEfficiency: number = 0.1
): number {
  return baseRate + (injectionRate * collisionEfficiency);
}

// ─────────────────────────────────────────────────────────────────────────────
// FORMATTING UTILITIES
// ─────────────────────────────────────────────────────────────────────────────

/** Format velocity in km/s */
export function formatVelocity(v: number): string {
  return `${(v / 1000).toFixed(2)} km/s`;
}

/** Format timescale in human-readable units */
export function formatTimescale(seconds: number): string {
  if (seconds === Infinity) return '∞';
  
  if (seconds < 60) return `${seconds.toFixed(1)} s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} min`;
  if (seconds < UNITS.DAY) return `${(seconds / 3600).toFixed(1)} hr`;
  if (seconds < UNITS.YEAR) return `${(seconds / UNITS.DAY).toFixed(1)} days`;
  if (seconds < 1e6 * UNITS.YEAR) return `${(seconds / UNITS.YEAR).toFixed(1)} years`;
  
  const millions = seconds / (1e6 * UNITS.YEAR);
  if (millions < 1000) return `${millions.toFixed(1)} Myr`;
  
  const billions = seconds / (1e9 * UNITS.YEAR);
  return `${billions.toFixed(1)} Gyr`;
}

/** Format mass loss rate */
export function formatMassRate(kgPerSecond: number): string {
  if (kgPerSecond < 1e-3) return `${(kgPerSecond * 1e6).toFixed(2)} mg/s`;
  if (kgPerSecond < 1) return `${(kgPerSecond * 1e3).toFixed(2)} g/s`;
  if (kgPerSecond < 1e3) return `${kgPerSecond.toFixed(2)} kg/s`;
  if (kgPerSecond < 1e6) return `${(kgPerSecond / 1e3).toFixed(2)} t/s`;
  return `${(kgPerSecond / 1e6).toFixed(2)} kt/s`;
}

/** Format number with SI prefix */
export function formatNumber(n: number): string {
  if (n === 0) return '0';
  if (!isFinite(n)) return '∞';
  
  const abs = Math.abs(n);
  if (abs < 1e-9) return n.toExponential(2);
  if (abs < 1e-6) return `${(n * 1e9).toFixed(1)} n`;
  if (abs < 1e-3) return `${(n * 1e6).toFixed(1)} μ`;
  if (abs < 1) return `${(n * 1e3).toFixed(1)} m`;
  if (abs < 1e3) return n.toFixed(1);
  if (abs < 1e6) return `${(n / 1e3).toFixed(1)} k`;
  if (abs < 1e9) return `${(n / 1e6).toFixed(1)} M`;
  if (abs < 1e12) return `${(n / 1e9).toFixed(1)} G`;
  return n.toExponential(2);
}

// Re-export for convenience
import { ELEMENTS, PLANETS } from './physics-constants.js';
export { ELEMENTS, PLANETS };


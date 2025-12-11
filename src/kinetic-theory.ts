/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KINETIC THEORY CALCULATIONS FOR 2D EVAPORATIVE COOLING SIMULATION
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Based on Maxwell-Boltzmann distribution and kinetic gas theory.
 * Adapted for 2D (2 degrees of freedom instead of 3).
 * 
 * KEY RELATIONSHIPS:
 * ──────────────────
 * - For 2D ideal gas: E = N × k_B × T (vs 3/2 for 3D)
 * - Thermal speed: v_th = √(2 × k_B × T / m)
 * - In our units: m = 1, k_B × T = temperature / 2 (since T = avg v²)
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 */

// ─────────────────────────────────────────────────────────────────────────────
// INTERFACES
// ─────────────────────────────────────────────────────────────────────────────

export interface SimulationState {
  N: number;           // Current particle count
  N0: number;          // Initial particle count
  totalEnergy: number; // Current total kinetic energy (sum of v²)
  escapeVelocity: number; // Threshold velocity for escape (positive)
  boxHeight: number;   // Effective height of containment (L)
  elapsedTime: number; // Simulation time in seconds
}

export interface KineticEstimates {
  // Temperature and thermal properties
  temperature: number;        // T = E / N (avg KE per particle)
  thermalSpeed: number;       // v_th = √(2T)
  dimensionlessThreshold: number; // x_esc = v_esc / v_th
  
  // Escape rates
  escapeFlux: number;         // J_esc - particles per unit length per time
  escapeRate: number;         // dN/dt - particles per second
  decayTimeConstant: number;  // τ - characteristic time for exponential decay
  
  // Energy properties
  energyFlux: number;         // J_E - energy flux through boundary
  meanEscapeEnergy: number;   // <E>_esc - avg KE of escaping particles
  energyLossRate: number;     // dE/dt - energy loss rate
  
  // Predictions
  predictedN: number;         // N(t) from exponential decay
  predictedT: number;         // T(t) from coupled ODE solution
  halfLife: number;           // Time for N to halve
  
  // Distribution parameters
  mostProbableSpeed: number;  // Mode of Maxwell-Boltzmann (2D)
  meanSpeed: number;          // <v> average speed
  rmsSpeed: number;           // √(<v²>) root mean square
  speedVariance: number;      // Var(v)
  speedStdDev: number;        // σ_v
  
  // Escape probability
  escapeFraction: number;     // Fraction of particles above v_esc
}

// ─────────────────────────────────────────────────────────────────────────────
// VELOCITY DISTRIBUTION (2D Maxwell-Boltzmann / Rayleigh Distribution)
// ─────────────────────────────────────────────────────────────────────────────
/**
 * SPEED DISTRIBUTION:
 *   f(v) = (v/T) × exp(-v²/2T)
 *   
 * This is the Rayleigh distribution (2D analog of Maxwell speed distribution).
 * 
 * CHARACTERISTIC SPEEDS:
 *   Most probable speed:  v_p   = √T
 *   Mean speed:           <v>   = √(πT/2) ≈ 1.253 × √T
 *   RMS speed:            v_rms = √(2T)
 *   Thermal speed:        v_th  = √(2T) = v_rms
 * 
 * VARIANCE:
 *   Var(v) = <v²> - <v>² = 2T - πT/2 = T(2 - π/2) ≈ 0.429T
 *   σ_v = √Var(v) ≈ 0.655√T
 * 
 * ENERGY DISTRIBUTION:
 *   P(E) ∝ exp(-E/T)  for E = ½mv² (exponential distribution)
 *   <E> = T
 *   Var(E) = T²
 */

/** 2D Maxwell-Boltzmann (Rayleigh) speed PDF: f(v) = (v/T) × exp(-v²/2T) */
export function maxwellBoltzmann2D(v: number, T: number): number {
  if (T <= 0 || v < 0) return 0;
  return (v / T) * Math.exp(-v * v / (2 * T));
}

/** Most probable speed (mode): v_p = √T */
export function mostProbableSpeed(T: number): number {
  return Math.sqrt(Math.max(0, T));
}

/** Mean speed: <v> = √(πT/2) ≈ 1.253√T */
export function meanSpeed(T: number): number {
  return Math.sqrt(Math.PI * Math.max(0, T) / 2);
}

/** RMS speed: v_rms = √(2T) */
export function rmsSpeed(T: number): number {
  return Math.sqrt(2 * Math.max(0, T));
}

/** Thermal speed (same as RMS): v_th = √(2T) */
export function thermalSpeed(T: number): number {
  return rmsSpeed(T);
}

/** Speed variance: Var(v) = T(2 - π/2) ≈ 0.429T */
export function speedVariance(T: number): number {
  return Math.max(0, T) * (2 - Math.PI / 2);
}

/** Speed standard deviation: σ_v ≈ 0.655√T */
export function speedStdDev(T: number): number {
  return Math.sqrt(speedVariance(T));
}

// ─────────────────────────────────────────────────────────────────────────────
// ESCAPE PROBABILITY & FLUX
// ─────────────────────────────────────────────────────────────────────────────
/**
 * For escaping particles, the distribution is weighted by v:
 *   p_esc(v) ∝ v × f(v) = (v²/T) × exp(-v²/2T)  for v > v_esc
 * 
 * This gives higher mean energy than bulk gas.
 */

/** Cumulative probability P(speed > v_threshold) = exp(-v²/2T) */
export function escapeProbability(vEsc: number, T: number): number {
  if (T <= 0) return 0;
  return Math.exp(-vEsc * vEsc / (2 * T));
}

/** Alias for escapeProbability */
export function tailProbability(vThreshold: number, T: number): number {
  return escapeProbability(vThreshold, T);
}

/**
 * Mean energy of escaping particles:
 *   <E>_esc = T × (x⁴ + 2x² + 2) / (x² + 1)
 *   where x = v_esc / v_th
 * 
 * LIMITS:
 *   x → 0: <E>_esc = 2T  (effusing particles have 2T, bulk has T)
 *   x → ∞: <E>_esc ≈ x²T = ½mv_esc² (just above cutoff)
 */
export function meanEscapeEnergy(T: number, xEsc: number): number {
  const x2 = xEsc * xEsc;
  return T * (x2 * x2 + 2 * x2 + 2) / (x2 + 1);
}

// ─────────────────────────────────────────────────────────────────────────────
// DECAY RATE FORMULAS
// ─────────────────────────────────────────────────────────────────────────────
/**
 * DECAY RATE FORMULA (2D Maxwell-Boltzmann)
 * 
 * The escape rate of particles from an evaporating gas follows:
 * 
 *   dN/dt = -N/L × (v_th / 2√π) × (1 + x²) × exp(-x²)
 * 
 * Where:
 *   N     = number of particles
 *   L     = characteristic length (box height)
 *   v_th  = thermal speed = √(2T) where T = avg kinetic energy
 *   x     = v_esc / v_th (dimensionless escape threshold)
 * 
 * This gives exponential decay: N(t) = N₀ × exp(-t/τ)
 * 
 * With time constant:
 *   τ⁻¹ = (v_th / 2√π L) × (1 + x²) × exp(-x²)
 * 
 * LIMITS:
 *   x → 0: τ⁻¹ = v_th / (2√π L)  [pure effusion]
 *   x → ∞: τ⁻¹ → 0               [no escape]
 */

/** Calculate dN/dt escape rate */
export function calculateDecayRate(
  N: number,           // particle count
  vTh: number,         // thermal speed
  xEsc: number,        // dimensionless threshold  
  boxHeight: number,   // L
  boxWidth: number     // boundary width
): number {
  const sqrtPi = Math.sqrt(Math.PI);
  const xEsc2 = xEsc * xEsc;
  const expFactor = Math.exp(-xEsc2);
  
  // Escape rate coefficient
  const rateCoeff = (vTh / (2 * sqrtPi * boxHeight)) * (1 + xEsc2) * expFactor;
  
  // Total rate = -N × rateCoeff × boundaryWidth
  return -N * rateCoeff * boxWidth;
}

/** Calculate decay time constant τ */
export function calculateTimeConstant(
  vTh: number,
  xEsc: number,
  boxHeight: number
): number {
  const sqrtPi = Math.sqrt(Math.PI);
  const xEsc2 = xEsc * xEsc;
  const expFactor = Math.exp(-xEsc2);
  
  const tauInverse = (vTh / (2 * sqrtPi * boxHeight)) * (1 + xEsc2) * expFactor;
  return tauInverse > 0 ? 1 / tauInverse : Infinity;
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN ESTIMATION FUNCTION
// ─────────────────────────────────────────────────────────────────────────────

/** Calculate all kinetic theory estimates from current simulation state */
export function calculateEstimates(state: SimulationState): KineticEstimates {
  const { N, N0, totalEnergy, escapeVelocity, boxHeight, elapsedTime } = state;
  
  // Temperature: convert from simulation's <v²> to kinetic theory T where <v²> = 2T
  // Simulation reports totalEnergy = sum of v², so avg = <v²> = 2T
  const temperature = N > 0 ? totalEnergy / (2 * N) : 0;
  
  // Thermal speed: v_th = √(2T)
  const vTh = thermalSpeed(temperature);
  
  // Dimensionless escape threshold: x = v_esc / v_th
  const xEsc = vTh > 0 ? escapeVelocity / vTh : Infinity;
  const xEsc2 = xEsc * xEsc;
  
  // === ESCAPE FLUX (2D) ===
  const boxWidth = 800; // pixels
  const effectiveArea = boxWidth * boxHeight;
  const numberDensity = N / effectiveArea;
  
  const sqrtPi = Math.sqrt(Math.PI);
  const expFactor = Math.exp(-xEsc2);
  
  // J = n × v_th / (2√π) × (1 + x²) × exp(-x²)
  const escapeFlux = numberDensity * vTh / (2 * sqrtPi) * (1 + xEsc2) * expFactor;
  
  // Total escape rate (dN/dt)
  const escapeRate = escapeFlux * boxWidth;
  
  // Decay time constant: τ = N / |dN/dt|
  const decayTimeConstant = escapeRate > 0 ? N / escapeRate : Infinity;
  
  // === ENERGY TRANSPORT ===
  const escapeEnergy = meanEscapeEnergy(temperature, xEsc);
  const energyFlux = escapeFlux * escapeEnergy;
  const energyLossRate = energyFlux * boxWidth;
  
  // === PREDICTIONS ===
  const predictedN = N0 * Math.exp(-elapsedTime / decayTimeConstant);
  const halfLife = decayTimeConstant * Math.LN2;
  const predictedT = temperature; // Simplified; use solveCoupledODEs for accuracy
  
  // === DISTRIBUTION STATISTICS ===
  const vp = mostProbableSpeed(temperature);
  const vMean = meanSpeed(temperature);
  const vRms = rmsSpeed(temperature);
  const vVar = speedVariance(temperature);
  const vStd = speedStdDev(temperature);
  
  // Escape fraction
  const escapeFraction = escapeProbability(escapeVelocity, temperature);
  
  return {
    temperature,
    thermalSpeed: vTh,
    dimensionlessThreshold: xEsc,
    escapeFlux,
    escapeRate,
    decayTimeConstant,
    energyFlux,
    meanEscapeEnergy: escapeEnergy,
    energyLossRate,
    predictedN,
    predictedT,
    halfLife,
    mostProbableSpeed: vp,
    meanSpeed: vMean,
    rmsSpeed: vRms,
    speedVariance: vVar,
    speedStdDev: vStd,
    escapeFraction,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// COUPLED ODE SOLVER
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Solve the coupled ODEs for N(t) and T(t):
 * 
 *   dN/dt = -N × (v_th/2√πL) × (1 + x²) × exp(-x²)
 *   dE/dt = dN/dt × <E>_esc
 *   E = N × T  →  dT/dt = (dE/dt - T×dN/dt) / N
 * 
 * Uses simple Euler method for integration.
 */
export function solveCoupledODEs(
  N0: number,
  T0: number,
  vEsc: number,
  boxHeight: number,
  boxWidth: number,
  totalTime: number,
  dt: number = 0.1
): { time: number[]; N: number[]; T: number[] } {
  const time: number[] = [];
  const N: number[] = [];
  const T: number[] = [];
  
  let currentN = N0;
  let currentT = T0;
  
  for (let t = 0; t <= totalTime; t += dt) {
    time.push(t);
    N.push(currentN);
    T.push(currentT);
    
    if (currentN <= 1) break;
    
    // Current parameters
    const vTh = thermalSpeed(currentT);
    const xEsc = vTh > 0 ? vEsc / vTh : Infinity;
    const xEsc2 = xEsc * xEsc;
    const expFactor = Math.exp(-xEsc2);
    
    // Escape rate coefficient
    const sqrtPi = Math.sqrt(Math.PI);
    const escapeCoeff = vTh / (2 * sqrtPi * boxHeight) * (1 + xEsc2) * expFactor;
    
    // dN/dt
    const dNdt = -currentN * escapeCoeff * boxWidth;
    
    // Mean escape energy
    const meanEscE = meanEscapeEnergy(currentT, xEsc);
    
    // dE/dt = dN/dt × <E>_esc
    const dEdt = dNdt * meanEscE;
    
    // E = N × T → dT/dt = (dE/dt - T×dN/dt) / N
    const dTdt = currentN > 0 ? (dEdt - currentT * dNdt) / currentN : 0;
    
    // Euler step
    currentN = Math.max(0, currentN + dNdt * dt);
    currentT = Math.max(0, currentT + dTdt * dt);
  }
  
  return { time, N, T };
}

// ─────────────────────────────────────────────────────────────────────────────
// FORMATTING UTILITIES
// ─────────────────────────────────────────────────────────────────────────────

/** Format a number for display with appropriate precision */
export function formatNumber(n: number, decimals: number = 1): string {
  if (!isFinite(n)) return '∞';
  if (Math.abs(n) < 0.01 && n !== 0) return n.toExponential(1);
  if (Math.abs(n) >= 10000) return n.toExponential(1);
  return n.toFixed(decimals);
}

/** Format time in human-readable format */
export function formatTime(seconds: number): string {
  if (!isFinite(seconds)) return '∞';
  if (seconds < 1) return `${(seconds * 1000).toFixed(0)}ms`;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)}min`;
  return `${(seconds / 3600).toFixed(1)}hr`;
}

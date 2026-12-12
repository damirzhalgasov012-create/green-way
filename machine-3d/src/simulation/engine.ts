/**
 * Pure simulation logic — no React, no Three.js.
 * IMPORTANT: every value produced here is SIMULATED. There is no real AI model
 * and no real sensor behind these functions.
 */
import {
  CONFIDENCE_THRESHOLD,
  ECOPOINTS_PER_GRAM,
  type Category,
  type WasteDefinition,
} from '../config/waste';

export interface ClassificationResult {
  category: Category;
  /** Simulated confidence 0–1. */
  confidence: number;
  /** Category the (simulated) model "leaned towards" before the threshold check. */
  rawGuess: Category;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Simulated classifier. Returns the item's intended category with a random
 * confidence. Items below CONFIDENCE_THRESHOLD become "Unknown".
 * `failureChance` optionally injects random low-confidence results to demo
 * how the machine handles recognition failures.
 */
export function simulateClassification(def: WasteDefinition, failureChance = 0): ClassificationResult {
  let confidence = rand(def.confidenceRange[0], def.confidenceRange[1]);
  if (def.trueCategory !== 'Unknown' && Math.random() < failureChance) {
    confidence = rand(0.35, 0.65);
  }
  const rawGuess = def.trueCategory;
  const category: Category = confidence >= CONFIDENCE_THRESHOLD && rawGuess !== 'Unknown' ? rawGuess : 'Unknown';
  return { category, confidence: Math.round(confidence * 1000) / 1000, rawGuess };
}

/** Simulated load-cell reading in grams (one decimal, small noise). */
export function simulateWeight(def: WasteDefinition): number {
  const g = rand(def.weightRange[0], def.weightRange[1]);
  return Math.round(g * 10) / 10;
}

/** Project rule: 1 g = 100 EcoPoints. */
export function ecoPointsFor(grams: number): number {
  return Math.round(grams * ECOPOINTS_PER_GRAM);
}

/** Produces a jittery series of readings that settle on the final value (for the live scale readout). */
export function settlingReadings(finalG: number, steps = 14): number[] {
  const out: number[] = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const overshoot = Math.sin(t * Math.PI * 2.5) * (1 - t) * finalG * 0.18;
    out.push(Math.max(0, Math.round((finalG * Math.min(1, t * 1.6) + overshoot) * 10) / 10));
  }
  out[out.length - 1] = finalG;
  return out;
}

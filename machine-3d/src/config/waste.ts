import type { BinId } from './layout';

export type WasteKind =
  | 'plasticBottle'
  | 'plasticPackaging'
  | 'cardboardBox'
  | 'paperNotebook'
  | 'metalCan'
  | 'unknownItem';

export type Category = 'Plastic' | 'Paper' | 'Metal' | 'Unknown';

export interface WasteDefinition {
  kind: WasteKind;
  label: string;
  /** What the simulated classifier is meant to output for this item. */
  trueCategory: Category;
  /** Simulated weight range in grams (demonstration values, not measured). */
  weightRange: [number, number];
  /** Simulated confidence range (0–1). */
  confidenceRange: [number, number];
  description: string;
}

export const WASTE_ITEMS: WasteDefinition[] = [
  {
    kind: 'plasticBottle',
    label: 'Plastic Bottle',
    trueCategory: 'Plastic',
    weightRange: [18, 32],
    confidenceRange: [0.9, 0.99],
    description: '0.5 L PET drinking bottle with cap.',
  },
  {
    kind: 'plasticPackaging',
    label: 'Plastic Packaging',
    trueCategory: 'Plastic',
    weightRange: [6, 18],
    confidenceRange: [0.78, 0.94],
    description: 'Food tray / clamshell made of PP or PET.',
  },
  {
    kind: 'cardboardBox',
    label: 'Cardboard Box',
    trueCategory: 'Paper',
    weightRange: [55, 140],
    confidenceRange: [0.86, 0.97],
    description: 'Small folded corrugated cardboard box.',
  },
  {
    kind: 'paperNotebook',
    label: 'Paper Notebook',
    trueCategory: 'Paper',
    weightRange: [70, 180],
    confidenceRange: [0.84, 0.96],
    description: 'Used school notebook (spiral removed in real recycling).',
  },
  {
    kind: 'metalCan',
    label: 'Metal Can',
    trueCategory: 'Metal',
    weightRange: [12, 17],
    confidenceRange: [0.9, 0.99],
    description: '0.33 L aluminium beverage can.',
  },
  {
    kind: 'unknownItem',
    label: 'Unrecognised Item',
    trueCategory: 'Unknown',
    weightRange: [150, 320],
    confidenceRange: [0.22, 0.55],
    description: 'Glass jar — not an accepted category in phase 1. Used to demo the Unknown / reject path.',
  },
];

export const WASTE_BY_KIND: Record<WasteKind, WasteDefinition> = Object.fromEntries(
  WASTE_ITEMS.map((w) => [w.kind, w]),
) as Record<WasteKind, WasteDefinition>;

export const CATEGORY_TO_BIN: Record<Exclude<Category, 'Unknown'>, BinId> = {
  Plastic: 'plastic',
  Paper: 'paper',
  Metal: 'metal',
};

export const CATEGORY_COLOR: Record<Category, string> = {
  Plastic: '#38bdf8',
  Paper: '#f59e0b',
  Metal: '#a1a1aa',
  Unknown: '#ef4444',
};

/** Project rule: 1 gram = 100 EcoPoints (demonstration only). */
export const ECOPOINTS_PER_GRAM = 100;

/** Below this simulated confidence the item is treated as Unknown and rejected. */
export const CONFIDENCE_THRESHOLD = 0.7;

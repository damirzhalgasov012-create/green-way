/**
 * Machine geometry & key positions (scene units; 1 unit ≈ 0.5 m).
 * The machine front faces +Z, the floor is y = 0.
 * Every scene component and the animation sequence read positions from here,
 * so the mechanical layout lives in exactly one place.
 */
export const MACHINE = {
  width: 2.4,
  height: 3.6,
  depth: 1.6,
  wall: 0.04,
  plinth: 0.12,
} as const;

const halfD = MACHINE.depth / 2;

export const LAYOUT = {
  /** Upper/lower section split (shelf under the processing deck). */
  deckY: 1.95,

  intake: {
    center: [-0.75, 2.55, halfD] as [number, number, number],
    width: 0.52,
    height: 0.42,
  },

  chamber: {
    center: [-0.75, 2.55, 0.05] as [number, number, number],
    size: [0.62, 0.62, 0.86] as [number, number, number],
  },

  /** Weighing platform top surface (inside chamber). */
  platform: { center: [-0.75, 2.27, 0.05] as [number, number, number], size: [0.5, 0.04, 0.5] as [number, number, number] },

  /** Inspection camera on the chamber ceiling. */
  camera: [-0.75, 2.83, 0.18] as [number, number, number],

  conveyor: {
    startX: -0.42,
    endX: 0.06,
    y: 2.25, // belt top surface
    z: 0.05,
    width: 0.42,
  },

  /** Sorting gate pivot (servo-driven diverter flap). */
  gate: { pivot: [0.0, 1.9, 0.05] as [number, number, number], length: 0.62, angle: 0.9 },

  bins: {
    y: 0.12,
    height: 1.22,
    size: [0.64, 1.22, 0.9] as [number, number, number],
    xs: { plastic: -0.72, paper: 0, metal: 0.72 } as Record<'plastic' | 'paper' | 'metal', number>,
    z: 0.0,
  },

  /** Separated technical compartment (upper right). */
  electronics: {
    center: [0.78, 2.65, -0.05] as [number, number, number],
    size: [0.72, 1.18, 1.3] as [number, number, number],
  },

  display: { center: [0.78, 2.72, halfD + 0.012] as [number, number, number], size: [0.62, 0.44] as [number, number] },
} as const;

export type BinId = keyof typeof LAYOUT.bins.xs;

import type { Group, Mesh, Object3D } from 'three';

/**
 * Registry of animatable scene parts. Scene components register their refs
 * here; the sequence controller animates them with GSAP. This keeps the
 * animation timeline independent from how each part is modelled.
 */
export interface MachineRig {
  waste: Group | null;
  gate: Group | null;
  platform: Group | null;
  pusher: Mesh | null;
  intakeFlap: Group | null;
  scanBeam: Mesh | null;
  /** Paper talon coming out of the printer slot (scale.y 0 → 1). */
  ticket: Group | null;
  binFill: Partial<Record<'plastic' | 'paper' | 'metal', Object3D>>;
}

export const rig: MachineRig = {
  waste: null,
  gate: null,
  platform: null,
  pusher: null,
  intakeFlap: null,
  scanBeam: null,
  ticket: null,
  binFill: {},
};

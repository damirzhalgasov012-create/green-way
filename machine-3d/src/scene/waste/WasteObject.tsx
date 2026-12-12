import { useSim } from '../../simulation/store';
import { rig } from '../../simulation/rig';
import { WasteModel } from './WasteModels';

/**
 * The single item currently travelling through the machine.
 * Its transform is driven entirely by the GSAP sequence (simulation/sequence.ts).
 */
export function WasteObject() {
  const kind = useSim((s) => s.current?.kind ?? null);
  return (
    <group
      ref={(g) => {
        rig.waste = g;
      }}
      scale={0}
      position={[-0.75, 2.36, 1.3]}
    >
      {kind && <WasteModel kind={kind} />}
    </group>
  );
}

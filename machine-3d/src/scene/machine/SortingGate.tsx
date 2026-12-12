import { useMemo } from 'react';
import * as THREE from 'three';
import { LAYOUT } from '../../config/layout';
import { rig } from '../../simulation/rig';
import { BRAND, mat } from '../materials';
import { Inspectable } from '../Inspectable';

const [px, py, pz] = LAYOUT.gate.pivot;
const L = LAYOUT.gate.length;
const CHUTE_W = 0.26;

/** U-shaped chute cross-section extruded along its length. */
function useChuteGeometry() {
  return useMemo(() => {
    // U-profile open towards the front (+Z) so the item is visible inside
    const s = new THREE.Shape();
    const w = CHUTE_W / 2;
    const t = 0.01;
    s.moveTo(-w, w);
    s.lineTo(-w, -w);
    s.lineTo(w, -w);
    s.lineTo(w, w);
    s.lineTo(w - t, w);
    s.lineTo(w - t, -w + t);
    s.lineTo(-w + t, -w + t);
    s.lineTo(-w + t, w);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false });
    // profile ends up in the XZ plane, length pointing down -Y from the pivot
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
}

export function SortingGate() {
  const chuteGeo = useChuteGeometry();
  return (
    <group>
      {/* static funnel under the deck opening */}
      <mesh position={[px, py + 0.11, pz]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.13, 0.18, 4, 1, true]} />
        <meshPhysicalMaterial color="#9aa4a9" metalness={0.85} roughness={0.32} side={THREE.DoubleSide} />
      </mesh>

      {/* rotating chute (driven by the servo) */}
      <Inspectable id="gate">
        <group
          ref={(g) => {
            rig.gate = g;
          }}
          position={[px, py, pz]}
        >
          <group position={[0, 0, 0]}>
            <mesh geometry={chuteGeo} castShadow receiveShadow>
              <meshPhysicalMaterial color="#9aa4a9" metalness={0.9} roughness={0.3} side={THREE.DoubleSide} />
            </mesh>
          </group>
          {/* pivot hub */}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.05]} material={mat.darkSteel}>
            <cylinderGeometry args={[0.03, 0.03, 0.3, 20]} />
          </mesh>
          {/* green outlet lip */}
          <mesh position={[0, -L + 0.01, 0]}>
            <boxGeometry args={[0.02, 0.02, CHUTE_W + 0.02]} />
            <meshStandardMaterial color={BRAND.green} emissive={BRAND.greenDark} emissiveIntensity={0.6} />
          </mesh>
          {/* servo horn (rotates with gate) */}
          <mesh position={[0, 0, -0.205]} material={mat.whitePlastic}>
            <boxGeometry args={[0.12, 0.022, 0.008]} />
          </mesh>
        </group>
      </Inspectable>

      {/* servo motor (static body) */}
      <Inspectable id="servo">
        <group position={[px, py, pz - 0.26]}>
          <mesh material={mat.blackPlastic} castShadow>
            <boxGeometry args={[0.16, 0.08, 0.08]} />
          </mesh>
          <mesh position={[0, 0, 0]} material={mat.blackPlastic}>
            <boxGeometry args={[0.22, 0.012, 0.08]} />
          </mesh>
          <mesh position={[0, 0, 0.045]} rotation={[Math.PI / 2, 0, 0]} material={mat.gold}>
            <cylinderGeometry args={[0.014, 0.014, 0.012, 16]} />
          </mesh>
          {/* bracket to the frame */}
          <mesh position={[0, -0.07, -0.03]} material={mat.aluminium}>
            <boxGeometry args={[0.24, 0.012, 0.14]} />
          </mesh>
        </group>
      </Inspectable>
    </group>
  );
}

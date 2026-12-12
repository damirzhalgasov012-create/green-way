import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYOUT, MACHINE } from '../../config/layout';
import { rig } from '../../simulation/rig';
import { useSim } from '../../simulation/store';
import { BRAND, mat } from '../materials';
import { Inspectable } from '../Inspectable';

export const CHAMBER_FLOOR_Y = 2.08;
export const CHAMBER_CEIL_Y = 2.9;

const cx = LAYOUT.chamber.center[0];
const cz = LAYOUT.chamber.center[2];
const [sw, , sd] = LAYOUT.chamber.size;
const chH = CHAMBER_CEIL_Y - CHAMBER_FLOOR_Y;
const chY = (CHAMBER_CEIL_Y + CHAMBER_FLOOR_Y) / 2;
const xL = cx - sw / 2;
const xR = cx + sw / 2;
const zB = cz - sd / 2;
const zF = cz + sd / 2;

/** Intake tunnel from the front opening into the chamber, with a hinged flap. */
function IntakeTunnel() {
  const { center, width, height } = LAYOUT.intake;
  const len = MACHINE.depth / 2 - zF;
  const zc = zF + len / 2;
  const t = 0.012;
  return (
    <group>
      <mesh position={[center[0], center[1] - height / 2 - t / 2, zc]} material={mat.brushedSteel} receiveShadow>
        <boxGeometry args={[width, t, len]} />
      </mesh>
      <mesh position={[center[0], center[1] + height / 2 + t / 2, zc]} material={mat.chamberGlass}>
        <boxGeometry args={[width, t, len]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[center[0] + (s * (width + t)) / 2, center[1], zc]} material={mat.chamberGlass}>
          <boxGeometry args={[t, height + t * 2, len]} />
        </mesh>
      ))}
      {/* hinged flap (opens inward) */}
      <group
        ref={(g) => {
          rig.intakeFlap = g;
        }}
        position={[center[0], center[1] + height / 2 - 0.005, zF + 0.02]}
      >
        <mesh position={[0, -height / 2 + 0.01, 0]} castShadow>
          <boxGeometry args={[width - 0.02, height - 0.02, 0.012]} />
          <meshPhysicalMaterial color="#1c2a24" transparent opacity={0.55} roughness={0.15} clearcoat={1} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} material={mat.aluminium}>
          <cylinderGeometry args={[0.012, 0.012, width, 12]} />
        </mesh>
      </group>
    </group>
  );
}

/** Ceiling-mounted inspection camera with LED ring. */
function InspectionCamera() {
  const [x, y, z] = LAYOUT.camera;
  return (
    <Inspectable id="camera">
      <group position={[x, y, z]}>
        <mesh material={mat.blackPlastic} castShadow>
          <boxGeometry args={[0.13, 0.05, 0.1]} />
        </mesh>
        <mesh position={[0, -0.035, 0]} material={mat.darkSteel}>
          <cylinderGeometry args={[0.03, 0.034, 0.03, 32]} />
        </mesh>
        <mesh position={[0, -0.051, 0]} material={mat.lens}>
          <cylinderGeometry args={[0.022, 0.022, 0.004, 32]} />
        </mesh>
        <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat.ledWhite}>
          <torusGeometry args={[0.052, 0.006, 8, 40]} />
        </mesh>
        <mesh position={[0.05, -0.026, 0.035]} material={mat.ledRed}>
          <sphereGeometry args={[0.005, 8, 8]} />
        </mesh>
        {/* mounting bracket */}
        <mesh position={[0, 0.04, 0]} material={mat.aluminium}>
          <boxGeometry args={[0.04, 0.04, 0.04]} />
        </mesh>
      </group>
    </Inspectable>
  );
}

/** Scan cone + sweeping laser line, visible while the camera scans. */
function ScanEffect() {
  const cone = useRef<THREE.Mesh>(null!);
  const line = useRef<THREE.Mesh>(null!);
  const [x, y, z] = LAYOUT.camera;
  const platformTop = LAYOUT.platform.center[1] + LAYOUT.platform.size[1] / 2;
  const h = y - 0.05 - platformTop;
  const coneMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: BRAND.greenGlow,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const lineMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#a7f3d0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    [],
  );
  useFrame(({ clock }, dt) => {
    const on = useSim.getState().scanning;
    coneMat.opacity = THREE.MathUtils.damp(coneMat.opacity, on ? 0.16 : 0, 8, dt);
    lineMat.opacity = THREE.MathUtils.damp(lineMat.opacity, on ? 0.9 : 0, 8, dt);
    if (line.current) line.current.position.z = cz + Math.sin(clock.elapsedTime * 5) * 0.22;
    cone.current.visible = coneMat.opacity > 0.005;
    line.current.visible = lineMat.opacity > 0.005;
  });
  return (
    <group>
      <mesh
        ref={(m) => {
          cone.current = m!;
          rig.scanBeam = m;
        }}
        position={[x, y - 0.05 - h / 2, (z + cz) / 2]}
        rotation={[0, Math.PI / 4, 0]}
        material={coneMat}
        raycast={() => null}
      >
        <coneGeometry args={[0.34, h, 4, 1, true]} />
      </mesh>
      <mesh ref={line} position={[x, platformTop + 0.12, cz]} rotation={[Math.PI / 2, 0, 0]} material={lineMat} raycast={() => null}>
        <planeGeometry args={[0.48, 0.008]} />
      </mesh>
    </group>
  );
}

/** Weighing platform resting on the load cell. */
function WeighingPlatform() {
  const [px, py, pz] = LAYOUT.platform.center;
  const [pw, ph, pd] = LAYOUT.platform.size;
  return (
    <group>
      <group
        ref={(g) => {
          rig.platform = g;
        }}
        position={[px, py, pz]}
      >
        <mesh material={mat.brushedSteel} castShadow receiveShadow>
          <boxGeometry args={[pw, ph, pd]} />
        </mesh>
        {/* anti-slip ribs */}
        {Array.from({ length: 7 }).map((_, i) => (
          <mesh key={i} position={[-pw / 2 + 0.05 + i * 0.066, ph / 2 + 0.003, 0]} material={mat.rubber}>
            <boxGeometry args={[0.018, 0.006, pd - 0.06]} />
          </mesh>
        ))}
        {/* green status edge */}
        <mesh position={[0, ph / 2 - 0.004, pd / 2 + 0.002]}>
          <boxGeometry args={[pw, 0.008, 0.004]} />
          <meshStandardMaterial color={BRAND.greenGlow} emissive={BRAND.greenGlow} emissiveIntensity={1.5} toneMapped={false} />
        </mesh>
      </group>

      <Inspectable id="loadCell">
        <group position={[px, CHAMBER_FLOOR_Y + 0.07, pz]}>
          {/* bar-type load cell */}
          <mesh material={mat.aluminium} castShadow>
            <boxGeometry args={[0.34, 0.05, 0.06]} />
          </mesh>
          {/* through-holes (visual) */}
          {[-0.04, 0.04].map((dx) => (
            <mesh key={dx} position={[dx, 0, 0.0305]} rotation={[Math.PI / 2, 0, 0]} material={mat.darkSteel}>
              <cylinderGeometry args={[0.016, 0.016, 0.002, 24]} />
            </mesh>
          ))}
          {/* strain-gauge label */}
          <mesh position={[0, 0.0255, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat.whitePlastic}>
            <planeGeometry args={[0.12, 0.04]} />
          </mesh>
          {/* mounting blocks */}
          <mesh position={[-0.15, -0.045, 0]} material={mat.darkSteel}>
            <boxGeometry args={[0.06, 0.04, 0.08]} />
          </mesh>
          <mesh position={[0.15, 0.04, 0]} material={mat.darkSteel}>
            <boxGeometry args={[0.06, 0.03, 0.08]} />
          </mesh>
        </group>
      </Inspectable>
    </group>
  );
}

/** Linear pusher that moves items from the platform to the conveyor. */
function Pusher() {
  return (
    <group>
      <mesh
        ref={(m) => {
          rig.pusher = m;
        }}
        position={[xL + 0.04, 2.39, cz]}
        material={mat.darkSteel}
        castShadow
      >
        <boxGeometry args={[0.025, 0.16, 0.42]} />
      </mesh>
      {/* actuator body outside chamber wall */}
      <mesh position={[xL - 0.1, 2.39, cz]} rotation={[0, 0, Math.PI / 2]} material={mat.brushedSteel} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.18, 20]} />
      </mesh>
    </group>
  );
}

export function Chamber() {
  const edge = 0.018;
  // frame edges of the inspection chamber
  const edges: { p: [number, number, number]; s: [number, number, number] }[] = [];
  for (const x of [xL, xR]) for (const z of [zB, zF]) edges.push({ p: [x, chY, z], s: [edge, chH, edge] });
  for (const y of [CHAMBER_FLOOR_Y, CHAMBER_CEIL_Y]) {
    for (const z of [zB, zF]) edges.push({ p: [cx, y, z], s: [sw, edge, edge] });
    for (const x of [xL, xR]) edges.push({ p: [x, y, cz], s: [edge, edge, sd] });
  }
  const exitTop = 2.5;
  return (
    <group>
      <IntakeTunnel />
      {edges.map((e, i) => (
        <mesh key={i} position={e.p} material={mat.aluminium}>
          <boxGeometry args={e.s} />
        </mesh>
      ))}
      {/* floor & ceiling plates */}
      <mesh position={[cx, CHAMBER_FLOOR_Y, cz]} material={mat.darkSteel} receiveShadow>
        <boxGeometry args={[sw, 0.012, sd]} />
      </mesh>
      <mesh position={[cx, CHAMBER_CEIL_Y, cz]} material={mat.darkSteel} castShadow>
        <boxGeometry args={[sw, 0.012, sd]} />
      </mesh>
      {/* glass walls: left, back, right (right wall leaves an exit slot to the conveyor) */}
      <mesh position={[xL, chY, cz]} material={mat.chamberGlass} renderOrder={1}>
        <boxGeometry args={[0.006, chH, sd]} />
      </mesh>
      <mesh position={[cx, chY, zB]} material={mat.chamberGlass} renderOrder={1}>
        <boxGeometry args={[sw, chH, 0.006]} />
      </mesh>
      <mesh position={[xR, (exitTop + CHAMBER_CEIL_Y) / 2, cz]} material={mat.chamberGlass} renderOrder={1}>
        <boxGeometry args={[0.006, CHAMBER_CEIL_Y - exitTop, sd]} />
      </mesh>
      {/* chamber support legs down to the deck */}
      {[
        [xL + 0.03, zB + 0.03],
        [xR - 0.03, zB + 0.03],
        [xL + 0.03, zF - 0.03],
        [xR - 0.03, zF - 0.03],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, (LAYOUT.deckY + CHAMBER_FLOOR_Y) / 2 - 0.02, z]} material={mat.aluminium}>
          <boxGeometry args={[0.03, CHAMBER_FLOOR_Y - LAYOUT.deckY + 0.04, 0.03]} />
        </mesh>
      ))}
      <InspectionCamera />
      <ScanEffect />
      <WeighingPlatform />
      <Pusher />
      {/* interior light */}
      <pointLight position={[cx, CHAMBER_CEIL_Y - 0.08, cz + 0.1]} intensity={0.6} distance={1.2} color="#e8fff2" />
    </group>
  );
}

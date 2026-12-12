import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYOUT } from '../../config/layout';
import { useSim } from '../../simulation/store';
import { canvasTexture, mat } from '../materials';
import { Inspectable } from '../Inspectable';

const { startX, endX, y: beltTop, z: cz, width } = LAYOUT.conveyor;
const R = 0.04;
const len = endX - startX;
const midX = (startX + endX) / 2;
const axisY = beltTop - R;
/** Belt surface speed in units/second (used by the animation too). */
export const BELT_SPEED = 0.32;

export function Conveyor() {
  const beltTex = useMemo(() => {
    const t = canvasTexture(256, 64, (c, w, h) => {
      c.fillStyle = '#16191a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#262b2d';
      for (let i = 0; i < 8; i++) c.fillRect(i * 32 + 4, 0, 10, h);
      c.fillStyle = 'rgba(34,197,94,0.35)';
      c.fillRect(0, 0, 3, h);
    });
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(len / 0.12, 1);
    return t;
  }, []);

  const rollers = useRef<THREE.Group[]>([]);
  const motorShaft = useRef<THREE.Mesh>(null!);

  useFrame((_, dt) => {
    if (!useSim.getState().conveyorOn) return;
    const speed = useSim.getState().speed;
    beltTex.offset.x -= ((BELT_SPEED * dt * speed) / len) * beltTex.repeat.x;
    rollers.current.forEach((r) => r && (r.rotation.z -= (BELT_SPEED * dt * speed) / R));
    if (motorShaft.current) motorShaft.current.rotation.y += dt * speed * 14;
  });

  const beltMat = useMemo(() => new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.85, metalness: 0.05 }), [beltTex]);

  return (
    <group>
      {/* belt (top run + return run) */}
      <mesh position={[midX, beltTop - 0.003, cz]} material={beltMat} receiveShadow castShadow>
        <boxGeometry args={[len, 0.006, width]} />
      </mesh>
      <mesh position={[midX, axisY - R + 0.003, cz]} material={mat.rubber}>
        <boxGeometry args={[len, 0.006, width]} />
      </mesh>
      {/* rollers */}
      {[startX, endX].map((x, i) => (
        <group
          key={x}
          position={[x, axisY, cz]}
          ref={(g) => {
            if (g) rollers.current[i] = g;
          }}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} material={mat.rubber} castShadow>
            <cylinderGeometry args={[R, R, width, 28]} />
          </mesh>
          <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat.brushedSteel}>
            <cylinderGeometry args={[0.012, 0.012, width + 0.12, 12]} />
          </mesh>
          {/* roller marker so rotation is visible */}
          <mesh position={[0, R * 0.55, width / 2 + 0.002]} material={mat.aluminium}>
            <boxGeometry args={[0.01, 0.02, 0.002]} />
          </mesh>
        </group>
      ))}
      {/* side frames */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[midX, axisY, cz + s * (width / 2 + 0.03)]} material={mat.aluminium} castShadow>
          <boxGeometry args={[len + 0.12, 0.11, 0.012]} />
        </mesh>
      ))}
      {/* guide rails above belt */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[midX, beltTop + 0.04, cz + s * (width / 2 + 0.03)]} material={mat.brushedSteel}>
          <boxGeometry args={[len + 0.12, 0.06, 0.008]} />
        </mesh>
      ))}
      {/* legs to deck */}
      {[startX + 0.04, endX - 0.04].flatMap((x) =>
        [-1, 1].map((s) => (
          <mesh key={`${x}${s}`} position={[x, (LAYOUT.deckY + axisY) / 2, cz + s * (width / 2 + 0.03)]} material={mat.darkSteel}>
            <boxGeometry args={[0.025, axisY - LAYOUT.deckY, 0.025]} />
          </mesh>
        )),
      )}

      {/* DC gear motor on the drive roller */}
      <Inspectable id="conveyorMotor">
        <group position={[endX, axisY, cz - width / 2 - 0.07]}>
          <mesh position={[0, 0, -0.04]} material={mat.darkSteel} castShadow>
            <boxGeometry args={[0.09, 0.09, 0.06]} />
          </mesh>
          <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]} material={mat.brushedSteel} castShadow>
            <cylinderGeometry args={[0.042, 0.042, 0.14, 28]} />
          </mesh>
          <mesh position={[0, 0, -0.215]} rotation={[Math.PI / 2, 0, 0]} material={mat.blackPlastic}>
            <cylinderGeometry args={[0.036, 0.036, 0.012, 24]} />
          </mesh>
          {/* coupling (spins) */}
          <mesh ref={motorShaft} position={[0, 0, 0.01]} rotation={[Math.PI / 2, 0, 0]} material={mat.copper}>
            <cylinderGeometry args={[0.018, 0.018, 0.04, 6]} />
          </mesh>
          {/* motor terminals */}
          <mesh position={[0.02, 0.03, -0.22]} material={mat.copper}>
            <boxGeometry args={[0.006, 0.02, 0.004]} />
          </mesh>
          <mesh position={[-0.02, 0.03, -0.22]} material={mat.copper}>
            <boxGeometry args={[0.006, 0.02, 0.004]} />
          </mesh>
        </group>
      </Inspectable>
    </group>
  );
}

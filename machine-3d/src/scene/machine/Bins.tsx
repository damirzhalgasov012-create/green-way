import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYOUT, type BinId } from '../../config/layout';
import { CATEGORY_COLOR } from '../../config/waste';
import { rig } from '../../simulation/rig';
import { useSim } from '../../simulation/store';
import { canvasTexture, mat } from '../materials';
import { translate } from '../../i18n';
import { Inspectable } from '../Inspectable';

const BIN_META: { id: BinId; label: string; color: string }[] = [
  { id: 'plastic', label: 'PLASTIC', color: CATEGORY_COLOR.Plastic },
  { id: 'paper', label: 'PAPER', color: CATEGORY_COLOR.Paper },
  { id: 'metal', label: 'METAL', color: '#7d848b' },
];

const [bw, bh, bd] = LAYOUT.bins.size;
const T = 0.015;
/** Visual fill per accepted item (fraction of bin height) — illustrative only. */
const FILL_PER_ITEM = 0.045;

function Bin({ id, label, color }: { id: BinId; label: string; color: string }) {
  const x = LAYOUT.bins.xs[id];
  const y0 = LAYOUT.bins.y;
  const z = LAYOUT.bins.z;
  const fill = useRef<THREE.Mesh>(null!);
  const binMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color, metalness: 0.05, roughness: 0.45, clearcoat: 0.4, transparent: true, opacity: 0.88 }),
    [color],
  );
  const fillMat = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), roughness: 0.95 }), [color]);
  const labelTex = useMemo(
    () =>
      canvasTexture(512, 192, (c, w, h) => {
        c.fillStyle = '#f8fafc';
        c.fillRect(0, 0, w, h);
        c.fillStyle = color;
        c.fillRect(0, 0, w, 26);
        c.fillStyle = '#111827';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        let fs = 78;
        c.font = `800 ${fs}px Inter, system-ui, sans-serif`;
        while (c.measureText(label).width > w - 30 && fs > 20) c.font = `800 ${--fs}px Inter, system-ui, sans-serif`;
        c.fillText(label, w / 2, h / 2 + 14);
      }),
    [color, label],
  );

  useFrame((_, dt) => {
    binMat.opacity = THREE.MathUtils.damp(binMat.opacity, useSim.getState().xray ? 0.42 : 0.9, 5, dt);
    const count = useSim.getState().stats.bins[id].count;
    const target = Math.min(0.85, count * FILL_PER_ITEM);
    const cur = fill.current.scale.y;
    const next = THREE.MathUtils.damp(cur, Math.max(target, 0.0001), 4, dt);
    fill.current.scale.y = next;
    fill.current.position.y = y0 + T + (next * (bh - T)) / 2;
    fill.current.visible = next > 0.002;
  });

  return (
    <group>
      {/* floor + 4 walls (open top) */}
      <mesh position={[x, y0 + T / 2, z]} material={binMat} receiveShadow>
        <boxGeometry args={[bw, T, bd]} />
      </mesh>
      <mesh position={[x - bw / 2 + T / 2, y0 + bh / 2, z]} material={binMat} castShadow>
        <boxGeometry args={[T, bh, bd]} />
      </mesh>
      <mesh position={[x + bw / 2 - T / 2, y0 + bh / 2, z]} material={binMat} castShadow>
        <boxGeometry args={[T, bh, bd]} />
      </mesh>
      <mesh position={[x, y0 + bh / 2, z - bd / 2 + T / 2]} material={binMat}>
        <boxGeometry args={[bw, bh, T]} />
      </mesh>
      <mesh position={[x, y0 + bh / 2, z + bd / 2 - T / 2]} material={binMat} castShadow>
        <boxGeometry args={[bw, bh, T]} />
      </mesh>
      {/* rim */}
      <mesh position={[x, y0 + bh, z + bd / 2 - 0.01]} material={mat.blackPlastic}>
        <boxGeometry args={[bw + 0.02, 0.03, 0.03]} />
      </mesh>
      {/* label */}
      <mesh position={[x, y0 + bh * 0.72, z + bd / 2 + 0.001]}>
        <planeGeometry args={[0.44, 0.165]} />
        <meshStandardMaterial map={labelTex} />
      </mesh>
      {/* handle */}
      <mesh position={[x, y0 + bh * 0.45, z + bd / 2 + 0.02]} material={mat.blackPlastic}>
        <boxGeometry args={[0.28, 0.04, 0.03]} />
      </mesh>
      {/* wheels */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[x + s * (bw / 2 - 0.08), y0 - 0.0, z + bd / 2 - 0.1]} rotation={[0, 0, Math.PI / 2]} material={mat.rubber}>
          <cylinderGeometry args={[0.03, 0.03, 0.03, 16]} />
        </mesh>
      ))}
      {/* fill level (scaled in Y) */}
      <mesh
        ref={(m) => {
          fill.current = m!;
          if (m) rig.binFill[id] = m;
        }}
        position={[x, y0 + T, z]}
        scale={[1, 0.0001, 1]}
        material={fillMat}
        visible={false}
      >
        <boxGeometry args={[bw - T * 2 - 0.01, bh - T, bd - T * 2 - 0.01]} />
      </mesh>
    </group>
  );
}

export function Bins() {
  const lang = useSim((s) => s.lang);
  return (
    <Inspectable id="containers">
      {BIN_META.map((b) => (
        <Bin key={b.id} id={b.id} color={b.color} label={translate(lang, `tex.door.${b.id}`)} />
      ))}
    </Inspectable>
  );
}

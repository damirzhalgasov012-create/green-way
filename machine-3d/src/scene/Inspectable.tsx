import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { ComponentId } from '../config/components';
import { useSim } from '../simulation/store';
import { componentText } from '../i18n';

/** World-space groups of inspectable components (used for camera focus). */
export const componentGroups: Partial<Record<ComponentId, THREE.Group>> = {};

interface Props {
  id: ComponentId;
  children: ReactNode;
  /** Optional local offset for the hover label. */
  labelOffset?: [number, number, number];
}

/**
 * Wraps a part of the machine so it can be hovered and clicked.
 * Shows a label on hover and an animated bounding frame when selected.
 */
export function Inspectable({ id, children, labelOffset }: Props) {
  const group = useRef<THREE.Group>(null!);
  const frame = useRef<THREE.LineSegments>(null!);
  const hovered = useSim((s) => s.hoveredComponent === id);
  const selected = useSim((s) => s.selectedComponent === id);
  const hover = useSim((s) => s.hoverComponent);
  const select = useSim((s) => s.selectComponent);
  const lang = useSim((s) => s.lang);
  const [box, setBox] = useState<{ size: THREE.Vector3; center: THREE.Vector3 } | null>(null);

  useEffect(() => {
    componentGroups[id] = group.current;
    // compute local bounding box once geometry exists
    const b = new THREE.Box3();
    group.current.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(group.current.matrixWorld).invert();
    group.current.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry) {
        m.geometry.computeBoundingBox();
        const bb = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        b.union(bb);
      }
    });
    if (!b.isEmpty()) {
      const size = b.getSize(new THREE.Vector3()).addScalar(0.04);
      setBox({ size, center: b.getCenter(new THREE.Vector3()) });
    }
    return () => {
      delete componentGroups[id];
    };
  }, [id]);

  const edges = useMemo(() => (box ? new THREE.EdgesGeometry(new THREE.BoxGeometry(box.size.x, box.size.y, box.size.z)) : null), [box]);

  useFrame(({ clock }) => {
    if (frame.current) {
      const m = frame.current.material as THREE.LineBasicMaterial;
      m.opacity = selected ? 0.65 + Math.sin(clock.elapsedTime * 4) * 0.3 : 0.5;
    }
  });

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hover(id);
    document.body.style.cursor = 'pointer';
  };
  const onOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (useSim.getState().hoveredComponent === id) hover(null);
    document.body.style.cursor = '';
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    select(selected ? null : id);
  };

  const showFrame = (hovered || selected) && box && edges;
  const labelPos: [number, number, number] = box
    ? [box.center.x + (labelOffset?.[0] ?? 0), box.center.y + box.size.y / 2 + 0.08 + (labelOffset?.[1] ?? 0), box.center.z + (labelOffset?.[2] ?? 0)]
    : [0, 0, 0];

  return (
    <group ref={group} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
      {children}
      {showFrame && (
        <lineSegments ref={frame} geometry={edges!} position={box!.center} raycast={() => null}>
          <lineBasicMaterial color={selected ? '#4ade80' : '#a7f3d0'} transparent depthTest={false} />
        </lineSegments>
      )}
      {hovered && box && (
        <Html position={labelPos} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded-md border border-gw-500/50 bg-graphite-900/90 px-2 py-1 text-[11px] font-medium text-gw-300 shadow-lg backdrop-blur">
            {componentText(lang)[id].name}
          </div>
        </Html>
      )}
    </group>
  );
}

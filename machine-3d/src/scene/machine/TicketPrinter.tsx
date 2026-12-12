import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYOUT, MACHINE } from '../../config/layout';
import { useSim } from '../../simulation/store';
import { rig } from '../../simulation/rig';
import { drawTicket, TICKET_H, TICKET_W } from '../../tickets/ticket';
import { shell } from '../materials';

const FRONT_Z = MACHINE.depth / 2;
const PAPER_W = 0.2;
const PAPER_H = (PAPER_W * TICKET_H) / TICKET_W;

/** Thermal talon printer under the display: a slot and the paper talon that feeds out of it. */
export function TicketPrinter() {
  const ticket = useSim((s) => s.ticket);
  const lang = useSim((s) => s.lang);
  const setOpen = useSim((s) => s.setTicketOpen);
  const paper = useRef<THREE.Group>(null!);

  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { canvas, texture };
  }, []);

  useEffect(() => {
    rig.ticket = paper.current;
    paper.current.visible = false;
    paper.current.scale.y = 0.001;
    return () => {
      rig.ticket = null;
    };
  }, []);

  useEffect(() => {
    if (!ticket) return;
    drawTicket(canvas, ticket, lang, 0.85);
    texture.needsUpdate = true;
  }, [ticket, lang, canvas, texture]);

  // show only the part of the talon that is already out of the slot (top first), no squashing
  useFrame(() => {
    if (!paper.current) return;
    const k = Math.max(0.001, Math.min(1, paper.current.scale.y));
    paper.current.visible = k > 0.02; // paper exists only once printing has started
    if (texture.repeat.y !== k) {
      texture.repeat.set(1, k);
      texture.offset.set(0, 1 - k);
    }
  });

  const x = LAYOUT.display.center[0];
  const slotY = LAYOUT.display.center[1] - LAYOUT.display.size[1] / 2 - 0.13;

  return (
    <group position={[x, slotY, FRONT_Z]}>
      {/* printer bezel */}
      <mesh material={shell.paintDark} position={[0, 0, 0.02]} castShadow>
        <boxGeometry args={[0.34, 0.1, 0.04]} />
      </mesh>
      {/* paper slot */}
      <mesh position={[0, -0.012, 0.041]}>
        <planeGeometry args={[0.26, 0.016]} />
        <meshBasicMaterial color="#050807" />
      </mesh>
      {/* green "take talon" LED */}
      <mesh position={[0.14, 0.025, 0.041]}>
        <circleGeometry args={[0.008, 16]} />
        <meshBasicMaterial color={ticket ? '#4ade80' : '#1f2b25'} toneMapped={false} />
      </mesh>
      {/* the talon: top edge stays in the slot, scale.y grows as it is printed */}
      <group ref={paper} position={[0, -0.012, 0.046]} rotation={[-0.18, 0, 0]}>
        <mesh
          position={[0, -PAPER_H / 2, 0]}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = '';
          }}
          castShadow
        >
          <planeGeometry args={[PAPER_W, PAPER_H]} />
          <meshStandardMaterial map={texture} roughness={0.9} side={THREE.DoubleSide} transparent alphaTest={0.5} />
        </mesh>
      </group>
    </group>
  );
}

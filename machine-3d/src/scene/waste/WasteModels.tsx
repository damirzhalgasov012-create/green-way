/**
 * Procedural 3D models for each waste item.
 * Convention: every model rests on y = 0 and its long axis points along X,
 * so the animation can place it on any surface by setting position.y.
 */
import { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { WasteKind } from '../../config/waste';
import { canvasTexture, mat } from '../materials';

const clearPlastic = (color: string, opacity = 0.5) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, metalness: 0, clearcoat: 1, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });

function PlasticBottle() {
  const geo = useMemo(() => {
    // half-profile (radius, height) of a 0.5 L PET bottle
    const pts = [
      [0.0, 0.0], [0.038, 0.0], [0.046, 0.01], [0.048, 0.03], [0.046, 0.06], [0.048, 0.09],
      [0.048, 0.17], [0.046, 0.2], [0.036, 0.235], [0.02, 0.262], [0.016, 0.27], [0.016, 0.285],
    ].map(([r, h]) => new THREE.Vector2(r, h));
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  const label = useMemo(
    () =>
      canvasTexture(512, 128, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, '#0ea5e9');
        g.addColorStop(1, '#22c55e');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#fff';
        c.font = '800 64px Inter, system-ui, sans-serif';
        c.textBaseline = 'middle';
        c.fillText('AQUA  ·  0.5 L', 30, h / 2 + 4);
      }),
    [],
  );
  const body = useMemo(() => clearPlastic('#bfe6ff', 0.42), []);
  return (
    <group position={[-0.145, 0.048, 0]} rotation={[0, 0, -Math.PI / 2]}>
      <mesh geometry={geo} material={body} castShadow />
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.0485, 0.0485, 0.07, 40, 1, true]} />
        <meshStandardMaterial map={label} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.296, 0]} castShadow>
        <cylinderGeometry args={[0.019, 0.019, 0.024, 24]} />
        <meshStandardMaterial color="#1d4ed8" roughness={0.4} />
      </mesh>
    </group>
  );
}

function PlasticPackaging() {
  const body = useMemo(() => clearPlastic('#e0f2fe', 0.45), []);
  const base = useMemo(() => clearPlastic('#d1fae5', 0.55), []);
  return (
    <group>
      {/* clamshell food container: base + lid */}
      <RoundedBox args={[0.24, 0.045, 0.17]} radius={0.015} smoothness={3} position={[0, 0.0225, 0]} material={base} castShadow />
      <RoundedBox args={[0.25, 0.04, 0.18]} radius={0.018} smoothness={3} position={[0, 0.062, 0]} material={body} castShadow />
      {/* hinge + rim */}
      <mesh position={[0, 0.045, -0.088]} rotation={[0, 0, Math.PI / 2]} material={body}>
        <cylinderGeometry args={[0.006, 0.006, 0.23, 10]} />
      </mesh>
      {/* sticker */}
      <mesh position={[0.02, 0.0825, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.09, 0.05]} />
        <meshStandardMaterial color="#facc15" />
      </mesh>
    </group>
  );
}

function CardboardBox() {
  const kraft = useMemo(() => {
    const t = canvasTexture(256, 256, (c, w, h) => {
      c.fillStyle = '#b07d4a';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = `rgba(${90 + Math.random() * 40},${60 + Math.random() * 30},30,0.12)`;
        c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      c.strokeStyle = 'rgba(70,45,20,0.35)';
      c.lineWidth = 2;
      c.strokeRect(6, 6, w - 12, h - 12);
    });
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  }, []);
  const print = useMemo(
    () =>
      canvasTexture(256, 160, (c, w, h) => {
        c.fillStyle = '#b07d4a';
        c.fillRect(0, 0, w, h);
        c.strokeStyle = '#3b2412';
        c.fillStyle = '#3b2412';
        c.lineWidth = 6;
        for (const x of [70, 130]) {
          c.beginPath();
          c.moveTo(x, 120);
          c.lineTo(x, 50);
          c.stroke();
          c.beginPath();
          c.moveTo(x - 18, 64);
          c.lineTo(x, 36);
          c.lineTo(x + 18, 64);
          c.fill();
        }
        c.font = '700 24px Inter, system-ui, sans-serif';
        c.fillText('♻ 20', 170, 95);
      }),
    [],
  );
  return (
    <group>
      <mesh position={[0, 0.08, 0]} material={kraft} castShadow receiveShadow>
        <boxGeometry args={[0.26, 0.16, 0.2]} />
      </mesh>
      {/* tape */}
      <mesh position={[0, 0.1605, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.26, 0.045]} />
        <meshStandardMaterial color="#d6b98c" roughness={0.4} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.08, 0.1005]}>
        <planeGeometry args={[0.2, 0.125]} />
        <meshStandardMaterial map={print} roughness={0.95} />
      </mesh>
    </group>
  );
}

function PaperNotebook() {
  const cover = useMemo(
    () =>
      canvasTexture(256, 180, (c, w, h) => {
        c.fillStyle = '#0f766e';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#f8fafc';
        c.fillRect(60, 50, 150, 60);
        c.fillStyle = '#0f172a';
        c.font = '700 22px Inter, system-ui, sans-serif';
        c.fillText('NOTEBOOK', 78, 88);
      }),
    [],
  );
  const coverMat = useMemo(() => new THREE.MeshStandardMaterial({ map: cover, roughness: 0.7 }), [cover]);
  const pages = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f5f5f0', roughness: 0.9 }), []);
  return (
    <group>
      <mesh position={[0, 0.0125, 0]} material={pages} castShadow>
        <boxGeometry args={[0.23, 0.02, 0.165]} />
      </mesh>
      <mesh position={[0, 0.0235, 0]} material={coverMat} castShadow>
        <boxGeometry args={[0.235, 0.003, 0.17]} />
      </mesh>
      <mesh position={[0, 0.0015, 0]} material={coverMat}>
        <boxGeometry args={[0.235, 0.003, 0.17]} />
      </mesh>
      {/* spiral binding */}
      {Array.from({ length: 11 }).map((_, i) => (
        <mesh key={i} position={[-0.105 + i * 0.021, 0.0125, -0.086]} rotation={[0, Math.PI / 2, 0]} material={mat.aluminium}>
          <torusGeometry args={[0.012, 0.002, 6, 16]} />
        </mesh>
      ))}
    </group>
  );
}

function MetalCan() {
  const label = useMemo(
    () =>
      canvasTexture(512, 256, (c, w, h) => {
        c.fillStyle = '#b91c1c';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#fef2f2';
        c.fillRect(0, h * 0.62, w, 18);
        c.font = '900 92px Inter, system-ui, sans-serif';
        c.fillStyle = '#fff';
        c.textBaseline = 'middle';
        c.fillText('FIZZ', 140, h * 0.38);
      }),
    [],
  );
  const body = useMemo(() => new THREE.MeshPhysicalMaterial({ map: label, metalness: 0.75, roughness: 0.28, clearcoat: 0.6 }), [label]);
  return (
    <group position={[0, 0.046, 0]} rotation={[0, 0, Math.PI / 2]}>
      <mesh material={body} castShadow>
        <cylinderGeometry args={[0.046, 0.046, 0.15, 40, 1, true]} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[0, (s * 0.15) / 2, 0]}>
          <mesh position={[0, s * 0.006, 0]} material={mat.aluminium}>
            <cylinderGeometry args={s > 0 ? [0.038, 0.046, 0.012, 40] : [0.046, 0.04, 0.012, 40]} />
          </mesh>
          <mesh position={[0, s * 0.012, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat.aluminium}>
            <torusGeometry args={[0.038, 0.003, 8, 40]} />
          </mesh>
        </group>
      ))}
      {/* pull tab */}
      <mesh position={[0.01, 0.088, 0]} material={mat.brushedSteel}>
        <boxGeometry args={[0.03, 0.002, 0.014]} />
      </mesh>
    </group>
  );
}

function GlassJar() {
  const glass = useMemo(() => clearPlastic('#c7f0d8', 0.38), []);
  return (
    <group>
      <mesh position={[0, 0.085, 0]} material={glass} castShadow>
        <cylinderGeometry args={[0.06, 0.062, 0.17, 36]} />
      </mesh>
      <mesh position={[0, 0.178, 0]} castShadow>
        <cylinderGeometry args={[0.052, 0.052, 0.022, 36]} />
        <meshStandardMaterial color="#ca8a04" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.07, 0.061]}>
        <planeGeometry args={[0.07, 0.05]} />
        <meshStandardMaterial color="#fef3c7" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function WasteModel({ kind }: { kind: WasteKind }) {
  switch (kind) {
    case 'plasticBottle':
      return <PlasticBottle />;
    case 'plasticPackaging':
      return <PlasticPackaging />;
    case 'cardboardBox':
      return <CardboardBox />;
    case 'paperNotebook':
      return <PaperNotebook />;
    case 'metalCan':
      return <MetalCan />;
    case 'unknownItem':
      return <GlassJar />;
  }
}

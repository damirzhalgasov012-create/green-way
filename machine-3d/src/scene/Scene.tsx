import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Grid, Lightformer, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { CameraRig } from './CameraRig';
import { Machine } from './machine/Machine';
import { useSim } from '../simulation/store';

function Lighting() {
  return (
    <>
      <ambientLight intensity={0.25} />
      <hemisphereLight args={['#dfe9e4', '#0b0d0e', 0.45]} />
      <directionalLight
        position={[4.5, 7.5, 5.5]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={5}
        shadow-camera-bottom={-1}
      />
      <directionalLight position={[-5, 4, 3]} intensity={0.6} color="#cfe7ff" />
      <pointLight position={[-3.5, 2.5, -3]} intensity={6} distance={10} color="#22c55e" />
      {/* local studio environment for reflections (no network HDR) */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={2.4} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer intensity={1.2} position={[-6, 2, 1]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer intensity={1.2} position={[6, 2, -1]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer intensity={0.8} color="#22c55e" position={[0, 1, -6]} scale={[10, 2, 1]} />
      </Environment>
    </>
  );
}

function Floor() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.001, 0]} receiveShadow>
        <circleGeometry args={[14, 64]} />
        <meshStandardMaterial color="#0d1012" roughness={0.9} metalness={0.1} />
      </mesh>
      <Grid
        position={[0, 0.001, 0]}
        args={[30, 30]}
        cellSize={0.25}
        cellThickness={0.6}
        cellColor="#1d2427"
        sectionSize={1}
        sectionThickness={1}
        sectionColor="#24402f"
        fadeDistance={16}
        fadeStrength={1.6}
        infiniteGrid
      />
      <ContactShadows position={[0, 0.003, 0]} scale={7} blur={2.4} opacity={0.65} far={2} resolution={512} frames={1} />
    </group>
  );
}

export function Scene() {
  const selectComponent = useSim((s) => s.selectComponent);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.25, preserveDrawingBuffer: true }}
      camera={{ fov: 38, near: 0.05, far: 100, position: [5.2, 3.9, 6.2] }}
      onPointerMissed={() => selectComponent(null)}
    >
      <color attach="background" args={['#0b0d0e']} />
      <fog attach="fog" args={['#0b0d0e', 12, 26]} />
      <Suspense fallback={null}>
        <Lighting />
        <Floor />
        <Machine />
      </Suspense>
      <CameraRig />
    </Canvas>
  );
}

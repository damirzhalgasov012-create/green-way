import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import gsap from 'gsap';
import * as THREE from 'three';
import { CAMERA_PRESETS } from '../config/cameraViews';
import { useSim } from '../simulation/store';
import { componentGroups } from './Inspectable';

/**
 * Orbit controls + smooth GSAP transitions between preset views.
 * Selecting a component flies the camera towards it.
 */
export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null!);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const view = useSim((s) => s.view);
  const viewNonce = useSim((s) => s.viewNonce);
  const selected = useSim((s) => s.selectedComponent);
  const tl = useRef<gsap.core.Timeline | null>(null);

  // pull back a little on narrow/portrait screens so the whole machine fits
  const aspect = size.width / size.height;
  const aspectFactor = aspect < 0.7 ? 1.4 : aspect < 1 ? 1.12 : aspect < 1.3 ? 1.08 : 1;

  const flyTo = (pos: THREE.Vector3, target: THREE.Vector3, duration = 1.4) => {
    const c = controls.current;
    if (!c) return;
    tl.current?.kill();
    c.enabled = false;
    tl.current = gsap
      .timeline({
        onUpdate: () => c.update(),
        onComplete: () => {
          c.enabled = true;
        },
      })
      .to(camera.position, { x: pos.x, y: pos.y, z: pos.z, duration, ease: 'power3.inOut' }, 0)
      .to(c.target, { x: target.x, y: target.y, z: target.z, duration, ease: 'power3.inOut' }, 0);
  };

  // preset views
  useEffect(() => {
    const p = CAMERA_PRESETS[view];
    const target = new THREE.Vector3(...p.target);
    const pos = new THREE.Vector3(...p.position);
    if (view !== 'internal') pos.sub(target).multiplyScalar(aspectFactor).add(target);
    flyTo(pos, target, viewNonce === 0 ? 0.01 : 1.4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, viewNonce, aspectFactor]);

  // focus a selected component
  useEffect(() => {
    if (!selected) return;
    const g = componentGroups[selected];
    if (!g) return;
    const box = new THREE.Box3().setFromObject(g);
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(box.getSize(new THREE.Vector3()).length() * 0.5, 0.25);
    const dir = camera.position.clone().sub(controls.current.target).normalize();
    // keep a mostly frontal / side-on angle so the part stays readable
    if (dir.z < 0.2 && Math.abs(dir.x) < 0.5) dir.set(0.55, 0.35, 1).normalize();
    const dist = THREE.MathUtils.clamp(radius * 3.4, 1.3, 4.5) * aspectFactor;
    // aim slightly below the part so it sits in the upper half, clear of the info card
    const aim = center.clone();
    aim.y -= dist * (size.width >= 1024 ? 0.17 : 0.05);
    flyTo(aim.clone().add(dir.multiplyScalar(dist)), aim, 1.1);
    if (!useSim.getState().xray) useSim.getState().setXray(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={0.6}
      maxDistance={14}
      maxPolarAngle={Math.PI * 0.495}
      onStart={() => {
        // user grabbed the camera: cancel a running transition
        if (tl.current?.isActive()) {
          tl.current.kill();
          controls.current.enabled = true;
        }
      }}
    />
  );
}

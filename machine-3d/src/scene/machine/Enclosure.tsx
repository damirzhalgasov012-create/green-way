import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYOUT, MACHINE } from '../../config/layout';
import { BRAND, FADE_BASE, canvasTexture, drawLogoMark, fadeExtra, mat, shell } from '../materials';
import { useSim } from '../../simulation/store';
import { translate, type Lang } from '../../i18n';

const W = MACHINE.width;
const H = MACHINE.height;
const D = MACHINE.depth;
const hw = W / 2;
const hd = D / 2;
const POST = 0.08;
const FRONT_Z = hd;

/** Animates shell opacity for X-ray mode. */
function useXrayFade() {
  useFrame((_, dt) => {
    const xray = useSim.getState().xray;
    (Object.keys(shell) as (keyof typeof shell)[]).forEach((k) => {
      const m = shell[k];
      const target = xray ? 0.1 : FADE_BASE[k];
      m.opacity = THREE.MathUtils.damp(m.opacity, target, 6, dt);
      const shouldBeTransparent = m.opacity < 0.995;
      if (m.transparent !== shouldBeTransparent) {
        m.transparent = shouldBeTransparent;
        m.depthWrite = !shouldBeTransparent;
        m.needsUpdate = true;
      }
    });
    fadeExtra.forEach((m) => {
      m.opacity = THREE.MathUtils.damp(m.opacity, xray ? 0.12 : 1, 6, dt);
      const tr = m.opacity < 0.995;
      if (m.transparent !== tr) {
        m.transparent = tr;
        m.depthWrite = !tr;
        m.needsUpdate = true;
      }
    });
  });
}

/** Ref callback: registers a mesh's material to fade with the shell. */
export const fadeRef = (m: THREE.Mesh | null) => {
  if (m) fadeExtra.add(m.material as THREE.Material);
};

/** Rectangle with a rectangular hole, extruded (front panel with intake opening). */
function panelWithHole(w: number, h: number, hole: { x: number; y: number; w: number; h: number }, depth: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.closePath();
  const r = 0.05;
  const p = new THREE.Path();
  const { x, y } = hole;
  const hw2 = hole.w / 2;
  const hh2 = hole.h / 2;
  p.moveTo(x - hw2 + r, y - hh2);
  p.lineTo(x + hw2 - r, y - hh2);
  p.quadraticCurveTo(x + hw2, y - hh2, x + hw2, y - hh2 + r);
  p.lineTo(x + hw2, y + hh2 - r);
  p.quadraticCurveTo(x + hw2, y + hh2, x + hw2 - r, y + hh2);
  p.lineTo(x - hw2 + r, y + hh2);
  p.quadraticCurveTo(x - hw2, y + hh2, x - hw2, y + hh2 - r);
  p.lineTo(x - hw2, y - hh2 + r);
  p.quadraticCurveTo(x - hw2, y - hh2, x - hw2 + r, y - hh2);
  s.holes.push(p);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

/** Rounded-rect ring used as the intake bezel. */
function bezelRing(w: number, h: number, t: number, depth: number) {
  const outer = new THREE.Shape();
  const r = 0.08;
  const rr = (shape: THREE.Shape | THREE.Path, ww: number, hh: number, rad: number) => {
    shape.moveTo(-ww / 2 + rad, -hh / 2);
    shape.lineTo(ww / 2 - rad, -hh / 2);
    shape.quadraticCurveTo(ww / 2, -hh / 2, ww / 2, -hh / 2 + rad);
    shape.lineTo(ww / 2, hh / 2 - rad);
    shape.quadraticCurveTo(ww / 2, hh / 2, ww / 2 - rad, hh / 2);
    shape.lineTo(-ww / 2 + rad, hh / 2);
    shape.quadraticCurveTo(-ww / 2, hh / 2, -ww / 2, hh / 2 - rad);
    shape.lineTo(-ww / 2, -hh / 2 + rad);
    shape.quadraticCurveTo(-ww / 2, -hh / 2, -ww / 2 + rad, -hh / 2);
  };
  rr(outer, w + t * 2, h + t * 2, r + t * 0.5);
  const inner = new THREE.Path();
  rr(inner, w, h, 0.05);
  outer.holes.push(inner);
  return new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 3 });
}

function useBrandTextures(lang: Lang) {
  return useMemo(() => {
    const t = (k: Parameters<typeof translate>[1]) => translate(lang, k);
    const header = canvasTexture(2048, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#12171a');
      g.addColorStop(1, '#1b2226');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      drawLogoMark(c, 150, h / 2, 92);
      c.fillStyle = '#f4f7f6';
      c.font = '800 128px Inter, system-ui, sans-serif';
      c.textBaseline = 'middle';
      c.fillText('GREEN', 280, h / 2 + 6);
      const gw = c.measureText('GREEN ').width;
      c.fillStyle = BRAND.green;
      c.fillText('WAY', 280 + gw, h / 2 + 6);
      c.fillStyle = '#7c8a93';
      c.textAlign = 'right';
      const maxW = w - 1000;
      let fs = 44;
      c.font = `500 ${fs}px Inter, system-ui, sans-serif`;
      while (c.measureText(t('tex.station')).width > maxW && fs > 20) c.font = `500 ${--fs}px Inter, system-ui, sans-serif`;
      c.fillText(t('tex.station'), w - 70, h / 2 - 22);
      c.fillStyle = BRAND.green;
      c.font = '600 38px Inter, system-ui, sans-serif';
      c.fillText(t('tex.cats'), w - 70, h / 2 + 38);
    });
    const intakeLabel = canvasTexture(512, 96, (c, w, h) => {
      c.fillStyle = '#0f1315';
      c.fillRect(0, 0, w, h);
      c.fillStyle = BRAND.green;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const txt = `▼  ${t('tex.insertOne')}  ▼`;
      let fs = 40;
      c.font = `700 ${fs}px Inter, system-ui, sans-serif`;
      while (c.measureText(txt).width > w - 20 && fs > 16) c.font = `700 ${--fs}px Inter, system-ui, sans-serif`;
      c.fillText(txt, w / 2, h / 2 + 2);
    });
    const sideLogo = canvasTexture(512, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      drawLogoMark(c, w / 2, h / 2, 200, BRAND.green);
    });
    return { header, intakeLabel, sideLogo };
  }, [lang]);
}

/** Door hardware materials fade with the shell. */
const ventMat = mat.blackPlastic.clone();
const handleMat = mat.aluminium.clone();
const deckMat = mat.brushedSteel.clone();
fadeExtra.add(deckMat);
fadeExtra.add(ventMat);
fadeExtra.add(handleMat);

const DOOR_INFO = [
  { id: 'plastic', label: 'tex.door.plastic', color: '#38bdf8' },
  { id: 'paper', label: 'tex.door.paper', color: '#f59e0b' },
  { id: 'metal', label: 'tex.door.metal', color: '#a1a1aa' },
] as const;

function BinDoor({ x, label, color }: { x: number; label: string; color: string }) {
  const tex = useMemo(
    () =>
      canvasTexture(512, 160, (c, w, h) => {
        c.fillStyle = '#12171a';
        c.fillRect(0, 0, w, h);
        c.fillStyle = color;
        c.fillRect(0, 0, w, 14);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        let fs = 64;
        c.font = `800 ${fs}px Inter, system-ui, sans-serif`;
        while (c.measureText(label).width > w - 30 && fs > 20) c.font = `800 ${--fs}px Inter, system-ui, sans-serif`;
        c.fillText(label, w / 2, h / 2 + 8);
      }),
    [label, color],
  );
  const doorW = 0.72;
  const doorH = 1.62;
  const y = 0.16 + doorH / 2;
  return (
    <group position={[x, y, FRONT_Z + 0.005]}>
      <mesh material={shell.paint} castShadow receiveShadow>
        <boxGeometry args={[doorW, doorH, 0.03]} />
      </mesh>
      {/* label plate */}
      <mesh ref={fadeRef} position={[0, doorH / 2 - 0.2, 0.017]}>
        <planeGeometry args={[0.6, 0.19]} />
        <meshStandardMaterial map={tex} transparent toneMapped={false} />
      </mesh>
      {/* recessed handle */}
      <mesh position={[0, 0.1, 0.03]} material={handleMat} castShadow>
        <boxGeometry args={[0.36, 0.035, 0.03]} />
      </mesh>
      <mesh position={[-0.17, 0.1, 0.012]} material={handleMat}>
        <boxGeometry args={[0.025, 0.035, 0.03]} />
      </mesh>
      <mesh position={[0.17, 0.1, 0.012]} material={handleMat}>
        <boxGeometry args={[0.025, 0.035, 0.03]} />
      </mesh>
      {/* vent slots */}
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={i} position={[0, -0.45 - i * 0.06, 0.016]} material={ventMat}>
          <boxGeometry args={[0.42, 0.018, 0.004]} />
        </mesh>
      ))}
      {/* key lock */}
      <mesh position={[0.28, doorH / 2 - 0.42, 0.018]} rotation={[Math.PI / 2, 0, 0]} material={mat.brushedSteel}>
        <cylinderGeometry args={[0.022, 0.022, 0.01, 20]} />
      </mesh>
    </group>
  );
}

export function Enclosure() {
  useXrayFade();
  const lang = useSim((s) => s.lang);
  const tex = useBrandTextures(lang);
  const { intake, deckY } = LAYOUT;

  const upperBottom = 1.84;
  const upperTop = H - 0.34;
  const upperH = upperTop - upperBottom;
  const upperCY = (upperTop + upperBottom) / 2;

  const frontPanelGeo = useMemo(
    () =>
      panelWithHole(
        W - POST * 2,
        upperH,
        { x: intake.center[0], y: intake.center[1] - upperCY, w: intake.width, h: intake.height },
        0.025,
      ),
    [upperH, upperCY, intake],
  );
  const bezelGeo = useMemo(() => bezelRing(intake.width, intake.height, 0.05, 0.03), [intake]);

  const posts: [number, number][] = [
    [-hw + POST / 2, hd - POST / 2],
    [hw - POST / 2, hd - POST / 2],
    [-hw + POST / 2, -hd + POST / 2],
    [hw - POST / 2, -hd + POST / 2],
  ];
  const postH = H - MACHINE.plinth;

  return (
    <group>
      {/* plinth */}
      <mesh position={[0, MACHINE.plinth / 2, 0]} material={mat.rubber} castShadow receiveShadow>
        <boxGeometry args={[W - 0.06, MACHINE.plinth, D - 0.06]} />
      </mesh>
      {/* green floor light strip */}
      <mesh position={[0, 0.02, hd - 0.02]}>
        <boxGeometry args={[W - 0.2, 0.012, 0.012]} />
        <meshStandardMaterial color={BRAND.greenGlow} emissive={BRAND.greenGlow} emissiveIntensity={2.5} toneMapped={false} />
      </mesh>

      {/* corner posts */}
      {posts.map(([x, z], i) => (
        <mesh key={i} position={[x, MACHINE.plinth + postH / 2, z]} material={mat.aluminium} castShadow receiveShadow>
          <boxGeometry args={[POST, postH, POST]} />
        </mesh>
      ))}

      {/* horizontal rails (top + deck level) */}
      {[H - 0.04, deckY - 0.1].map((y, i) => (
        <group key={i}>
          <mesh position={[0, y, hd - POST / 2]} material={mat.aluminium} castShadow>
            <boxGeometry args={[W, 0.06, POST]} />
          </mesh>
          <mesh position={[0, y, -hd + POST / 2]} material={mat.aluminium}>
            <boxGeometry args={[W, 0.06, POST]} />
          </mesh>
          <mesh position={[-hw + POST / 2, y, 0]} material={mat.aluminium}>
            <boxGeometry args={[POST, 0.06, D]} />
          </mesh>
          <mesh position={[hw - POST / 2, y, 0]} material={mat.aluminium}>
            <boxGeometry args={[POST, 0.06, D]} />
          </mesh>
        </group>
      ))}

      {/* roof */}
      <mesh position={[0, H + 0.01, 0]} material={shell.paint} castShadow receiveShadow>
        <boxGeometry args={[W + 0.04, 0.05, D + 0.04]} />
      </mesh>
      <mesh position={[0, H + 0.04, hd - 0.03]} material={shell.accent}>
        <boxGeometry args={[W + 0.04, 0.012, 0.04]} />
      </mesh>

      {/* header with branding */}
      <group position={[0, H - 0.18, FRONT_Z]}>
        <mesh material={shell.paintDark} castShadow>
          <boxGeometry args={[W - POST * 2, 0.3, 0.04]} />
        </mesh>
        <mesh position={[0, 0, 0.021]}>
          <planeGeometry args={[W - POST * 2 - 0.04, 0.27]} />
          <meshStandardMaterial map={tex.header} toneMapped={false} transparent />
        </mesh>
        <mesh position={[0, -0.16, 0.01]} material={shell.accent}>
          <boxGeometry args={[W - POST * 2, 0.02, 0.05]} />
        </mesh>
      </group>

      {/* upper front panel with intake opening */}
      <mesh geometry={frontPanelGeo} position={[0, upperCY, FRONT_Z - 0.025]} material={shell.paint} castShadow receiveShadow />
      {/* intake bezel */}
      <mesh geometry={bezelGeo} position={[intake.center[0], intake.center[1], FRONT_Z]} material={shell.accent} />
      <mesh ref={fadeRef} position={[intake.center[0], intake.center[1] - intake.height / 2 - 0.12, FRONT_Z + 0.004]}>
        <planeGeometry args={[0.5, 0.094]} />
        <meshStandardMaterial map={tex.intakeLabel} toneMapped={false} />
      </mesh>

      {/* deck separator strip on front */}
      <mesh position={[0, upperBottom - 0.02, FRONT_Z]} material={shell.accent}>
        <boxGeometry args={[W - POST * 2, 0.025, 0.03]} />
      </mesh>

      {/* lower front: bin doors */}
      {DOOR_INFO.map((d) => (
        <BinDoor key={d.id} x={LAYOUT.bins.xs[d.id]} label={translate(lang, d.label)} color={d.color} />
      ))}

      {/* back panel */}
      <mesh position={[0, MACHINE.plinth + postH / 2, -hd + 0.015]} material={shell.paintDark} receiveShadow castShadow>
        <boxGeometry args={[W - POST * 2, postH, 0.025]} />
      </mesh>

      {/* glass side panels */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (hw - 0.012), MACHINE.plinth + postH / 2, 0]}>
          <mesh material={mat.glass} renderOrder={2}>
            <boxGeometry args={[0.012, postH - 0.02, D - POST * 2]} />
          </mesh>
          {/* side logo etched on glass */}
          <mesh position={[s * 0.008, 0.55, 0]} rotation={[0, (s * Math.PI) / 2, 0]} renderOrder={3}>
            <planeGeometry args={[0.42, 0.42]} />
            <meshBasicMaterial map={tex.sideLogo} transparent opacity={0.55} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {/* internal deck plate (with opening for the sorting chute) */}
      <group position={[0, deckY - 0.04, 0]}>
        <mesh position={[(-hw + POST + -0.25) / 2, 0, 0]} material={deckMat} receiveShadow castShadow>
          <boxGeometry args={[hw - POST - 0.25, 0.03, D - POST * 2]} />
        </mesh>
        <mesh position={[(0.25 + hw - POST) / 2, 0, 0]} material={deckMat} receiveShadow castShadow>
          <boxGeometry args={[hw - POST - 0.25, 0.03, D - POST * 2]} />
        </mesh>
        <mesh position={[0, 0, -0.5]} material={deckMat} receiveShadow>
          <boxGeometry args={[0.5, 0.03, 0.44]} />
        </mesh>
        <mesh position={[0, 0, 0.5]} material={deckMat} receiveShadow>
          <boxGeometry args={[0.5, 0.03, 0.44]} />
        </mesh>
      </group>
    </group>
  );
}

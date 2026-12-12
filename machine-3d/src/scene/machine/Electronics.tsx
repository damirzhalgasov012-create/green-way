import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYOUT } from '../../config/layout';
import { useSim } from '../../simulation/store';
import { canvasTexture, mat } from '../materials';
import { Inspectable } from '../Inspectable';
import { CHAMBER_FLOOR_Y } from './Chamber';
import { translate } from '../../i18n';

const [ecx, ecy, ecz] = LAYOUT.electronics.center;
const [ew, eh, ed] = LAYOUT.electronics.size;
const xL = ecx - ew / 2;
const yB = ecy - eh / 2;
const SHELF_Y = 2.6;

/** Small printed silkscreen label used on boards. */
function useSilk(text: string, color = '#ffffff', bg = 'transparent') {
  return useMemo(
    () =>
      canvasTexture(256, 64, (c, w, h) => {
        if (bg !== 'transparent') {
          c.fillStyle = bg;
          c.fillRect(0, 0, w, h);
        }
        c.fillStyle = color;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        let fs = 34;
        c.font = `700 ${fs}px Inter, system-ui, sans-serif`;
        while (c.measureText(text).width > w - 10 && fs > 12) c.font = `700 ${--fs}px Inter, system-ui, sans-serif`;
        c.fillText(text, w / 2, h / 2 + 2);
      }),
    [text, color, bg],
  );
}

function PinHeader({ n, position, rotY = 0 }: { n: number; position: [number, number, number]; rotY?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh material={mat.blackPlastic}>
        <boxGeometry args={[n * 0.011, 0.012, 0.012]} />
      </mesh>
      {Array.from({ length: n }).map((_, i) => (
        <mesh key={i} position={[-((n - 1) * 0.011) / 2 + i * 0.011, 0.007, 0]} material={mat.gold}>
          <boxGeometry args={[0.003, 0.004, 0.003]} />
        </mesh>
      ))}
    </group>
  );
}

function ArduinoUno() {
  const silk = useSilk('UNO', '#ffffff');
  const led = useMemo(() => mat.ledGreen.clone(), []);
  useFrame(({ clock }) => {
    // "L" LED blinks while the simulated machine is busy
    const busy = useSim.getState().phase !== 'idle';
    led.emissiveIntensity = busy ? (Math.sin(clock.elapsedTime * 12) > 0 ? 3 : 0.2) : 1.2;
  });
  return (
    <Inspectable id="arduino">
      <group position={[ecx + 0.02, SHELF_Y + 0.03, ecz - 0.22]}>
        {/* standoffs */}
        {[
          [-0.12, -0.09],
          [0.12, -0.09],
          [-0.12, 0.09],
          [0.12, 0.09],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, -0.015, z]} material={mat.brushedSteel}>
            <cylinderGeometry args={[0.006, 0.006, 0.02, 8]} />
          </mesh>
        ))}
        <mesh material={mat.pcbBlue} castShadow>
          <boxGeometry args={[0.28, 0.008, 0.21]} />
        </mesh>
        {/* USB-B and DC jack */}
        <mesh position={[-0.12, 0.022, -0.05]} material={mat.brushedSteel}>
          <boxGeometry args={[0.07, 0.04, 0.05]} />
        </mesh>
        <mesh position={[-0.125, 0.02, 0.07]} material={mat.blackPlastic}>
          <boxGeometry args={[0.06, 0.035, 0.035]} />
        </mesh>
        {/* ATmega328P DIP */}
        <mesh position={[0.04, 0.012, 0.05]} material={mat.chip}>
          <boxGeometry args={[0.14, 0.012, 0.03]} />
        </mesh>
        {/* headers */}
        <PinHeader n={14} position={[0.03, 0.01, -0.095]} />
        <PinHeader n={14} position={[0.04, 0.01, 0.095]} />
        {/* crystal, regulator, reset button */}
        <mesh position={[-0.04, 0.01, 0.02]} material={mat.brushedSteel}>
          <boxGeometry args={[0.03, 0.01, 0.012]} />
        </mesh>
        <mesh position={[-0.08, 0.012, 0.075]} material={mat.chip}>
          <boxGeometry args={[0.02, 0.014, 0.02]} />
        </mesh>
        <mesh position={[-0.1, 0.01, -0.09]} material={mat.blackPlastic}>
          <boxGeometry args={[0.018, 0.012, 0.018]} />
        </mesh>
        <mesh position={[-0.01, 0.008, -0.06]} material={led}>
          <boxGeometry args={[0.008, 0.005, 0.005]} />
        </mesh>
        <mesh position={[0.07, 0.0045, -0.03]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.08, 0.02]} />
          <meshBasicMaterial map={silk} transparent />
        </mesh>
      </group>
    </Inspectable>
  );
}

function HX711() {
  const silk = useSilk('HX711', '#ffffff');
  return (
    <Inspectable id="hx711">
      <group position={[ecx + 0.08, SHELF_Y + 0.02, ecz + 0.22]}>
        <mesh material={mat.pcbGreen} castShadow>
          <boxGeometry args={[0.12, 0.006, 0.07]} />
        </mesh>
        <mesh position={[0, 0.007, 0]} material={mat.chip}>
          <boxGeometry args={[0.035, 0.007, 0.022]} />
        </mesh>
        <PinHeader n={4} position={[-0.045, 0.007, 0]} rotY={Math.PI / 2} />
        <PinHeader n={4} position={[0.05, 0.007, 0]} rotY={Math.PI / 2} />
        <mesh position={[0, 0.0035, 0.025]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.06, 0.016]} />
          <meshBasicMaterial map={silk} transparent />
        </mesh>
      </group>
    </Inspectable>
  );
}

function MotorDriver() {
  return (
    <Inspectable id="motorDriver">
      <group position={[ecx - 0.15, yB + 0.06, ecz + 0.2]}>
        <mesh material={mat.pcbRed} castShadow>
          <boxGeometry args={[0.17, 0.008, 0.17]} />
        </mesh>
        {/* heatsink fins */}
        {Array.from({ length: 7 }).map((_, i) => (
          <mesh key={i} position={[-0.045 + i * 0.015, 0.05, -0.02]} material={mat.heatsink} castShadow>
            <boxGeometry args={[0.006, 0.09, 0.09]} />
          </mesh>
        ))}
        {/* screw terminals */}
        {[-0.05, 0.05].map((x) => (
          <mesh key={x} position={[x, 0.016, 0.065]} material={mat.pcbBlue}>
            <boxGeometry args={[0.05, 0.025, 0.025]} />
          </mesh>
        ))}
        <mesh position={[0.075, 0.016, -0.06]} material={mat.pcbBlue}>
          <boxGeometry args={[0.025, 0.025, 0.05]} />
        </mesh>
        <PinHeader n={6} position={[0.0, 0.008, 0.045]} />
      </group>
    </Inspectable>
  );
}

function PowerSupply() {
  const lang = useSim((s) => s.lang);
  const label = useSilk(translate(lang, 'tex.psu'), '#111827', '#d1d5db');
  return (
    <Inspectable id="power">
      <group position={[ecx + 0.06, yB + 0.1, ecz - 0.3]}>
        <mesh material={mat.brushedSteel} castShadow>
          <boxGeometry args={[0.44, 0.13, 0.3]} />
        </mesh>
        {/* vent perforation stripes */}
        {Array.from({ length: 9 }).map((_, i) => (
          <mesh key={i} position={[-0.16 + i * 0.04, 0.066, 0]} material={mat.darkSteel}>
            <boxGeometry args={[0.012, 0.002, 0.24]} />
          </mesh>
        ))}
        <mesh position={[0, 0, 0.151]}>
          <planeGeometry args={[0.24, 0.06]} />
          <meshBasicMaterial map={label} />
        </mesh>
        <mesh position={[-0.2, 0.02, 0.152]} material={mat.ledGreen}>
          <sphereGeometry args={[0.006, 8, 8]} />
        </mesh>
      </group>
    </Inspectable>
  );
}

/** A cable following a smooth curve through the given points. */
function Wire({ points, material, radius = 0.006 }: { points: [number, number, number][]; material: THREE.Material; radius?: number }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 64, radius, 6, false);
  }, [points, radius]);
  return <mesh geometry={geo} material={material} raycast={() => null} />;
}

/** Cable harness linking the sensors/actuators to the electronics bay. */
function Harness() {
  const loadCell: [number, number, number] = [-0.62, CHAMBER_FLOOR_Y + 0.08, 0.02];
  const hx: [number, number, number] = [ecx + 0.03, SHELF_Y + 0.03, ecz + 0.22];
  const uno: [number, number, number] = [ecx + 0.12, SHELF_Y + 0.04, ecz - 0.12];
  const drv: [number, number, number] = [ecx - 0.2, yB + 0.08, ecz + 0.27];
  const motor: [number, number, number] = [LAYOUT.conveyor.endX, LAYOUT.conveyor.y - 0.04, -0.37];
  const servo: [number, number, number] = [LAYOUT.gate.pivot[0] + 0.08, LAYOUT.gate.pivot[1], -0.25];
  const cam: [number, number, number] = [LAYOUT.camera[0], LAYOUT.camera[1] + 0.06, LAYOUT.camera[2]];
  const psu: [number, number, number] = [ecx - 0.1, yB + 0.14, ecz - 0.3];
  return (
    <group>
      {/* load cell → HX711 (4 wires: red, black, green, white) */}
      <Wire material={mat.wireRed} points={[loadCell, [-0.45, 2.04, -0.3], [0.1, 2.03, -0.45], [0.4, 2.3, -0.2], hx]} />
      <Wire material={mat.wireGreen} points={[[loadCell[0], loadCell[1], loadCell[2] + 0.01], [-0.44, 2.05, -0.28], [0.1, 2.04, -0.43], [0.41, 2.32, -0.18], [hx[0], hx[1], hx[2] + 0.01]]} />
      {/* HX711 → Arduino (DT/SCK) */}
      <Wire material={mat.wireYellow} radius={0.004} points={[hx, [ecx + 0.12, SHELF_Y + 0.08, ecz + 0.05], uno]} />
      {/* Arduino → motor driver */}
      <Wire material={mat.wireYellow} radius={0.004} points={[[uno[0] - 0.1, uno[1], uno[2] + 0.1], [ecx - 0.25, SHELF_Y - 0.05, ecz], drv]} />
      {/* driver → conveyor motor */}
      <Wire material={mat.wireRed} points={[drv, [0.3, 2.08, 0.1], [0.25, 2.12, -0.45], motor]} />
      {/* Arduino → servo */}
      <Wire material={mat.wireBlack} radius={0.005} points={[[uno[0] - 0.05, uno[1], uno[2] - 0.08], [0.4, 2.3, -0.6], [0.25, 1.98, -0.5], servo]} />
      {/* camera → USB out to external computer (back panel) */}
      <Wire material={mat.wireBlack} points={[cam, [cam[0], 2.98, 0.0], [-0.3, 3.1, -0.5], [0.2, 3.05, -0.72]]} />
      {/* power */}
      <Wire material={mat.wireRed} radius={0.007} points={[psu, [ecx - 0.25, yB + 0.1, ecz], drv]} />
      <Wire material={mat.wireBlack} radius={0.007} points={[[psu[0], psu[1] + 0.02, psu[2] + 0.05], [ecx - 0.1, SHELF_Y - 0.05, ecz - 0.3], [uno[0] - 0.23, uno[1], uno[2] + 0.05]]} />
    </group>
  );
}

export function Electronics() {
  const lang = useSim((s) => s.lang);
  const bayLabel = useSilk(translate(lang, 'tex.bay'), '#4ade80', '#0f1315');
  return (
    <group>
      {/* divider wall separating electronics from the waste path */}
      <mesh position={[xL, ecy, ecz]} castShadow receiveShadow>
        <boxGeometry args={[0.012, eh, ed]} />
        <meshPhysicalMaterial color="#20272b" metalness={0.6} roughness={0.45} transparent opacity={0.55} />
      </mesh>
      {/* ventilation slots on divider */}
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[xL - 0.007, ecy + 0.4 - i * 0.04, ecz - 0.3]} material={mat.blackPlastic}>
          <boxGeometry args={[0.003, 0.014, 0.4]} />
        </mesh>
      ))}
      {/* shelf */}
      <mesh position={[ecx, SHELF_Y, ecz - 0.1]} material={mat.darkSteel} receiveShadow castShadow>
        <boxGeometry args={[ew - 0.04, 0.014, ed - 0.25]} />
      </mesh>
      {/* bay floor */}
      <mesh position={[ecx, yB + 0.01, ecz]} material={mat.darkSteel} receiveShadow>
        <boxGeometry args={[ew, 0.02, ed]} />
      </mesh>
      <mesh position={[xL + 0.008, ecy + eh / 2 - 0.08, ecz + 0.3]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.42, 0.105]} />
        <meshBasicMaterial map={bayLabel} />
      </mesh>
      <ArduinoUno />
      <HX711 />
      <MotorDriver />
      <PowerSupply />
      <Harness />
    </group>
  );
}

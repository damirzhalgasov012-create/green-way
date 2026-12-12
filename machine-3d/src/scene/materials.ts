import * as THREE from 'three';

/** Green Way brand palette (used in 3D and UI). */
export const BRAND = {
  green: '#22c55e',
  greenDark: '#15803d',
  greenGlow: '#4ade80',
  graphite: '#23292d',
  graphiteDark: '#15191b',
};

const std = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p);

/**
 * Shell materials fade when X-ray mode is on. They are shared module-level
 * instances so a single hook can animate their opacity.
 */
export const shell = {
  paint: std({ color: '#2a3135', metalness: 0.55, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 }),
  paintDark: std({ color: '#171c1f', metalness: 0.5, roughness: 0.5, clearcoat: 0.3 }),
  accent: std({ color: BRAND.green, metalness: 0.3, roughness: 0.35, emissive: BRAND.greenDark, emissiveIntensity: 0.25, clearcoat: 0.8 }),
};

/** Extra materials (labels, decals) that also fade in X-ray mode. */
export const fadeExtra = new Set<THREE.Material>();

export const FADE_BASE: Record<keyof typeof shell, number> = { paint: 1, paintDark: 1, accent: 1 };

export const mat = {
  aluminium: std({ color: '#b9c1c6', metalness: 0.95, roughness: 0.28 }),
  brushedSteel: std({ color: '#8e979c', metalness: 0.9, roughness: 0.38 }),
  darkSteel: std({ color: '#3b4347', metalness: 0.85, roughness: 0.45 }),
  rubber: std({ color: '#141617', metalness: 0, roughness: 0.92 }),
  blackPlastic: std({ color: '#1b1e20', metalness: 0.05, roughness: 0.55 }),
  whitePlastic: std({ color: '#e6e9ea', metalness: 0.0, roughness: 0.45 }),
  glass: std({
    color: '#cfe9dc',
    metalness: 0,
    roughness: 0.06,
    transmission: 0.0,
    transparent: true,
    opacity: 0.16,
    clearcoat: 1,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
  chamberGlass: std({ color: '#9fd7b8', metalness: 0, roughness: 0.1, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }),
  pcbBlue: std({ color: '#0f5aa8', metalness: 0.2, roughness: 0.55 }),
  pcbGreen: std({ color: '#0d6b3a', metalness: 0.2, roughness: 0.55 }),
  pcbRed: std({ color: '#a3151b', metalness: 0.2, roughness: 0.55 }),
  chip: std({ color: '#121212', metalness: 0.3, roughness: 0.5 }),
  copper: std({ color: '#c27c45', metalness: 1, roughness: 0.3 }),
  gold: std({ color: '#d4a843', metalness: 1, roughness: 0.25 }),
  heatsink: std({ color: '#2b2f31', metalness: 0.8, roughness: 0.35 }),
  lens: std({ color: '#050608', metalness: 0.4, roughness: 0.05, clearcoat: 1 }),
  ledGreen: new THREE.MeshStandardMaterial({ color: BRAND.greenGlow, emissive: BRAND.greenGlow, emissiveIntensity: 2.2 }),
  ledWhite: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e8fff2', emissiveIntensity: 1.6 }),
  ledRed: new THREE.MeshStandardMaterial({ color: '#ff4040', emissive: '#ff3030', emissiveIntensity: 2 }),
  wireRed: new THREE.MeshStandardMaterial({ color: '#d62828', roughness: 0.6 }),
  wireBlack: new THREE.MeshStandardMaterial({ color: '#202020', roughness: 0.6 }),
  wireYellow: new THREE.MeshStandardMaterial({ color: '#e3b505', roughness: 0.6 }),
  wireGreen: new THREE.MeshStandardMaterial({ color: '#2fa84f', roughness: 0.6 }),
  floor: new THREE.MeshStandardMaterial({ color: '#0e1113', metalness: 0.2, roughness: 0.85 }),
};

/** Creates a crisp canvas texture. Draw callback receives a 2D context sized w×h. */
export function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Green Way leaf-arrow logo mark drawn on a 2D canvas. */
export function drawLogoMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color = BRAND.green) {
  ctx.save();
  ctx.translate(cx, cy);
  // circular arrow ring
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, -Math.PI * 0.15, Math.PI * 1.45);
  ctx.stroke();
  // arrow head
  const a = Math.PI * 1.45;
  const hx = Math.cos(a) * r * 0.82;
  const hy = Math.sin(a) * r * 0.82;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(hx + r * 0.28, hy - r * 0.02);
  ctx.lineTo(hx - r * 0.06, hy - r * 0.26);
  ctx.lineTo(hx - r * 0.02, hy + r * 0.22);
  ctx.closePath();
  ctx.fill();
  // leaf
  ctx.beginPath();
  ctx.moveTo(-r * 0.34, r * 0.34);
  ctx.bezierCurveTo(-r * 0.4, -r * 0.2, r * 0.05, -r * 0.5, r * 0.4, -r * 0.42);
  ctx.bezierCurveTo(r * 0.42, r * 0.02, r * 0.05, r * 0.38, -r * 0.34, r * 0.34);
  ctx.fill();
  ctx.strokeStyle = '#0b0d0e';
  ctx.lineWidth = r * 0.05;
  ctx.beginPath();
  ctx.moveTo(-r * 0.3, r * 0.3);
  ctx.quadraticCurveTo(0, -r * 0.05, r * 0.34, -r * 0.36);
  ctx.stroke();
  ctx.restore();
}

import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { LAYOUT } from '../../config/layout';
import { CATEGORY_COLOR } from '../../config/waste';
import { fmtNum, translate, wasteText, type StringKey } from '../../i18n';
import { phaseKey, useSim } from '../../simulation/store';
import { BRAND, drawLogoMark, shell } from '../materials';
import { Inspectable } from '../Inspectable';
import { drawQr } from '../../online/qr';

const CW = 1024;
const CH = 726;

/** Draws text, shrinking the font until it fits `maxW`. */
function fitText(c: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, weight = 700, family = 'Inter, system-ui, sans-serif') {
  let s = size;
  c.font = `${weight} ${s}px ${family}`;
  while (c.measureText(text).width > maxW && s > 12) {
    s -= 1;
    c.font = `${weight} ${s}px ${family}`;
  }
  c.fillText(text, x, y);
}

/** Front touchscreen: rendered from simulation state into a canvas texture (shows the printed talon). */
export function Display() {
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { canvas, texture };
  }, []);

  const lang = useSim((s) => s.lang);
  const phase = useSim((s) => s.phase);
  const current = useSim((s) => s.current);
  const stats = useSim((s) => s.stats);
  const tk = useSim((s) => s.ticket);
  const qr = useSim((s) => s.qr);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (qr?.status !== 'pending') return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [qr?.status]);

  useEffect(() => {
    const t = (k: StringKey, p?: Parameters<typeof translate>[2]) => translate(lang, k, p);
    const unitG = lang === 'en' ? 'g' : 'г';
    const c = canvas.getContext('2d')!;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const bg = c.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#0c1412');
    bg.addColorStop(1, '#071009');
    c.fillStyle = bg;
    c.fillRect(0, 0, CW, CH);

    // header
    c.fillStyle = '#0f1a16';
    c.fillRect(0, 0, CW, 96);
    drawLogoMark(c, 56, 48, 30);
    c.font = '800 40px Inter, system-ui, sans-serif';
    c.textBaseline = 'middle';
    c.fillStyle = '#ecfdf5';
    c.fillText('GREEN', 100, 50);
    c.fillStyle = BRAND.green;
    c.fillText('WAY', 100 + c.measureText('GREEN ').width, 50);
    c.fillStyle = '#3a2a06';
    c.strokeStyle = '#f59e0b';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(CW - 340, 26, 310, 46, 10);
    c.fill();
    c.stroke();
    c.fillStyle = '#fbbf24';
    c.textAlign = 'center';
    fitText(c, t('disp.simMode'), CW - 185, 50, 290, 26);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';

    // status line
    const busy = phase !== 'idle';
    c.fillStyle = busy ? BRAND.greenGlow : '#9ca3af';
    c.beginPath();
    c.arc(56, 140, 11, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e5e7eb';
    fitText(c, t(phaseKey(phase)), 84, 152, CW - 130, 36, 600);

    const footer = () => {
      c.fillStyle = '#0f1a16';
      c.fillRect(0, CH - 112, CW, 112);
      const cols: [string, string][] = [
        [t('disp.accepted'), fmtNum(lang, stats.accepted)],
        [t('disp.totalWeight'), `${fmtNum(lang, stats.totalWeightG, 1)} ${unitG}`],
        [t('disp.totalPoints'), fmtNum(lang, stats.ecoPoints)],
      ];
      cols.forEach(([k, v], i) => {
        const x = 50 + i * 330;
        c.fillStyle = '#6b7280';
        fitText(c, k, x, CH - 72, 300, 22, 500);
        c.fillStyle = '#e5e7eb';
        fitText(c, v, x, CH - 30, 300, 38, 700, 'JetBrains Mono, ui-monospace, monospace');
      });
    };

    if (qr) {
      // ── QR transaction from the shared database ─────────────────
      const qx = 40;
      const qy = 172;
      const qs = 350;
      drawQr(c, qr.link, qx, qy, qs);
      if (qr.status !== 'pending') {
        c.fillStyle = 'rgba(7,16,9,0.82)';
        c.fillRect(qx, qy, qs, qs);
        c.fillStyle = qr.status === 'claimed' ? '#4ade80' : '#9ca3af';
        c.font = '900 130px Inter, system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(qr.status === 'claimed' ? '✓' : '✕', qx + qs / 2, qy + qs / 2 + 46);
        c.textAlign = 'left';
      }
      const rx = 420;
      const rw = CW - rx - 40;
      const catKey = qr.cat === 'plastic' ? 'Plastic' : qr.cat === 'paper' ? 'Paper' : 'Metal';
      c.fillStyle = CATEGORY_COLOR[catKey];
      fitText(c, t(`cat.${catKey}`).toUpperCase(), rx, 230, rw, 56, 800);
      c.fillStyle = '#f9fafb';
      fitText(c, `${fmtNum(lang, qr.grams)} ${unitG}`, rx, 292, rw / 2 - 10, 44, 700, 'JetBrains Mono, ui-monospace, monospace');
      c.fillStyle = BRAND.greenGlow;
      fitText(c, `+${fmtNum(lang, qr.points)}`, rx + rw / 2, 292, rw / 2, 44, 800, 'JetBrains Mono, ui-monospace, monospace');
      c.fillStyle = '#6b7280';
      fitText(c, t('disp.weight'), rx, 322, rw / 2 - 10, 20, 500);
      fitText(c, t('disp.points'), rx + rw / 2, 322, rw / 2, 20, 500);
      c.fillStyle = '#e5e7eb';
      fitText(c, `${t('qr.code')}: ${qr.code}`, rx, 380, rw, 34, 800, 'JetBrains Mono, ui-monospace, monospace');
      const col = qr.status === 'pending' ? '#fbbf24' : qr.status === 'claimed' ? '#4ade80' : '#9ca3af';
      c.fillStyle = col + '22';
      c.strokeStyle = col;
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(rx, 406, rw, 70, 14);
      c.fill();
      c.stroke();
      c.fillStyle = col;
      fitText(c, t(qr.status === 'pending' ? 'disp.scanPhone' : qr.status === 'claimed' ? 'qr.claimed' : 'qr.expired'), rx + 20, 452, rw - 40, 32, 900);
      if (qr.status === 'pending') {
        const left = Math.max(0, Math.ceil((Date.parse(qr.expires_at) - now) / 1000));
        c.fillStyle = '#d1d5db';
        fitText(c, `${t('qr.left')}: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, rx, 520, rw, 28, 600);
      }
      footer();
    } else if (tk) {
      // ── Talon printed: tell the student to take it from the slot below ──
      const qx = 40;
      const qy = 182;
      const qs = 330;
      c.fillStyle = '#f8f7f1';
      c.beginPath();
      c.roundRect(qx, qy, qs, qs, 22);
      c.fill();
      c.textAlign = 'center';
      c.fillStyle = '#15803d';
      fitText(c, t('disp.ticket'), qx + qs / 2, qy + 62, qs - 30, 40, 900);
      c.fillStyle = '#374151';
      fitText(c, tk.number, qx + qs / 2, qy + 112, qs - 30, 34, 700, 'JetBrains Mono, ui-monospace, monospace');
      c.fillStyle = '#15803d';
      fitText(c, `+${fmtNum(lang, tk.ecopoints)}`, qx + qs / 2, qy + 210, qs - 30, 78, 900, 'JetBrains Mono, ui-monospace, monospace');
      c.fillStyle = '#6b7280';
      fitText(c, 'EcoPoints', qx + qs / 2, qy + 252, qs - 30, 26, 600);
      fitText(c, tk.check, qx + qs / 2, qy + 300, qs - 30, 24, 600, 'JetBrains Mono, ui-monospace, monospace');
      c.textAlign = 'left';

      const rx = 410;
      const rw = CW - rx - 40;
      c.fillStyle = '#9ca3af';
      fitText(c, wasteText(lang)[tk.item_kind].label, rx, 212, rw, 28, 500);
      c.fillStyle = CATEGORY_COLOR[tk.category];
      fitText(c, t(`cat.${tk.category}`).toUpperCase(), rx, 276, rw, 64, 800);
      c.fillStyle = '#f9fafb';
      fitText(c, `${fmtNum(lang, tk.weight_grams, 1)} ${unitG}`, rx, 338, rw / 2 - 10, 46, 700, 'JetBrains Mono, ui-monospace, monospace');
      c.fillStyle = BRAND.greenGlow;
      fitText(c, `+${fmtNum(lang, tk.ecopoints)}`, rx + rw / 2, 338, rw / 2, 46, 800, 'JetBrains Mono, ui-monospace, monospace');
      c.fillStyle = '#6b7280';
      fitText(c, t('disp.weight'), rx, 370, rw / 2 - 10, 20, 500);
      fitText(c, t('disp.points'), rx + rw / 2, 370, rw / 2, 20, 500);

      c.fillStyle = '#4ade8022';
      c.strokeStyle = '#4ade80';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(rx, 398, rw, 84, 14);
      c.fill();
      c.stroke();
      c.fillStyle = '#4ade80';
      fitText(c, t('disp.takeTicket'), rx + 22, 452, rw - 44, 40, 900);
      c.fillStyle = '#d1d5db';
      fitText(c, t('disp.exchange'), rx, 530, rw, 26, 600);
      footer();
    } else if (current) {
      const cat = current.category;
      const label = wasteText(lang)[current.kind].label;
      c.fillStyle = '#9ca3af';
      fitText(c, t('disp.item'), 50, 230, 450, 26, 500);
      c.fillStyle = '#f3f4f6';
      fitText(c, label, 50, 274, 480, 40, 700);
      c.fillStyle = '#9ca3af';
      fitText(c, t('disp.detected'), 50, 340, 480, 26, 500);
      c.fillStyle = cat ? CATEGORY_COLOR[cat] : '#4b5563';
      fitText(c, cat ? t(`cat.${cat}`).toUpperCase() : phase === 'scanning' ? t('dash.scanning') : '—', 50, 404, 480, 64, 800);
      if (current.confidence != null) {
        c.fillStyle = '#d1d5db';
        fitText(c, t('disp.confidence', { conf: fmtNum(lang, current.confidence * 100, 1) }), 50, 456, 480, 28, 500);
      }
      if (cat === 'Unknown') {
        c.fillStyle = '#f87171';
        fitText(c, t('disp.notRecognised'), 50, 520, CW - 100, 32, 700);
        c.fillStyle = '#9ca3af';
        fitText(c, t('disp.noPoints'), 50, 560, CW - 100, 26, 500);
      } else {
        const w = current.liveWeightG ?? current.weightG;
        c.fillStyle = '#111c18';
        c.beginPath();
        c.roundRect(560, 200, 420, 270, 18);
        c.fill();
        c.fillStyle = '#9ca3af';
        fitText(c, t('disp.weight'), 590, 244, 360, 24, 500);
        c.fillStyle = '#f9fafb';
        fitText(c, w != null ? `${fmtNum(lang, w, 1)} ${unitG}` : '—', 590, 310, 360, 60, 700, 'JetBrains Mono, ui-monospace, monospace');
        c.fillStyle = '#9ca3af';
        fitText(c, t('disp.points'), 590, 372, 360, 24, 500);
        c.fillStyle = BRAND.greenGlow;
        fitText(c, current.points != null ? `+${fmtNum(lang, current.points)}` : '—', 590, 432, 360, 54, 800, 'JetBrains Mono, ui-monospace, monospace');
      }
      footer();
    } else {
      c.fillStyle = '#d1d5db';
      fitText(c, t('disp.placeItem'), 50, 250, CW - 100, 34, 500);
      c.fillStyle = '#9ca3af';
      fitText(c, t('disp.acceptedCats'), 50, 302, CW - 100, 28, 500);
      fitText(c, t('disp.rule'), 50, 346, CW - 100, 28, 500);
      footer();
    }
    texture.needsUpdate = true;
  }, [canvas, texture, lang, phase, current, stats, tk, qr, now]);

  const [x, y, z] = LAYOUT.display.center;
  const [w, h] = LAYOUT.display.size;

  return (
    <Inspectable id="display">
      <group position={[x, y, z]}>
        <mesh material={shell.paintDark} position={[0, 0, 0.005]} castShadow>
          <boxGeometry args={[w + 0.06, h + 0.06, 0.03]} />
        </mesh>
        <mesh position={[0, 0, 0.022]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.026]}>
          <planeGeometry args={[w, h]} />
          <meshPhysicalMaterial transparent opacity={0.06} roughness={0.02} clearcoat={1} color="#ffffff" />
        </mesh>
      </group>
    </Inspectable>
  );
}

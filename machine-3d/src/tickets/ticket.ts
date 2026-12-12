/**
 * Paper EcoPoints talon printed by the machine.
 *
 * No internet, no database, no app: the student takes the printed talon and exchanges it at school.
 * Each talon has a sequential number and a 6-character check code computed from its data, so a
 * school helper can see that the talon was not altered (simulation — not real security).
 * Issued talons are kept in the machine journal (this browser's localStorage).
 */
import type { Category, WasteKind } from '../config/waste';
import type { Lang } from '../i18n';
import { fmtNum, translate, wasteText } from '../i18n';
import { BRAND, drawLogoMark } from '../scene/materials';

export const MACHINE_ID = 'GW-MACHINE-001';
export const POINTS_PER_GRAM = 100;
export const VALID_DAYS = 30;
const COUNTER_KEY = 'greenway_ticket_counter';
const JOURNAL_KEY = 'greenway_ticket_journal';
const SALT = 'GreenWay-Farabi-Atyrau';

export interface Ticket {
  number: string; // GW-000123
  machine_id: string;
  item_kind: WasteKind;
  category: Exclude<Category, 'Unknown'>;
  weight_grams: number;
  ecopoints: number;
  issued_at: string; // ISO
  valid_until: string; // ISO
  check: string; // e.g. K7Q-2MX
}

let memCounter = 0;
function nextNumber(): number {
  try {
    const n = (parseInt(localStorage.getItem(COUNTER_KEY) || '0', 10) || 0) + 1;
    localStorage.setItem(COUNTER_KEY, String(n));
    return n;
  } catch {
    return ++memCounter;
  }
}

/** FNV-1a based check code over the talon data (6 chars, no confusable letters). */
export function checkCode(t: Pick<Ticket, 'number' | 'machine_id' | 'ecopoints' | 'issued_at'>): string {
  const s = `${t.number}|${t.machine_id}|${t.ecopoints}|${t.issued_at}|${SALT}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ s.charCodeAt(s.length - 1 - i), 0x811c9dc5) >>> 0;
  }
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  let x = h1 ^ (h2 << 7);
  for (let i = 0; i < 6; i++) {
    out += A[(x >>> 0) % A.length];
    x = Math.floor((x >>> 0) / A.length) ^ (i === 2 ? h2 : 0);
  }
  return out.slice(0, 3) + '-' + out.slice(3);
}

export function issueTicket(input: { itemKind: WasteKind; category: Exclude<Category, 'Unknown'>; weightGrams: number }): Ticket {
  const now = new Date();
  now.setMilliseconds(0);
  const base = {
    number: 'GW-' + String(nextNumber()).padStart(6, '0'),
    machine_id: MACHINE_ID,
    item_kind: input.itemKind,
    category: input.category,
    weight_grams: Math.round(input.weightGrams * 10) / 10,
    ecopoints: Math.round(input.weightGrams * POINTS_PER_GRAM),
    issued_at: now.toISOString(),
    valid_until: new Date(now.getTime() + VALID_DAYS * 86400000).toISOString(),
  };
  const t: Ticket = { ...base, check: checkCode(base) };
  try {
    const j = JSON.parse(localStorage.getItem(JOURNAL_KEY) || '[]');
    const list = Array.isArray(j) ? j : [];
    list.unshift(t);
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(list.slice(0, 500)));
  } catch {
    /* journal is optional */
  }
  return t;
}

const pad = (n: number) => String(n).padStart(2, '0');
export function fmtDate(iso: string, withTime = true) {
  const d = new Date(iso);
  const date = `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
  return withTime ? `${date}  ${pad(d.getHours())}:${pad(d.getMinutes())}` : date;
}

export const TICKET_W = 600;
export const TICKET_H = 980;

/**
 * Draws the talon (thermal-receipt style) into a canvas of TICKET_W × TICKET_H (times `scale`).
 * The same drawing is used for the 3D paper, the on-screen preview, printing and the PNG download.
 */
export function drawTicket(canvas: HTMLCanvasElement, t: Ticket, lang: Lang, scale = 1) {
  canvas.width = TICKET_W * scale;
  canvas.height = TICKET_H * scale;
  const c = canvas.getContext('2d')!;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  const tr = (k: Parameters<typeof translate>[1], p?: Parameters<typeof translate>[2]) => translate(lang, k, p);
  const W = TICKET_W;
  const unitG = lang === 'en' ? 'g' : 'г';
  const mono = 'JetBrains Mono, ui-monospace, Menlo, Consolas, monospace';
  const sans = 'Inter, system-ui, Arial, sans-serif';

  // paper with zig-zag (torn) top and bottom edges
  c.clearRect(0, 0, W, TICKET_H);
  c.fillStyle = '#fbfaf5';
  c.beginPath();
  const z = 14;
  c.moveTo(0, z);
  for (let x = 0; x <= W; x += z * 2) {
    c.lineTo(x + z, 0);
    c.lineTo(Math.min(W, x + z * 2), z);
  }
  c.lineTo(W, TICKET_H - z);
  for (let x = W; x >= 0; x -= z * 2) {
    c.lineTo(x - z, TICKET_H);
    c.lineTo(Math.max(0, x - z * 2), TICKET_H - z);
  }
  c.closePath();
  c.fill();

  const ink = '#1f2421';
  const soft = '#5b625e';
  const center = (txt: string, y: number, font: string, color = ink) => {
    c.font = font;
    c.fillStyle = color;
    c.textAlign = 'center';
    let size = parseInt(font.match(/(\d+)px/)?.[1] || '20', 10);
    while (c.measureText(txt).width > W - 60 && size > 10) {
      size--;
      c.font = font.replace(/\d+px/, size + 'px');
    }
    c.fillText(txt, W / 2, y);
  };
  const row = (k: string, v: string, y: number, vColor = ink) => {
    c.textAlign = 'left';
    c.font = `500 24px ${sans}`;
    c.fillStyle = soft;
    c.fillText(k, 40, y);
    c.textAlign = 'right';
    c.font = `700 24px ${mono}`;
    c.fillStyle = vColor;
    let size = 24;
    while (c.measureText(v).width > W - 80 - c.measureText(k).width - 20 && size > 12) {
      size--;
      c.font = `700 ${size}px ${mono}`;
    }
    c.fillText(v, W - 40, y);
  };
  const dashed = (y: number) => {
    c.strokeStyle = '#b9bdb7';
    c.lineWidth = 2;
    c.setLineDash([10, 8]);
    c.beginPath();
    c.moveTo(30, y);
    c.lineTo(W - 30, y);
    c.stroke();
    c.setLineDash([]);
  };

  // header
  drawLogoMark(c, W / 2, 78, 34, BRAND.green);
  c.textAlign = 'center';
  c.font = `900 44px ${sans}`;
  const g = 'GREEN ';
  const gw = c.measureText(g).width;
  const ww = c.measureText('WAY').width;
  c.textAlign = 'left';
  c.fillStyle = ink;
  c.fillText(g, W / 2 - (gw + ww) / 2, 160);
  c.fillStyle = '#15803d';
  c.fillText('WAY', W / 2 - (gw + ww) / 2 + gw, 160);
  center(tr('tk.title'), 202, `800 30px ${sans}`);
  center(t.number, 244, `700 28px ${mono}`, soft);
  dashed(272);

  // details
  row(tr('tk.date'), fmtDate(t.issued_at), 316);
  row(tr('tk.machine'), t.machine_id, 356);
  row(tr('tk.item'), wasteText(lang)[t.item_kind].label, 396);
  row(tr('tk.category'), translate(lang, `cat.${t.category}`), 436, t.category === 'Plastic' ? '#0369a1' : t.category === 'Paper' ? '#b45309' : '#475569');
  row(tr('tk.weight'), `${fmtNum(lang, t.weight_grams, 1)} ${unitG}`, 476);
  dashed(504);

  // points block
  center(tr('tk.points'), 552, `700 24px ${sans}`, soft);
  c.fillStyle = '#e8f6ec';
  c.beginPath();
  c.roundRect(40, 570, W - 80, 120, 16);
  c.fill();
  center(`+${fmtNum(lang, t.ecopoints)}`, 658, `900 76px ${mono}`, '#15803d');
  center(tr('tk.rule'), 726, `500 20px ${sans}`, soft);
  dashed(752);

  // check code + validity
  row(tr('tk.check'), t.check, 796);
  row(tr('tk.validUntil'), fmtDate(t.valid_until, false), 836);
  center(tr('tk.exchange'), 884, `700 22px ${sans}`);
  center(tr('tk.sim'), 924, `500 17px ${sans}`, '#9a3412');
}

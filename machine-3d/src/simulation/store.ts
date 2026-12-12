import { create } from 'zustand';
import type { ViewId } from '../config/cameraViews';
import type { ComponentId } from '../config/components';
import type { BinId } from '../config/layout';
import type { Category, WasteKind } from '../config/waste';
import type { Lang, StringKey } from '../i18n/strings';
import type { Params } from '../i18n';
import type { Ticket } from '../tickets/ticket';
import type { MachineTx } from '../online/greenwayApi';
import { currentSession } from '../online/greenwayApi';

export type QrState = MachineTx & { link: string; status: 'pending' | 'claimed' | 'expired' };

export type MachinePhase =
  | 'idle'
  | 'intake'
  | 'scanning'
  | 'classified'
  | 'weighing'
  | 'conveying'
  | 'sorting'
  | 'complete'
  | 'rejecting';

/** Ordered pipeline steps shown in the UI (labels: `pipe.<phase>`). */
export const PIPELINE: MachinePhase[] = ['intake', 'scanning', 'classified', 'weighing', 'conveying', 'sorting', 'complete'];

export const phaseKey = (p: MachinePhase) => `phase.${p}` as StringKey;

export interface CurrentItem {
  kind: WasteKind;
  category: Category | null;
  confidence: number | null;
  weightG: number | null;
  /** Live (settling) scale value while weighing. */
  liveWeightG: number | null;
  points: number | null;
}

export interface BinStats {
  count: number;
  weightG: number;
}

export interface Stats {
  accepted: number;
  rejected: number;
  totalWeightG: number;
  ecoPoints: number;
  bins: Record<BinId, BinStats>;
}

/** Log entries are stored as translation keys so they re-render in the active language. */
export interface LogEntry {
  id: number;
  time: number;
  key: StringKey;
  params?: Params;
  tone: 'info' | 'ok' | 'warn';
}

const emptyStats = (): Stats => ({
  accepted: 0,
  rejected: 0,
  totalWeightG: 0,
  ecoPoints: 0,
  bins: { plastic: { count: 0, weightG: 0 }, paper: { count: 0, weightG: 0 }, metal: { count: 0, weightG: 0 } },
});

const LANG_KEY = 'greenway_machine_lang';
function initialLang(): Lang {
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (v === 'ru' || v === 'kk' || v === 'en') return v;
  } catch {
    /* ignore */
  }
  return 'ru';
}

interface SimState {
  lang: Lang;
  selectedWaste: WasteKind;
  view: ViewId;
  viewNonce: number;
  xray: boolean;
  selectedComponent: ComponentId | null;
  hoveredComponent: ComponentId | null;
  speed: number;
  failureChance: number;
  autoFocus: boolean;

  phase: MachinePhase;
  current: CurrentItem | null;
  /** Paper talon printed for the current item (null until weighing finishes, or for Unknown). */
  ticket: Ticket | null;
  /** Talon preview dialog open. */
  ticketOpen: boolean;
  /** Talons printed in this session. */
  ticketsPrinted: number;
  /** Email of the administrator account the machine is signed in with (null = offline / talon mode). */
  online: string | null;
  /** QR transaction created in the shared database for the current item. */
  qr: QrState | null;
  conveyorOn: boolean;
  scanning: boolean;
  gateTarget: BinId | null;
  stats: Stats;
  log: LogEntry[];
  runId: number;

  setLang: (l: Lang) => void;
  setSelectedWaste: (k: WasteKind) => void;
  setView: (v: ViewId) => void;
  setXray: (on: boolean) => void;
  selectComponent: (id: ComponentId | null) => void;
  hoverComponent: (id: ComponentId | null) => void;
  setSpeed: (s: number) => void;
  setFailureChance: (p: number) => void;
  setAutoFocus: (on: boolean) => void;
  insertWaste: () => void;
  setPhase: (p: MachinePhase) => void;
  patchCurrent: (p: Partial<CurrentItem>) => void;
  setTicket: (t: Ticket | null) => void;
  setTicketOpen: (on: boolean) => void;
  setOnline: (email: string | null) => void;
  setQr: (q: QrState | null) => void;
  setConveyor: (on: boolean) => void;
  setScanning: (on: boolean) => void;
  setGateTarget: (b: BinId | null) => void;
  recordAccepted: (bin: BinId, weightG: number, points: number) => void;
  recordRejected: () => void;
  addLog: (key: StringKey, params?: Params, tone?: LogEntry['tone']) => void;
  resetStats: () => void;
}

let logId = 0;

export const isBusy = (p: MachinePhase) => p !== 'idle';

export const useSim = create<SimState>((set, get) => ({
  lang: initialLang(),
  selectedWaste: 'plasticBottle',
  view: 'orbit',
  viewNonce: 0,
  xray: false,
  selectedComponent: null,
  hoveredComponent: null,
  speed: 1,
  failureChance: 0,
  autoFocus: true,

  phase: 'idle',
  current: null,
  ticket: null,
  ticketOpen: false,
  ticketsPrinted: 0,
  online: currentSession()?.email ?? null,
  qr: null,
  conveyorOn: false,
  scanning: false,
  gateTarget: null,
  stats: emptyStats(),
  log: [{ id: logId++, time: Date.now(), key: 'log.started', tone: 'info' }],
  runId: 0,

  setLang: (lang) => {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = lang;
    set({ lang });
  },
  setSelectedWaste: (k) => set({ selectedWaste: k }),
  setView: (v) => set((s) => ({ view: v, viewNonce: s.viewNonce + 1, xray: v === 'internal' ? true : s.xray })),
  setXray: (on) => set({ xray: on }),
  selectComponent: (id) => set({ selectedComponent: id }),
  hoverComponent: (id) => set({ hoveredComponent: id }),
  setSpeed: (speed) => set({ speed }),
  setFailureChance: (failureChance) => set({ failureChance }),
  setAutoFocus: (autoFocus) => set({ autoFocus }),

  insertWaste: () => {
    if (isBusy(get().phase)) return;
    set((s) => ({
      runId: s.runId + 1,
      phase: 'intake',
      ticket: null, ticketOpen: false, qr: null,
      selectedComponent: null,
      ...(s.autoFocus ? { xray: true, view: 'internal' as const, viewNonce: s.viewNonce + 1 } : {}),
      current: { kind: s.selectedWaste, category: null, confidence: null, weightG: null, liveWeightG: null, points: null },
    }));
  },
  setPhase: (phase) => set({ phase }),
  patchCurrent: (p) => set((s) => (s.current ? { current: { ...s.current, ...p } } : {})),
  setTicket: (ticket) => set((st) => ({ ticket, ticketsPrinted: st.ticketsPrinted + (ticket ? 1 : 0) })),
  setTicketOpen: (ticketOpen) => set({ ticketOpen }),
  setOnline: (online) => set({ online }),
  setQr: (qr) => set({ qr }),
  setConveyor: (conveyorOn) => set({ conveyorOn }),
  setScanning: (scanning) => set({ scanning }),
  setGateTarget: (gateTarget) => set({ gateTarget }),

  recordAccepted: (bin, weightG, points) =>
    set((s) => ({
      stats: {
        ...s.stats,
        accepted: s.stats.accepted + 1,
        totalWeightG: Math.round((s.stats.totalWeightG + weightG) * 10) / 10,
        ecoPoints: s.stats.ecoPoints + points,
        bins: {
          ...s.stats.bins,
          [bin]: { count: s.stats.bins[bin].count + 1, weightG: Math.round((s.stats.bins[bin].weightG + weightG) * 10) / 10 },
        },
      },
    })),
  recordRejected: () => set((s) => ({ stats: { ...s.stats, rejected: s.stats.rejected + 1 } })),

  addLog: (key, params, tone = 'info') =>
    set((s) => ({ log: [{ id: logId++, time: Date.now(), key, params, tone }, ...s.log].slice(0, 50) })),

  resetStats: () => {
    if (isBusy(get().phase)) return;
    set({ stats: emptyStats(), current: null, ticket: null, ticketOpen: false, qr: null });
    get().addLog('log.reset');
  },
}));

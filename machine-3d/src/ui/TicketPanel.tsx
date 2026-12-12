import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmtNum, useT } from '../i18n';
import { useSim } from '../simulation/store';
import { drawTicket, type Ticket } from '../tickets/ticket';
import type { Lang } from '../i18n';
import { qrDataUrl } from '../online/qr';
import type { QrState } from '../simulation/store';

/** Renders the talon to a PNG data URL (same drawing as the 3D paper). */
function useTicketImage(ticket: Ticket | null, lang: Lang, scale = 1.5) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!ticket) return setUrl(null);
    const c = document.createElement('canvas');
    drawTicket(c, ticket, lang, scale);
    setUrl(c.toDataURL('image/png'));
  }, [ticket, lang, scale]);
  return url;
}

type Saver = { save(r: { filename: string; data: Blob }): Promise<unknown> };

/** Inside the published Claude page files are saved through its `downloads` capability. */
function claudeDownloads(): Promise<Saver | null> {
  const c = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
  if (!c || typeof c.use !== 'function') return Promise.resolve(null);
  return Promise.race([
    c.use('downloads').then((d) => (d as Saver) || null).catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), 4000)),
  ]);
}

async function download(url: string, ticket: Ticket) {
  const filename = `Green-Way-talon-${ticket.number}.png`;
  const saver = await claudeDownloads();
  if (saver) {
    try {
      const blob = await (await fetch(url)).blob();
      await saver.save({ filename, data: blob });
    } catch {
      /* declined or unavailable */
    }
    return;
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function printTalon(url: string) {
  const host = document.getElementById('print-area');
  if (!host) return;
  host.innerHTML = '';
  const img = document.createElement('img');
  img.src = url;
  img.alt = 'Green Way talon';
  host.appendChild(img);
  const go = () => {
    try {
      window.print();
    } catch {
      /* printing blocked in this viewer — the picture can still be saved */
    }
  };
  if (img.complete) go();
  else img.onload = go;
}

function Actions({ url, ticket, big }: { url: string; ticket: Ticket; big?: boolean }) {
  const t = useT();
  const cls = big ? 'btn px-3 py-1.5 text-sm' : 'btn px-2.5 py-1 text-[11px]';
  return (
    <div className="flex flex-wrap justify-center gap-1.5">
      <button className={cls} onClick={() => printTalon(url)}>
        🖨 {t('tk.print')}
      </button>
      <button className={cls} onClick={() => download(url, ticket)}>
        ⬇ {t('tk.download')}
      </button>
    </div>
  );
}

/** Large talon view with print / save. */
function TicketDialog({ url, ticket }: { url: string; ticket: Ticket }) {
  const t = useT();
  const setOpen = useSim((s) => s.setTicketOpen);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-3 backdrop-blur-sm" onClick={() => setOpen(false)}>
      <div className="flex max-h-full flex-col items-center gap-3" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('tk.title')}>
        <img src={url} alt={`${t('tk.title')} ${ticket.number}`} className="max-h-[75vh] w-auto max-w-full rounded drop-shadow-2xl" />
        <p className="max-w-sm text-center text-xs text-graphite-300">{t('tk.howTo')}</p>
        <div className="flex flex-wrap justify-center gap-1.5">
          <Actions url={url} ticket={ticket} big />
          <button className="btn px-3 py-1.5 text-sm" onClick={() => setOpen(false)}>
            {t('tk.close')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function useNow(on: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [on]);
  return now;
}
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const QR_COLOR: Record<QrState['status'], string> = { pending: '#fbbf24', claimed: '#4ade80', expired: '#9ca3af' };

/** QR transaction from the shared database. */
function QrView({ q }: { q: QrState }) {
  const t = useT();
  const lang = useSim((s) => s.lang);
  const now = useNow(q.status === 'pending');
  const [img, setImg] = useState('');
  useEffect(() => setImg(qrDataUrl(q.link)), [q.link]);
  const col = QR_COLOR[q.status];
  const unitG = lang === 'en' ? 'g' : 'г';
  return (
    <>
      <div className="flex gap-3">
        <div className={`shrink-0 rounded-lg bg-white p-1 ${q.status !== 'pending' ? 'opacity-30' : ''}`}>{img && <img src={img} alt={q.code} className="h-36 w-36" />}</div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] uppercase tracking-wider text-graphite-400">{t('qr.code')}</div>
          <div className="font-mono text-xl font-extrabold tracking-wider text-white">{q.code}</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-gw-400">+{fmtNum(lang, q.points)}</div>
          <div className="text-[11px] text-graphite-400">
            {t(`cat.${q.cat === 'plastic' ? 'Plastic' : q.cat === 'paper' ? 'Paper' : 'Metal'}` as const)} · {fmtNum(lang, q.grams)} {unitG}
          </div>
          <div className="text-[10px] text-graphite-500">{t('qr.serverNote')}</div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2" style={{ borderColor: col + '80', background: col + '14' }}>
        <span className="flex items-center gap-2 text-sm font-bold" style={{ color: col }}>
          <span className={`h-2 w-2 rounded-full ${q.status === 'pending' ? 'animate-pulse' : ''}`} style={{ background: col }} />
          {t(q.status === 'pending' ? 'qr.pending' : q.status === 'claimed' ? 'qr.claimed' : 'qr.expired')}
        </span>
        {q.status === 'pending' && (
          <span className="font-mono text-xs text-graphite-300">
            {t('qr.left')} {mmss(Date.parse(q.expires_at) - now)}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-[10px] leading-snug text-graphite-500">{t('qr.hint')}</p>
      <a href={q.link} target="_blank" rel="noopener" className="mt-1 block truncate text-[10px] text-sky-300 underline">
        {q.link}
      </a>
    </>
  );
}

/** Right-hand panel: the QR transaction (online) or the paper talon (offline) for the current item. */
export function TicketPanel() {
  const t = useT();
  const lang = useSim((s) => s.lang);
  const ticket = useSim((s) => s.ticket);
  const open = useSim((s) => s.ticketOpen);
  const setOpen = useSim((s) => s.setTicketOpen);
  const printed = useSim((s) => s.ticketsPrinted);
  const current = useSim((s) => s.current);
  const phase = useSim((s) => s.phase);
  const url = useTicketImage(ticket, lang);
  const qr = useSim((s) => s.qr);

  let body;
  if (qr) {
    body = <QrView q={qr} />;
  } else if (ticket && url) {
    body = (
      <>
        <div className="flex gap-3">
          <button onClick={() => setOpen(true)} title={t('tk.open')} className="shrink-0 rounded bg-[#fbfaf5] p-0.5 transition hover:scale-[1.03]">
            <img src={url} alt={`${t('tk.title')} ${ticket.number}`} className="h-40 w-auto" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-gw-300">{t('tk.title')}</div>
            <div className="font-mono text-sm text-graphite-300">{ticket.number}</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-gw-400">+{fmtNum(lang, ticket.ecopoints)}</div>
            <div className="text-[11px] text-graphite-400">
              {t('tk.check')}: <span className="font-mono text-graphite-200">{ticket.check}</span>
            </div>
            <p className="mt-2 rounded-lg border border-gw-600/40 bg-gw-900/20 px-2 py-1.5 text-[11px] font-semibold leading-snug text-gw-300">↓ {t('tk.take')}</p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
          <button className="btn border-gw-600/60 px-2.5 py-1 text-[11px] text-gw-300" onClick={() => setOpen(true)}>
            {t('tk.open')}
          </button>
          <Actions url={url} ticket={ticket} />
        </div>
        <p className="mt-2 text-[10px] leading-snug text-graphite-500">{t('tk.howTo')}</p>
      </>
    );
  } else if (current?.category === 'Unknown') {
    body = <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">{t('tk.unknown')}</p>;
  } else if (current && phase !== 'idle') {
    body = <p className="text-xs text-graphite-400">{t('tk.waiting')}</p>;
  } else {
    body = <p className="text-xs leading-relaxed text-graphite-400">{t('tk.none')}</p>;
  }

  return (
    <section className="panel p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="panel-title">{qr ? t('qr.panelTitle') : t('tk.panelTitle')}</h2>
        {printed > 0 && (
          <span className="shrink-0 text-[10px] text-graphite-500">
            {t('tk.printed')}: <span className="font-mono text-graphite-300">{printed}</span>
          </span>
        )}
      </div>
      {body}
      {open && ticket && url && <TicketDialog url={url} ticket={ticket} />}
    </section>
  );
}

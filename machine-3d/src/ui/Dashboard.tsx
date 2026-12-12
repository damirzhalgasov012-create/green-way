import { CATEGORY_COLOR, CONFIDENCE_THRESHOLD } from '../config/waste';
import { fmtNum, useT, wasteText, type StringKey } from '../i18n';
import { PIPELINE, isBusy, phaseKey, useSim } from '../simulation/store';

function Stat({ label, value, unit, accent, sim }: { label: string; value: string; unit?: string; accent?: string; sim?: string }) {
  return (
    <div className="rounded-lg border border-graphite-700/70 bg-graphite-850 px-2.5 py-2">
      <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-graphite-400">
        <span className="truncate">{label}</span>
        {sim && <span className="sim-badge ml-auto">{sim}</span>}
      </div>
      <div className="mt-0.5 font-mono text-lg font-semibold leading-tight" style={{ color: accent ?? '#f3f4f6' }}>
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-graphite-400">{unit}</span>}
      </div>
    </div>
  );
}

function Pipeline() {
  const t = useT();
  const phase = useSim((s) => s.phase);
  const rejected = phase === 'rejecting';
  const idx = rejected ? PIPELINE.indexOf('classified') : PIPELINE.indexOf(phase);
  return (
    <ol className="grid grid-cols-7 gap-1">
      {PIPELINE.map((p, i) => {
        const done = idx > i || (phase === 'complete' && i === PIPELINE.length - 1);
        const now = idx === i && phase !== 'complete';
        const fail = rejected && i === idx;
        const label = t(`pipe.${p}` as StringKey);
        return (
          <li key={p} className="flex min-w-0 flex-col items-center gap-1" title={label}>
            <span className={`h-1.5 w-full rounded-full transition-colors ${fail ? 'bg-red-500' : done ? 'bg-gw-500' : now ? 'animate-pulse bg-gw-400' : 'bg-graphite-700'}`} />
            <span className={`w-full truncate text-center text-[9px] leading-tight ${now || fail ? 'text-white' : 'text-graphite-500'}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Live simulation dashboard. */
export function Dashboard() {
  const t = useT();
  const lang = useSim((s) => s.lang);
  const phase = useSim((s) => s.phase);
  const current = useSim((s) => s.current);
  const stats = useSim((s) => s.stats);
  const resetStats = useSim((s) => s.resetStats);
  const busy = isBusy(phase);

  const label = current ? wasteText(lang)[current.kind].label : null;
  const cat = current?.category ?? null;
  const weight = current?.liveWeightG ?? current?.weightG ?? null;
  const conf = current?.confidence ?? null;
  const g = (n: number) => fmtNum(lang, n, 1);
  const unitG = lang === 'en' ? 'g' : 'г';

  return (
    <section className="panel p-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="panel-title">{t('dash.title')}</h2>
        <span className="flex items-center gap-1.5 text-[10px] text-graphite-400">
          <span className={`h-2 w-2 rounded-full ${busy ? (phase === 'rejecting' ? 'bg-red-500' : 'animate-pulse bg-gw-400') : 'bg-graphite-500'}`} />
          {busy ? t('dash.running') : t('dash.idle')}
        </span>
      </div>

      <div className="mb-2 rounded-lg border border-graphite-700/70 bg-graphite-950/60 px-3 py-2">
        <div className="text-[10px] uppercase tracking-wider text-graphite-400">{t('dash.status')}</div>
        <div className={`text-sm font-semibold ${phase === 'rejecting' ? 'text-red-400' : phase === 'complete' ? 'text-gw-400' : 'text-white'}`}>{t(phaseKey(phase))}</div>
        <div className="mt-2">
          <Pipeline />
        </div>
      </div>

      <div className="mb-2 rounded-lg border border-graphite-700/70 bg-graphite-850 px-3 py-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[10px] uppercase tracking-wider text-graphite-400">{t('dash.current')}</span>
          <span className="text-right text-xs text-white">{label ?? '—'}</span>
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="text-[10px] uppercase tracking-wider text-graphite-400">{t('dash.detected')}</span>
          <span className="text-right text-sm font-bold" style={{ color: cat ? CATEGORY_COLOR[cat] : '#6b7280' }}>
            {cat ? t(`cat.${cat}`) : phase === 'scanning' ? t('dash.scanning') : '—'}
          </span>
        </div>
        <div className="mt-1.5">
          <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-graphite-400">
            <span>
              {t('dash.confidence')} <span className="sim-badge ml-1">{t('badge.simulated')}</span>
            </span>
            <span className="font-mono text-xs normal-case text-graphite-300">{conf != null ? `${fmtNum(lang, conf * 100, 1)}%` : '—'}</span>
          </div>
          <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-graphite-700">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(conf ?? 0) * 100}%`, background: cat ? CATEGORY_COLOR[cat] : '#4b5563' }} />
            <div className="absolute top-0 h-full w-px bg-white/60" style={{ left: `${CONFIDENCE_THRESHOLD * 100}%` }} />
          </div>
          <div className="mt-0.5 text-right text-[9px] text-graphite-500">{t('dash.threshold', { pct: CONFIDENCE_THRESHOLD * 100 })}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <Stat label={t('dash.weight')} value={weight != null ? g(weight) : '—'} unit={unitG} sim={t('badge.sim')} />
        <Stat label={t('dash.itemPoints')} value={current?.points != null ? `+${fmtNum(lang, current.points)}` : '—'} accent="#4ade80" />
        <Stat label={t('dash.accepted')} value={fmtNum(lang, stats.accepted)} />
        <Stat label={t('dash.rejected')} value={fmtNum(lang, stats.rejected)} accent={stats.rejected ? '#f87171' : undefined} />
        <Stat label={t('dash.totalWeight')} value={g(stats.totalWeightG)} unit={unitG} sim={t('badge.sim')} />
        <Stat label={t('dash.ecoTotal')} value={fmtNum(lang, stats.ecoPoints)} accent="#4ade80" />
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {(['Plastic', 'Paper', 'Metal'] as const).map((c) => {
          const b = c.toLowerCase() as 'plastic' | 'paper' | 'metal';
          return (
            <div key={b} className="min-w-0 rounded-lg border border-graphite-700/70 bg-graphite-850 px-2 py-1.5">
              <div className="flex items-center gap-1 truncate text-[10px] font-semibold uppercase tracking-wider" style={{ color: CATEGORY_COLOR[c] }}>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: CATEGORY_COLOR[c] }} />
                {t(`cat.${c}`)}
              </div>
              <div className="font-mono text-sm text-white">{stats.bins[b].count}</div>
              <div className="font-mono text-[10px] text-graphite-400">
                {g(stats.bins[b].weightG)} {unitG}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-graphite-500">
        <span>{t('dash.rule')}</span>
        <button className="btn shrink-0 px-2 py-0.5 text-[10px]" onClick={resetStats} disabled={busy}>
          {t('dash.reset')}
        </button>
      </div>
    </section>
  );
}

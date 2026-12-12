import { CATEGORY_COLOR, WASTE_ITEMS } from '../config/waste';
import { isBusy, useSim } from '../simulation/store';
import { useT, wasteText } from '../i18n';
import { WasteIcon } from './icons';
import { revealViewportOnMobile } from './mobile';

/** Waste selection + Insert button + simulation options. */
export function WastePanel() {
  const t = useT();
  const lang = useSim((s) => s.lang);
  const texts = wasteText(lang);
  const selected = useSim((s) => s.selectedWaste);
  const setSelected = useSim((s) => s.setSelectedWaste);
  const insert = useSim((s) => s.insertWaste);
  const phase = useSim((s) => s.phase);
  const speed = useSim((s) => s.speed);
  const setSpeed = useSim((s) => s.setSpeed);
  const failure = useSim((s) => s.failureChance);
  const autoFocus = useSim((s) => s.autoFocus);
  const setAutoFocus = useSim((s) => s.setAutoFocus);
  const setFailure = useSim((s) => s.setFailureChance);
  const busy = isBusy(phase);

  return (
    <section className="panel p-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="panel-title">{t('waste.title')}</h2>
        <span className="sim-badge">{t('badge.simulated')}</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-2">
        {WASTE_ITEMS.map((w) => {
          const active = w.kind === selected;
          return (
            <button
              key={w.kind}
              disabled={busy}
              onClick={() => setSelected(w.kind)}
              title={texts[w.kind].description}
              className={`group flex flex-col items-center gap-1 rounded-lg border px-1.5 py-2 text-center transition disabled:cursor-not-allowed disabled:opacity-50 ${
                active ? 'border-gw-500/70 bg-gw-600/15 text-white' : 'border-graphite-700 bg-graphite-850 text-graphite-300 hover:border-graphite-500'
              }`}
            >
              <WasteIcon kind={w.kind} className={`h-7 w-7 ${active ? 'text-gw-400' : 'text-graphite-400 group-hover:text-graphite-300'}`} />
              <span className="text-[11px] font-medium leading-tight">{texts[w.kind].label}</span>
              <span className="text-[9px] font-semibold uppercase tracking-wider" style={{ color: CATEGORY_COLOR[w.trueCategory] }}>
                {w.trueCategory === 'Unknown' ? t('waste.notAccepted') : t(`cat.${w.trueCategory}`)}
              </span>
            </button>
          );
        })}
      </div>

      <button
        onClick={() => {
          insert();
          revealViewportOnMobile();
        }}
        disabled={busy}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-gw-500 px-4 py-2.5 text-sm font-semibold text-graphite-950 shadow-[0_0_24px_rgba(34,197,94,0.35)] transition hover:bg-gw-400 disabled:cursor-not-allowed disabled:bg-graphite-700 disabled:text-graphite-400 disabled:shadow-none"
      >
        {busy ? (
          <>
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-graphite-400 border-t-transparent" />
            {t('waste.processing')}
          </>
        ) : (
          <>▶ {t('waste.insert')}</>
        )}
      </button>

      <div className="mt-3 space-y-2 border-t border-graphite-700/70 pt-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-graphite-400">{t('waste.speed')}</span>
          <div className="flex gap-1">
            {[0.5, 1, 2].map((v) => (
              <button key={v} className={`btn px-2 py-1 ${speed === v ? 'btn-active' : ''}`} onClick={() => setSpeed(v)}>
                {v}×
              </button>
            ))}
          </div>
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <span className="text-graphite-400">{t('waste.autoFocus')}</span>
          <input type="checkbox" checked={autoFocus} onChange={(e) => setAutoFocus(e.target.checked)} className="h-4 w-4 accent-green-500" />
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <span className="text-graphite-400">
            {t('waste.failures')} <span className="text-graphite-500">(20%)</span>
          </span>
          <input
            type="checkbox"
            checked={failure > 0}
            onChange={(e) => setFailure(e.target.checked ? 0.2 : 0)}
            className="h-4 w-4 accent-green-500"
          />
        </label>
      </div>
    </section>
  );
}

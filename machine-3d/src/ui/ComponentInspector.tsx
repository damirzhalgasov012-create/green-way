import { INSPECTABLE_ORDER } from '../config/components';
import { componentText, useT } from '../i18n';
import { useSim } from '../simulation/store';
import { revealViewportOnMobile } from './mobile';

/** Chip list of inspectable parts (alternative to clicking in 3D). */
export function ComponentList() {
  const t = useT();
  const lang = useSim((s) => s.lang);
  const selected = useSim((s) => s.selectedComponent);
  const select = useSim((s) => s.selectComponent);
  const hover = useSim((s) => s.hoverComponent);
  const texts = componentText(lang);
  return (
    <section className="panel p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="panel-title">{t('comp.listTitle')}</h2>
        <span className="text-right text-[10px] text-graphite-500">{t('comp.listHint')}</span>
      </div>
      <div className="flex flex-wrap gap-1">
        {INSPECTABLE_ORDER.map((id) => (
          <button
            key={id}
            className={`btn px-2 py-1 text-[11px] ${selected === id ? 'btn-active' : ''}`}
            onClick={() => {
              select(selected === id ? null : id);
              revealViewportOnMobile();
            }}
            onMouseEnter={() => hover(id)}
            onMouseLeave={() => hover(null)}
          >
            {texts[id].name}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Information card for the selected component. */
export function ComponentInfoPanel() {
  const t = useT();
  const lang = useSim((s) => s.lang);
  const id = useSim((s) => s.selectedComponent);
  const select = useSim((s) => s.selectComponent);
  if (!id) return null;
  const c = componentText(lang)[id];
  return (
    <section className="panel w-full max-w-md p-4" role="dialog" aria-label={c.name}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gw-400">{t('comp.label')}</div>
          <h3 className="text-base font-semibold text-white">{c.name}</h3>
          <div className="text-xs text-graphite-400">{c.subtitle}</div>
        </div>
        <button className="btn h-7 w-7 p-0 text-base" onClick={() => select(null)} aria-label={t('comp.close')}>
          ×
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-graphite-300">{c.purpose}</p>
      <ul className="mt-2 space-y-1 text-xs leading-relaxed text-graphite-400">
        {c.details.map((d) => (
          <li key={d} className="flex gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gw-500" />
            {d}
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[11px] leading-relaxed text-amber-300/90">
        <span className="font-semibold">{t('comp.inSim')}</span>
        {c.simulation}
      </div>
    </section>
  );
}

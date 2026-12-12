import { VIEW_ORDER } from '../config/cameraViews';
import { useT, type StringKey } from '../i18n';
import { useSim } from '../simulation/store';

const ICONS: Record<string, string> = { orbit: '⟳', front: '▣', side: '◧', top: '⊡', internal: '⌖' };

/** Camera preset buttons + X-ray toggle, floating over the 3D view. */
export function ViewControls() {
  const t = useT();
  const view = useSim((s) => s.view);
  const setView = useSim((s) => s.setView);
  const xray = useSim((s) => s.xray);
  const setXray = useSim((s) => s.setXray);

  return (
    <div className="panel flex flex-wrap items-center gap-1 p-1.5">
      {VIEW_ORDER.map((id) => (
        <button key={id} className={`btn px-2.5 ${view === id ? 'btn-active' : ''}`} onClick={() => setView(id)} title={t(`view.${id}` as StringKey)}>
          <span className="text-sm leading-none">{ICONS[id]}</span>
          <span className="hidden sm:inline lg:hidden xl:inline">{t(`view.${id}` as StringKey)}</span>
        </button>
      ))}
      <span className="mx-1 hidden h-5 w-px bg-graphite-700 sm:block" />
      <button className={`btn px-2.5 ${xray ? 'btn-active' : ''}`} onClick={() => setXray(!xray)} title={t('view.xrayTip')}>
        <span className="text-sm leading-none">◍</span>
        {xray ? t('view.xrayOn') : t('view.xrayOff')}
      </button>
    </div>
  );
}

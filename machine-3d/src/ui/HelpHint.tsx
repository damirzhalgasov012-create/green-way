import { useT } from '../i18n';

/** Mouse / touch control hints. */
export function HelpHint() {
  const t = useT();
  return (
    <div className="pointer-events-none rounded-lg border border-graphite-700/60 bg-graphite-900/70 px-3 py-1.5 text-center text-[10.5px] text-graphite-400 backdrop-blur">
      <span className="hidden sm:inline">{t('help.desktop')}</span>
      <span className="sm:hidden">{t('help.mobile')}</span>
    </div>
  );
}

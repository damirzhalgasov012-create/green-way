import { LANGS, LANG_LABEL, LANG_NAME, useT } from '../i18n';
import { useSim } from '../simulation/store';
import { LogoMark } from './icons';

/** Language switcher RU / KK / EN. */
export function LangSwitch() {
  const lang = useSim((s) => s.lang);
  const setLang = useSim((s) => s.setLang);
  return (
    <div className="flex rounded-lg border border-graphite-700 bg-graphite-900 p-0.5" role="group" aria-label="Language">
      {LANGS.map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          title={LANG_NAME[l]}
          aria-pressed={lang === l}
          className={`rounded-md px-2 py-1 text-[11px] font-bold transition ${lang === l ? 'bg-gw-500 text-graphite-950' : 'text-graphite-400 hover:text-white'}`}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

/** Top bar with branding, language switch, student app button and simulation disclaimer. */
export function Header() {
  const t = useT();
  return (
    <header className="flex items-center justify-between gap-2 border-b border-graphite-800 bg-graphite-950/80 px-3 py-2 backdrop-blur-md lg:px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <LogoMark className="h-8 w-8 shrink-0" />
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold tracking-wide text-white">
            GREEN <span className="text-gw-500">WAY</span>
            <span className="ml-2 hidden font-medium text-graphite-400 sm:inline">{t('app.title')}</span>
          </div>
          <div className="hidden truncate text-[11px] text-graphite-500 md:block">{t('app.subtitle')}</div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div
          className="hidden items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[10px] font-semibold text-amber-300 sm:flex xl:text-[11px]"
          title={t('app.simTooltip')}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          <span className="hidden xl:inline">{t('app.simBanner')}</span>
          <span className="xl:hidden">{t('app.simShort')}</span>
        </div>
        <LangSwitch />
      </div>
    </header>
  );
}

import { LOCALE, translate } from '../i18n';
import { useSim } from '../simulation/store';

const TONE = { info: 'text-graphite-300', ok: 'text-gw-300', warn: 'text-amber-300' };

/** Controller event log (newest first), rendered in the active language. */
export function EventLog() {
  const log = useSim((s) => s.log);
  const lang = useSim((s) => s.lang);
  return (
    <section className="panel p-3">
      <h2 className="panel-title mb-2">{translate(lang, 'log.title')}</h2>
      <ul className="scrollbar-thin max-h-36 space-y-1 overflow-y-auto pr-1 font-mono text-[10.5px] leading-snug">
        {log.map((e) => (
          <li key={e.id} className="flex gap-2">
            <span className="shrink-0 text-graphite-500">
              {new Date(e.time).toLocaleTimeString(LOCALE[lang], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
            <span className={`${TONE[e.tone]} break-words`} style={{ overflowWrap: 'anywhere' }}>
              {translate(lang, e.key, e.params)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

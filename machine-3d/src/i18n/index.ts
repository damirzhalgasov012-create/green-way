import { useCallback } from 'react';
import { useSim } from '../simulation/store';
import { COMPONENT_TEXT, WASTE_TEXT } from './content';
import { LOCALE, STRINGS, type Lang, type StringKey } from './strings';

export type { Lang, StringKey };
export { LANGS, LANG_LABEL, LANG_NAME, LOCALE } from './strings';

/** A parameter may itself be a translation key: { t: 'cat.Plastic' }. */
export type Param = string | number | { t: StringKey } | { waste: keyof (typeof WASTE_TEXT)['en'] };
export type Params = Record<string, Param>;

export function translate(lang: Lang, key: StringKey, params?: Params): string {
  let s: string = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      let val: string;
      if (typeof v === 'object') val = 't' in v ? translate(lang, v.t) : WASTE_TEXT[lang][v.waste].label;
      else if (typeof v === 'number') val = v.toLocaleString(LOCALE[lang]);
      else val = v;
      s = s.split(`{${k}}`).join(val);
    }
  }
  return s;
}

/** Hook: returns a translator bound to the current language. */
export function useT() {
  const lang = useSim((s) => s.lang);
  return useCallback((key: StringKey, params?: Params) => translate(lang, key, params), [lang]);
}

export const useLang = () => useSim((s) => s.lang);
export const wasteText = (lang: Lang) => WASTE_TEXT[lang];
export const componentText = (lang: Lang) => COMPONENT_TEXT[lang];

/** Locale-aware number formatting. */
export const fmtNum = (lang: Lang, n: number, digits?: number) =>
  n.toLocaleString(LOCALE[lang], digits != null ? { minimumFractionDigits: digits, maximumFractionDigits: digits } : undefined);

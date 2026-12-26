import { useSyncExternalStore } from 'react';
import vi, { type TranslationSchema } from './locales/vi';
import en from './locales/en';
import ja from './locales/ja';
import ko from './locales/ko';
import zhCN from './locales/zh-CN';
import zhTW from './locales/zh-TW';
import th from './locales/th';
import id from './locales/id';
import es from './locales/es';
import fr from './locales/fr';
import de from './locales/de';
import ptBR from './locales/pt-BR';
import { detectGeo, detectSync, LANG_KEY, type Detection, type Lang } from './detectLocale';

export type TKey = keyof TranslationSchema;

const TABLES: Record<Lang, TranslationSchema> = {
  vi, en, ja, ko, 'zh-CN': zhCN, 'zh-TW': zhTW, th, id, es, fr, de, 'pt-BR': ptBR,
};

let current: Detection = { lang: 'en', country: null, source: 'default' };
const listeners = new Set<() => void>();
let request = 0;

function apply(d: Detection) {
  current = d;
  document.documentElement.lang = d.lang;
  document.title = TABLES[d.lang]['app.name'];
  listeners.forEach((l) => l());
}

function refineByGeo() {
  const mine = ++request;
  void detectGeo().then((geo) => {
    if (!geo || mine !== request) return;
    // lựa chọn tay hoặc ?lang= thắng vị trí; chỉ cập nhật vùng hiển thị
    const explicit = current.source === 'storage' || current.source === 'query';
    apply(explicit ? { ...current, country: geo.country } : geo);
  });
}

export function initI18n() {
  apply(detectSync());
  refineByGeo();
}

export function setLang(lang: Lang) {
  request++;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* bỏ qua */
  }
  apply({ ...current, lang, source: 'storage' });
}

export function setAutoLang() {
  try {
    localStorage.removeItem(LANG_KEY);
  } catch {
    /* bỏ qua */
  }
  apply(detectSync(true));
  refineByGeo();
}

export function t(key: TKey, vars?: Record<string, string | number>): string {
  let s: string = TABLES[current.lang][key] ?? TABLES.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      s = s.split(`{${k}}`).join(typeof v === 'number' ? formatNumber(v) : v);
    }
  }
  return s;
}

export const formatNumber = (n: number) => new Intl.NumberFormat(current.lang).format(n);

export function regionName(code: string | null): string {
  if (!code) return t('lang.unknown');
  try {
    return new Intl.DisplayNames([current.lang], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function useI18n() {
  const detection = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
  return { t, lang: detection.lang, country: detection.country, source: detection.source, formatNumber };
}

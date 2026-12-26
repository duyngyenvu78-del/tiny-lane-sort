// Thứ tự: localStorage -> ?lang= -> /api/geo -> múi giờ -> navigator.languages -> 'en'
export const LANGS = ['vi', 'en', 'ja', 'ko', 'zh-CN', 'zh-TW', 'th', 'id', 'es', 'fr', 'de', 'pt-BR'] as const;
export type Lang = (typeof LANGS)[number];

export const NATIVE_NAMES: Record<Lang, string> = {
  vi: 'Tiếng Việt', en: 'English', ja: '日本語', ko: '한국어', 'zh-CN': '简体中文', 'zh-TW': '繁體中文',
  th: 'ไทย', id: 'Bahasa Indonesia', es: 'Español', fr: 'Français', de: 'Deutsch', 'pt-BR': 'Português (Brasil)',
};

export const LANG_KEY = 'tls.lang';

export interface Detection {
  lang: Lang;
  country: string | null;
  source: 'storage' | 'query' | 'geo' | 'timezone' | 'navigator' | 'default';
}

/** Chuẩn hoá thẻ BCP-47 bất kỳ về một trong 12 ngôn ngữ. */
export function matchLang(tag: string | null | undefined): Lang | null {
  if (!tag) return null;
  const t = tag.toLowerCase();
  if (t.startsWith('zh')) return /hant|-tw|-hk|-mo/.test(t) ? 'zh-TW' : 'zh-CN';
  if (t.startsWith('pt')) return 'pt-BR';
  if (t === 'in' || t.startsWith('in-')) return 'id';
  return LANGS.find((l) => l.toLowerCase() === t.split('-')[0]) ?? null;
}

const TIMEZONES: Record<string, [string, Lang]> = {
  'Asia/Ho_Chi_Minh': ['VN', 'vi'], 'Asia/Saigon': ['VN', 'vi'], 'Asia/Tokyo': ['JP', 'ja'], 'Asia/Seoul': ['KR', 'ko'],
  'Asia/Shanghai': ['CN', 'zh-CN'], 'Asia/Urumqi': ['CN', 'zh-CN'], 'Asia/Taipei': ['TW', 'zh-TW'], 'Asia/Hong_Kong': ['HK', 'zh-TW'],
  'Asia/Bangkok': ['TH', 'th'], 'Asia/Jakarta': ['ID', 'id'], 'Asia/Makassar': ['ID', 'id'], 'Asia/Jayapura': ['ID', 'id'],
  'Europe/Madrid': ['ES', 'es'], 'America/Mexico_City': ['MX', 'es'], 'America/Bogota': ['CO', 'es'], 'America/Lima': ['PE', 'es'],
  'America/Santiago': ['CL', 'es'], 'America/Argentina/Buenos_Aires': ['AR', 'es'], 'America/Buenos_Aires': ['AR', 'es'],
  'Europe/Paris': ['FR', 'fr'], 'Europe/Berlin': ['DE', 'de'], 'Europe/Vienna': ['AT', 'de'],
  'America/Sao_Paulo': ['BR', 'pt-BR'], 'Europe/Lisbon': ['PT', 'pt-BR'],
};

function stored(): Lang | null {
  try {
    return matchLang(localStorage.getItem(LANG_KEY));
  } catch {
    return null;
  }
}

/** Phần đồng bộ (không mạng) để vẽ khung hình đầu tiên. */
export function detectSync(ignoreExplicit = false): Detection {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    /* WebView cũ */
  }
  const zone = TIMEZONES[tz];
  if (!ignoreExplicit) {
    const s = stored();
    if (s) return { lang: s, country: zone?.[0] ?? null, source: 'storage' };
    const q = matchLang(new URLSearchParams(location.search).get('lang'));
    if (q) return { lang: q, country: zone?.[0] ?? null, source: 'query' };
  }
  if (zone) return { lang: zone[1], country: zone[0], source: 'timezone' };
  for (const tag of navigator.languages ?? [navigator.language]) {
    const l = matchLang(tag);
    if (l) return { lang: l, country: null, source: 'navigator' };
  }
  return { lang: 'en', country: null, source: 'default' };
}

/** Hỏi /api/geo, không chặn giao diện, hết hạn cứng 2.5s, mọi lỗi đều bỏ qua. */
export async function detectGeo(): Promise<Detection | null> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 2500);
  try {
    const res = await fetch('/api/geo', { signal: ac.signal, cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { country?: unknown; suggestedLang?: unknown };
    const lang = typeof data.suggestedLang === 'string' ? matchLang(data.suggestedLang) : null;
    if (!lang) return null;
    return { lang, country: typeof data.country === 'string' ? data.country : null, source: 'geo' };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

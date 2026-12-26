// Vercel Serverless Function: chỉ đọc header quốc gia, không lưu gì.
interface Req {
  headers: Record<string, string | string[] | undefined>;
}
interface Res {
  setHeader(name: string, value: string): void;
  status(code: number): Res;
  json(body: unknown): void;
}

const BY_COUNTRY: Record<string, string> = {
  VN: 'vi', JP: 'ja', KR: 'ko', TH: 'th', ID: 'id', CN: 'zh-CN', SG: 'en', TW: 'zh-TW', HK: 'zh-TW', MO: 'zh-TW',
  ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', VE: 'es', EC: 'es', UY: 'es', PY: 'es', BO: 'es', DO: 'es', GT: 'es', CR: 'es', PA: 'es',
  FR: 'fr', MC: 'fr', SN: 'fr', CI: 'fr', DE: 'de', AT: 'de', LI: 'de', CH: 'de', BR: 'pt-BR', PT: 'pt-BR', AO: 'pt-BR', MZ: 'pt-BR',
  US: 'en', GB: 'en', AU: 'en', CA: 'en', NZ: 'en', IE: 'en', IN: 'en', PH: 'en', ZA: 'en',
};

export default function handler(req: Req, res: Res) {
  const raw = req.headers['x-vercel-ip-country'];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.toUpperCase();
  const country = value && /^[A-Z]{2}$/.test(value) ? value : null;
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).json({ country, suggestedLang: country ? (BY_COUNTRY[country] ?? 'en') : null });
}

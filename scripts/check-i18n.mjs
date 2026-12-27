// Đối chiếu 12 file ngôn ngữ: đủ khóa, đúng {biến}, không rỗng, không chép nguyên tiếng Anh/Việt.
// Dùng: node scripts/check-i18n.mjs
import { build } from 'esbuild';
import { readdirSync } from 'node:fs';

const load = async (file) => {
  const { outputFiles } = await build({ entryPoints: [`src/i18n/locales/${file}`], bundle: true, format: 'esm', write: false });
  return (await import(`data:text/javascript,${encodeURIComponent(outputFiles[0].text)}`)).default;
};
const files = readdirSync('src/i18n/locales').filter((f) => f.endsWith('.ts'));
const tables = Object.fromEntries(await Promise.all(files.map(async (f) => [f.slice(0, -3), await load(f)])));
const { vi, en } = tables;

/** chữ được phép giống tiếng Anh/Việt: từ mượn, tên gói, ký hiệu */
const SAME = JSON.parse((await import('node:fs')).readFileSync('scripts/i18n-same.json', 'utf8'));
const holes = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
const latin = (s) => /\p{L}{2}/u.test(s);

let bad = 0;
const report = (lang, what, keys) => {
  if (!keys.length) return;
  bad += keys.length;
  console.log(`FAIL  ${lang}: ${what}: ${keys.join(', ')}`);
};
const keys = Object.keys(vi);
for (const [lang, t] of Object.entries(tables)) {
  const before = bad;
  report(lang, 'thiếu khóa', keys.filter((k) => !(k in t)));
  report(lang, 'dư khóa', Object.keys(t).filter((k) => !(k in vi)));
  report(lang, 'chuỗi rỗng', keys.filter((k) => k in t && !t[k].trim()));
  report(lang, 'sai {biến}', keys.filter((k) => k in t && holes(t[k]) !== holes(vi[k])));
  if (lang !== 'en' && lang !== 'vi')
    report(lang, 'còn tiếng Anh/Việt', keys.filter((k) => k in t && latin(t[k]) && (t[k] === en[k] || t[k] === vi[k]) && !SAME['*'].includes(k) && !SAME[lang]?.includes(k)));
  if (bad === before) console.log(`PASS  ${lang.padEnd(5)} ${Object.keys(t).length}/${keys.length} khóa`);
}
console.log(`\n${Object.keys(tables).length} ngôn ngữ · ${bad} lỗi`);
process.exit(bad || Object.keys(tables).length !== 12 ? 1 : 0);

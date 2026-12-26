// Tìm "attempt" đạt ngưỡng cho 9 màn thiết kế. Chạy: node scripts/tune.mjs
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const dir = mkdtempSync('/dev/shm/tls-tune-');
const out = join(dir, 'm.mjs');
await build({ stdin: { contents: `export * from './src/game/solver'; export { tryLevel, specFor } from './src/game/buildings';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
const m = await import(pathToFileURL(out).href);
const RANGE = [[0.58, 0.78], [0, 0.42], [0, 0.42], [0, 0.23], [0, 0.23], [0, 0.23], [0, 0.1], [0, 0.1], [0, 0.1]];
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : RANGE.map((_, i) => i);
// người chơi "thấy khớp thì bấm" cũng phải có lúc thua; SmartBot phải thật sự dùng tới khay chờ
const MATCH = [1, 0.6, 0.55, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2];
const PEAK = [0, 2, 2, 2, 3, 3, 3, 3, 3];
for (const i of only) {
  const t0 = Date.now();
  let found = null;
  let tried = 0;
  for (let a = 0; a < 4000 && !found && Date.now() - t0 < 30000; a++) {
    const level = m.tryLevel(i, m.specFor(i).seed, a);
    if (!level) continue;
    tried++;
    const b = m.blindPlay(level, 50).winRate;
    if (b < RANGE[i][0] || b > RANGE[i][1]) continue;
    const match = m.matchPlay(level, 60);
    if (match > MATCH[i]) continue;
    const s = m.smartPlay(level);
    if (!s.win || s.peak < PEAK[i] || s.peak > 5) continue;
    found = { a, blind: b, match: +match.toFixed(2), peak: s.peak };
  }
  console.log(i + 1, JSON.stringify(found), `tried=${tried} ${Date.now() - t0}ms`);
}
rmSync(dir, { recursive: true, force: true });
process.exit(0);

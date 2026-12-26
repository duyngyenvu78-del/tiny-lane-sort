// Dò tham số 9 màn thiết kế sao cho BlindBot nằm đúng dải và SmartBot thắng. Chạy: node scripts/tune.mjs [1,2,...]
import { build } from 'esbuild';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(existsSync('/dev/shm') ? '/dev/shm' : tmpdir(), 'tls-tune-'));
const out = join(dir, 'm.mjs');
await build({ stdin: { contents: `export * from './src/game/solver'; export { tryLevel, specFor, BANDS } from './src/game/buildings';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
const m = await import(pathToFileURL(out).href);

const only = process.argv[2] ? process.argv[2].split(',').map((n) => Number(n) - 1) : m.BANDS.map((_, i) => i);
// Trong dải BlindBot còn nhiều ứng viên; từ tầng 3 trở đi chọn cái người "thấy khớp thì bấm" khó thắng nhất
// (nhưng không vượt ngưỡng sàn), để độ khó tới từ việc phải tính toán chứ không chỉ từ số món.
const FLOOR = [0.99, 0.85, 0.6, 0.5, 0.35, 0.25, 0.15, 0.08, 0.02];
const BURY = [-1, -0.7, -0.4, -0.2, 0, 0.15, 0.3, 0.45, 0.6, 0.8, 1];
for (const i of only) {
  const [lo, hi] = m.BANDS[i];
  const spec = m.specFor(i);
  const t0 = Date.now();
  let best = null;
  let tried = 0;
  for (let a = 0; a < 3000 && Date.now() - t0 < 45000 && !(i < 2 && best); a++) {
    for (const extra of i === 0 ? [1, 2] : [0, 1, 2]) {
      for (const bury of BURY) {
        for (const tall of [0, 0.5]) {
          const tune = { batches: Math.min(spec.cats + extra, i === 0 ? 6 : 10), bury, avgHeight: spec.avgHeight + tall };
          const level = m.tryLevel(i, spec.seed, a, tune);
          if (!level) continue;
          tried++;
          const quick = m.blindPlay(level, 50);
          if (quick.stuck || quick.winRate < lo || quick.winRate > hi) continue;
          const match = m.matchPlay(level, 60);
          if (match < FLOOR[i] || (best && i >= 2 && match >= best.match)) continue;
          const long = m.blindPlay(level, 300, 7).winRate;
          if (long < lo || long > hi) continue;
          const smart = m.smartPlay(level);
          if (!smart.win || !m.countsDivisible(level)) continue;
          best = { ...tune, attempt: a, match: +match.toFixed(2), blind50: quick.winRate, blind300: +long.toFixed(3), smartPeak: smart.peak };
        }
      }
    }
  }
  console.log(`màn ${i + 1}`, JSON.stringify(best), `tried=${tried} ${Date.now() - t0}ms`);
}
rmSync(dir, { recursive: true, force: true });
process.exit(0);

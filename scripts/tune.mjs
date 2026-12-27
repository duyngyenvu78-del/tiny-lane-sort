// Dò lần sinh cho 9 màn thiết kế: BlindBot đúng dải, độ lộ đúng ý đồ, SmartBot thắng. Chạy: node scripts/tune.mjs [1,2,...]
import { build } from 'esbuild';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(existsSync('/dev/shm') ? '/dev/shm' : tmpdir(), 'tls-tune-'));
const out = join(dir, 'm.mjs');
await build({ stdin: { contents: `export * from './src/game/solver'; export { tryLevel, specFor, tactics, BANDS } from './src/game/buildings';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
const m = await import(pathToFileURL(out).href);

const only = process.argv[2] ? process.argv[2].split(',').map((n) => Number(n) - 1) : m.BANDS.map((_, i) => i);
/** dải "món 3 khay đầu lộ ngay" của từng màn */
const OPEN = [[0.65, 0.75], [0.45, 0.55], [0.45, 0.55], [0.3, 0.4], [0.3, 0.4], [0.3, 0.4], [0.2, 0.3], [0.2, 0.3], [0.2, 0.3]];
// Ưu tiên lần sinh mà ngay cả SmartBot cũng phải dùng nhiều ô chờ; ngang nhau thì chọn cái khó "thấy khớp thì bấm" hơn.
for (const i of only) {
  const [lo, hi] = m.BANDS[i];
  const spec = m.specFor(i);
  const t0 = Date.now();
  let best = null;
  let tried = 0;
  const why = { build: 0, exposed: 0, traps: 0, blind: 0, smart: 0 };
  const check = (tune, a) => {
    const level = m.tryLevel(i, spec.seed, a, tune);
    if (!level) return void why.build++;
    tried++;
    const t = m.tactics(level);
    if (t.exposed < OPEN[i][0] || t.exposed > OPEN[i][1]) return void why.exposed++;
    if (t.traps < Math.min(spec.traps, tune.squeeze < 2 || i < 3 ? 2 : 3) || (i > 0 && i < 3 && t.stashed < 1)) return void why.traps++;
    const quick = m.blindPlay(level, 50);
    if (quick.stuck || quick.winRate < lo || quick.winRate > hi) return void why.blind++;
    const smart = m.smartPlay(level);
    // từ màn 4, ngay lời giải giỏi cũng phải dùng ít nhất 4 ô chờ
    if (!smart.win || !m.countsDivisible(level) || (i >= 3 && smart.peak < 4)) return void why.smart++;
    const long = m.blindPlay(level, 300, 7).winRate;
    if (long < lo || long > hi) return;
    const match = m.matchPlay(level, 60);
    const rank = Math.min(smart.peak, 5) * 10 - match * 5;
    if (best && rank <= best.rank) return;
    best = { ...tune, attempt: a, rank, peakUsed: smart.peak, match: +match.toFixed(2), blind: +long.toFixed(3), exposed: +t.exposed.toFixed(2), measured: { traps: t.traps, stashed: t.stashed, squeeze: t.squeeze } };
  };
  // quét mức ép khay chờ, độ lộ và số đợt quanh tham số của tầng
  const variants = [];
  for (const squeeze of new Set([spec.squeeze, Math.max(0, spec.squeeze - 2), 1, 0, ...(i === 0 ? [2, 3] : [])])) {
    for (const open of [spec.open, spec.open + 0.05, spec.open - 0.04]) {
      for (const batches of new Set([spec.batches, Math.max(spec.cats, spec.batches - 1), i === 0 ? 6 : spec.batches + 1])) {
        const v = { squeeze, open: +open.toFixed(2), batches, traps: squeeze < 2 ? Math.min(spec.traps, 3) : spec.traps };
        variants.push(v);
        // tầng giữa được bớt một loại đồ nếu cần để bấm bừa vẫn còn cơ may đúng dải
        if (i >= 3 && i <= 6 && batches <= spec.batches) variants.push({ ...v, cats: spec.cats - 1, batches: batches - 1 });
      }
    }
  }
  const budget = Number(process.env.TUNE_MS ?? 45000);
  for (let a = 0; Date.now() - t0 < budget; a++) check(variants[a % variants.length], a);
  console.log(`màn ${i + 1}`, JSON.stringify(best), `tried=${tried} ${Date.now() - t0}ms`, JSON.stringify(why));
}
rmSync(dir, { recursive: true, force: true });
process.exit(0);

// Bảng độ khó: 9 màn gốc + 10 seed ngẫu nhiên. Bundle bằng esbuild vào RAM rồi chạy bằng Node.
// Dùng: npm run solve [-- <seed nguồn>]
import { build } from 'esbuild';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(existsSync('/dev/shm') ? '/dev/shm' : tmpdir(), 'tls-solver-'));
const out = join(dir, 'solver.mjs');
let failed = 0;
const totals = { stacked: 0, buried: 0, stray: 0, off: 0 };
try {
  await build({
    stdin: {
      contents: `export * from './src/game/solver'; export { makeLevel, rng, tactics, BANDS } from './src/game/buildings'; export { overlap, covered, rests, SAFE } from './src/game/scatter'; export { layoutFor } from './src/game/roomLayout';`,
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    outfile: out,
  });
  const m = await import(pathToFileURL(out).href);
  const source = process.argv[2] ? Number(process.argv[2]) : Date.now() % 1e9;
  const seedSource = m.rng(source);
  const cases = [
    ...Array.from({ length: 9 }, (_, i) => ({ name: `T${Math.floor(i / 3) + 1}-${(i % 3) + 1}`, index: i })),
    ...Array.from({ length: 10 }, (_, i) => {
      const seed = Math.floor(seedSource() * 1e9);
      return { name: `seed ${seed}`, index: 9 + i, seed };
    }),
  ];
  console.log(`seed nguồn: ${source}`);
  console.log('      màn              cats(đợt)  món khóa giấy dây mờ  SmartBot  BlindBot  MatchBot  exposedTarget  maxDepth  maxBuffer  bẫy  giấu  dựng(ms)');
  for (const c of cases) {
    const t0 = performance.now();
    const level = m.makeLevel(c.index, c.seed);
    const ms = Math.round(performance.now() - t0);
    const smart = m.smartPlay(level);
    const blind = m.blindPlay(level, 50);
    const match = m.matchPlay(level, 50);
    const t = m.tactics(level);
    const locks = level.containers.filter((k) => k.lockCat || k.lockKey).length;
    // màn vô hạn (seed) phải khó như tầng cuối
    const [lo, hi] = m.BANDS[c.index] ?? [0, 0.1];
    // trạng thái đầu ván: không cặp nào chồng khít (> 60%), không món nào bị che quá 62%, không lọt khỏi vùng an toàn
    const floor = level.items.filter((i) => !i.hiddenInsideContainerId);
    let stacked = 0;
    floor.forEach((a, i) => floor.slice(i + 1).forEach((b) => { if (Math.max(m.overlap(a, b), m.overlap(b, a)) > 0.6) stacked++; }));
    const buried = floor.filter((i) => m.covered(i, floor) > 0.62).length;
    const stray = floor.filter((i) => i.x < m.SAFE.x0 || i.x > m.SAFE.x1 || i.y < m.SAFE.y0 || i.y > m.SAFE.y1).length;
    // mỗi món đáy cụm phải tì lên một mặt phẳng của phòng
    const surfaces = m.layoutFor(c.index, level.seed).surfaces;
    const off = floor.filter((i) => i.layer === 0 && !surfaces.some((s) => m.rests(i, s))).length;
    // món tầng trên phải gối lên một món dưới hoặc tự đứng được trên mặt phẳng (không lơ lửng trên tường)
    const loose = floor.filter((i) => i.layer > 0 && !floor.some((o) => o.layer < i.layer && m.overlap(i, o) > 0) && !surfaces.some((s) => m.rests(i, s))).length;
    totals.stacked += stacked; totals.buried += buried; totals.stray += stray; totals.off += off + loose;
    const ok = !stacked && !buried && !stray && !off && !loose && smart.win && m.countsDivisible(level) && blind.stuck === 0 && blind.winRate >= lo && blind.winRate <= hi;
    if (!ok) failed++;
    const cell = (v, n) => String(v).padStart(n);
    console.log(
      `${ok ? 'PASS' : 'FAIL'}  ${c.name.padEnd(16)} ${cell(new Set(level.queue).size + '(' + level.queue.length + ')', 8)}` +
        `${cell(level.items.filter((i) => !i.keyFor).length, 5)} ${cell(locks, 4)} ${cell(level.items.filter((i) => i.wrapped).length, 4)} ` +
        `${cell(level.items.filter((i) => i.pairId !== undefined).length / 2, 3)} ${cell(level.dim, 2)} ${cell(smart.win ? '100%' : '0%', 9)} ${cell(Math.round(blind.winRate * 100) + '%', 9)} ${cell(Math.round(match * 100) + '%', 9)} ` +
        `${cell(Math.round(t.exposed * 100) + '%', 14)} ${cell(Math.max(...level.items.map((i) => i.layer)) + 1, 9)} ${cell(smart.peak + '/7', 10)} ${cell(t.traps, 4)} ${cell(t.stashed, 5)} ${cell(ms, 9)}`,
    );
  }
  console.log(`\n${cases.length - failed}/${cases.length} PASS  (SmartBot chơi tất định; BlindBot/MatchBot 50 ván mỗi màn)\ncặp chồng khít >60%: ${totals.stacked} · món bị che >62%: ${totals.buried} · món ngoài vùng an toàn: ${totals.stray} · món không tì trên mặt phẳng nào: ${totals.off}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);

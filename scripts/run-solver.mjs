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
let strays = 0;
try {
  await build({
    stdin: {
      contents: `export * from './src/game/solver'; export { makeLevel, rng, BANDS } from './src/game/buildings'; export { ZONES, FOOT } from './src/game/roomZones';`,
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
  console.log('      màn              categories  món  blockers  khóa giấy dây mờ  SmartBot  BlindBot  MatchBot  avgPeakTray  dựng(ms)');
  for (const c of cases) {
    const t0 = performance.now();
    const level = m.makeLevel(c.index, c.seed);
    const ms = Math.round(performance.now() - t0);
    const smart = m.smartPlay(level);
    const blind = m.blindPlay(level, 50);
    const match = m.matchPlay(level, 50);
    // món của 3 khay đầu đang bị món thuộc khay chưa mở đè lên
    const first = level.queue.slice(0, 3);
    const blockers = level.items.filter(
      (o) => !o.keyFor && !first.includes(o.cat) && level.items.some((u) => u.layer < o.layer && first.includes(u.cat) && !u.hiddenInsideContainerId && !o.hiddenInsideContainerId && Math.abs(u.x - o.x) < 36 && Math.abs(u.y - o.y) < 36),
    ).length;
    const locks = level.containers.filter((k) => k.lockCat || k.lockKey).length;
    // màn vô hạn (seed) phải khó như tầng cuối
    const [lo, hi] = m.BANDS[c.index] ?? [0, 0.1];
    // mọi món trên sàn phải đứng trong vùng của nó; chồng đáy đúng mặt đỡ, không lọt ra ngoài canvas
    const stray = level.items.filter((i) => {
      if (i.hiddenInsideContainerId) return false;
      const z = m.ZONES.find((k) => k.id === i.zoneId);
      const half = i.size / 2;
      return !z || i.x - half < z.x - 1 || i.x + half > z.x + z.w + 1 || i.y - half < 0 || i.y + half > 470 || (i.layer === 0 && Math.abs(i.y - (z.surface - m.FOOT)) > 1);
    }).length;
    strays += stray;
    const ok = !stray && smart.win && m.countsDivisible(level) && blind.stuck === 0 && blind.winRate >= lo && blind.winRate <= hi;
    if (!ok) failed++;
    const cell = (v, n) => String(v).padStart(n);
    console.log(
      `${ok ? 'PASS' : 'FAIL'}  ${c.name.padEnd(16)} ${cell(new Set(level.queue).size, 6)}${level.queue.length > new Set(level.queue).size ? `(${level.queue.length} đợt)` : '        '}` +
        `${cell(level.items.filter((i) => !i.keyFor).length, 4)} ${cell(blockers, 8)} ${cell(locks, 5)} ${cell(level.items.filter((i) => i.wrapped).length, 4)} ` +
        `${cell(level.items.filter((i) => i.pairId !== undefined).length / 2, 3)} ${cell(level.dim, 2)} ${cell(smart.win ? '100%' : '0%', 9)} ${cell(Math.round(blind.winRate * 100) + '%', 9)} ${cell(Math.round(match * 100) + '%', 9)} ` +
        `${cell(blind.avgPeak.toFixed(1), 12)} ${cell(ms, 8)}`,
    );
  }
  console.log(`\n${cases.length - failed}/${cases.length} PASS  (SmartBot chơi tất định; BlindBot/MatchBot 50 ván mỗi màn)\nmón tràn khỏi vùng: ${strays}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);

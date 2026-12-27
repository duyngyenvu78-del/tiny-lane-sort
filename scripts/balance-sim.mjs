// Mô phỏng người chơi mới đi qua 3 tiệm Tòa 1 bằng đúng engine của game.
// Dùng: node scripts/balance-sim.mjs [số_lượt]
import { build } from 'esbuild';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(existsSync('/dev/shm') ? '/dev/shm' : tmpdir(), 'tls-sim-'));
const out = join(dir, 'engine.mjs');
await build({
  stdin: { contents: `export * from './src/game/mergeEngine'; export * from './src/game/mergeChains'; export * from './src/game/mergeOrders'; export * from './src/game/mergeTypes'; export { rng } from './src/game/rng';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', outfile: out,
});
const m = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const RUNS = Number(process.argv[2]) || 400;
// nhịp tay của người mới (giây)
const PACE = { tap: 1.3, merge: 2.4, deliver: 3, sell: 3, intro: 12, think: 1.15 };

function playShift(shop, seed, carry) {
  const r = m.rng(seed);
  const s = m.createShop(shop, seed);
  let now = 1_000_000;
  let energy = { value: carry, at: now };
  const st = { spent: 0, full: 0, unwraps: 0, merges: 0, sells: 0, rests: 0, waitEnergy: 0, seconds: PACE.intro, stuck: false };
  const act = (sec) => {
    const ms = sec * PACE.think * (0.8 + r() * 0.4) * 1000;
    now += ms;
    st.seconds += ms / 1000;
    m.tickTips(s, ms);
  };
  const needs = () => s.orders.flatMap((o) => o.items);

  for (let step = 0; step < 4000 && !m.shiftDone(s); step++) {
    const ready = s.orders.find((o) => m.orderSources(s, o));
    if (ready) {
      m.deliver(s, ready.n);
      act(PACE.deliver);
      continue;
    }
    // ghép: ưu tiên xé giấy; chừa lại món đang đúng đơn
    const need = needs();
    const have = (id) => s.board.filter((c) => c?.t === 'item' && c.id === id).length + s.bag.filter((v) => v === id).length;
    const pairs = m.mergePairs(s).filter(([a]) => {
      const id = s.board[a].id;
      const wanted = need.filter((n) => n === id).length;
      return !wanted || have(id) > wanted + 1;
    });
    if (pairs.length) {
      const unwrap = pairs.filter(([, b]) => s.board[b].t === 'wrap');
      // người mới không phải lúc nào cũng thấy ô giấy
      const pool = unwrap.length && r() < 0.7 ? unwrap : pairs;
      const [a, b] = pool[Math.floor(r() * pool.length)];
      if (m.drop(s, a, b) === 'unwrap') st.unwraps++;
      st.merges++;
      act(PACE.merge);
      continue;
    }
    const gens = s.board.map((c, i) => [c, i]).filter(([c]) => c?.t === 'gen');
    const free = gens.filter(([c]) => !m.genResting(c, now));
    if (!m.emptyCells(s).length) {
      st.full++;
      // bán món rẻ nhất không nằm trong đơn
      const spare = s.board.map((c, i) => [c, i]).filter(([c]) => c?.t === 'item' && !need.includes(c.id)).sort((a, b) => m.parseItem(a[0].id).level - m.parseItem(b[0].id).level)[0];
      if (!spare) { st.stuck = true; break; }
      m.sell(s, spare[1]);
      st.sells++;
      act(PACE.sell);
      continue;
    }
    if (!free.length) {
      st.rests++;
      const until = Math.min(...gens.map(([c]) => c.until));
      st.seconds += (until - now) / 1000;
      now = until;
      continue;
    }
    const res = m.spawn(s, free[Math.floor(r() * free.length)][1], energy, now, r);
    if (res.ok) {
      energy = res.energy;
      st.spent++;
      act(PACE.tap);
    } else if (res.reason === 'energy') {
      energy = m.energyNow(energy, now + m.RULES.energyMs);
      now += m.RULES.energyMs;
      st.waitEnergy += m.RULES.energyMs / 1000;
      st.seconds += m.RULES.energyMs / 1000;
    }
  }
  st.done = m.shiftDone(s);
  st.wraps = s.board.filter((c) => c?.t === 'wrap').length;
  st.left = m.energyNow(energy, now).value;
  st.coins = s.goods + s.tips;
  return st;
}

const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const min = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

const runs = [[], [], []];
for (let i = 0; i < RUNS; i++) {
  let energy = m.RULES.energyMax;
  for (const shop of [0, 1, 2]) {
    if (shop) energy = Math.min(m.RULES.energyMax, energy + m.RULES.openEnergy);
    const st = playShift(shop, 7 + i * 13 + shop, energy);
    runs[shop].push(st);
    energy = st.left;
  }
}

console.log(`${RUNS} lượt chơi liền 3 tiệm · +1⚡/${m.RULES.energyMs / 1000}s · mở tiệm mới +${m.RULES.openEnergy}⚡\n`);
const rows = runs.map((a, shop) => {
  const pick = (k) => a.map((s) => s[k]);
  return {
    'Tiệm': shop + 1,
    'đơn': m.SHIFTS[shop].length,
    '⚡ TB': +avg(pick('spent')).toFixed(1),
    '⚡ p90': q(pick('spent'), 0.9),
    'phút TB': min(avg(pick('seconds'))),
    'phút p90': min(q(pick('seconds'), 0.9)),
    'đầy bàn/ca': +avg(pick('full')).toFixed(2),
    'xé giấy': +avg(pick('unwraps')).toFixed(1),
    'giấy còn': +avg(pick('wraps')).toFixed(1),
    'chờ ⚡ (s)': Math.round(avg(pick('waitEnergy'))),
    '⚡ dư': Math.round(avg(pick('left'))),
    'vàng': Math.round(avg(pick('coins'))),
  };
});
console.table(rows);

const t1 = runs[0];
const checks = [
  ['mọi ca đều chốt được (không kẹt)', runs.flat().every((s) => s.done && !s.stuck)],
  ['Tiệm 1 trung bình 3–5 phút', avg(t1.map((s) => s.seconds)) >= 180 && avg(t1.map((s) => s.seconds)) <= 300],
  ['Tiệm 1 p90 gói trong 100⚡ khởi đầu', q(t1.map((s) => s.spent), 0.9) <= 100 && t1.every((s) => s.waitEnergy === 0)],
  ['đi liền 3 tiệm: ≥ 75% lượt không phải chờ ⚡ ở Tiệm 2', runs[1].filter((s) => !s.waitEnergy).length >= RUNS * 0.75],
];
let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failed++;
}
process.exit(failed ? 1 : 0);

// Mô phỏng người chơi mới đi qua 3 tiệm Tòa 1 bằng đúng engine của game, so sánh ×1 / ×2 / ×4 và Chuỗi Lửa.
// Dùng: node scripts/balance-sim.mjs [số_lượt]
import { build } from 'esbuild';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(existsSync('/dev/shm') ? '/dev/shm' : tmpdir(), 'tls-sim-'));
const out = join(dir, 'engine.mjs');
await build({
  stdin: { contents: `export * from './src/game/mergeEngine'; export * from './src/game/mergeChains'; export * from './src/game/mergeOrders'; export * from './src/game/unlocks'; export { rng } from './src/game/rng';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', outfile: out,
});
const m = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const RUNS = Number(process.argv[2]) || 400;
// nhịp tay của người mới (giây)
const PACE = { tap: 1.3, merge: 2.4, deliver: 3, sell: 3, intro: 12, think: 1.15 };

/** want = hệ số người chơi thích dùng; fire = có hưởng Chuỗi Lửa và bong bóng (video miễn phí) */
function playShift(shop, seed, carry, want, fire) {
  const r = m.rng(seed);
  const s = m.createShop(shop, seed);
  let now = 1_000_000;
  let energy = { value: carry, at: now };
  let streak = { level: 1, heat: 0, rush: 0 };
  const st = { spent: 0, taps: 0, full: 0, sells: 0, waitEnergy: 0, seconds: PACE.intro, stuck: false, ups: 0, bubbles: 0 };
  const act = (sec) => {
    const ms = sec * PACE.think * (0.8 + r() * 0.4) * 1000;
    now += ms;
    st.seconds += ms / 1000;
    m.tickTips(s, ms);
    streak = m.feverTick(streak, ms);
    m.tickBubbles(s, ms);
  };
  const needs = () => s.orders.flatMap((o) => o.items);

  for (let step = 0; step < 6000 && !m.shiftDone(s); step++) {
    const ready = s.orders.find((o) => m.orderSources(s, o));
    if (ready) {
      const d = m.deliver(s, ready.n);
      if (fire) streak = m.feverDeliver(streak, d.tip > 0);
      act(PACE.deliver);
      continue;
    }
    const bubble = s.board.findIndex((c) => c?.t === 'bubble');
    if (bubble >= 0) {
      m.openBubble(s, bubble);
      st.bubbles++;
      act(PACE.deliver);
      continue;
    }
    const need = needs();
    const have = (id) => s.board.filter((c) => c?.t === 'item' && c.id === id).length + s.bag.filter((v) => v === id).length;
    const pairs = m.mergePairs(s).filter(([a]) => {
      const id = s.board[a].id;
      const wanted = need.filter((n) => n === id).length;
      return !wanted || have(id) > wanted + 1;
    });
    if (pairs.length) {
      const unwrap = pairs.filter(([, b]) => s.board[b].t === 'wrap');
      const pool = unwrap.length && r() < 0.7 ? unwrap : pairs;
      const [a, b] = pool[Math.floor(r() * pool.length)];
      m.drop(s, a, b);
      if (fire) m.makeBubble(s, b, r);
      act(PACE.merge);
      continue;
    }
    const gens = s.board.map((c, i) => [c, i]).filter(([c]) => c?.t === 'gen');
    const free = gens.filter(([c]) => !m.genResting(c, now));
    if (!m.emptyCells(s).length) {
      st.full++;
      const spare = s.board.map((c, i) => [c, i]).filter(([c]) => c?.t === 'item' && !need.includes(c.id)).sort((a, b) => m.parseItem(a[0].id).level - m.parseItem(b[0].id).level)[0];
      if (!spare) { st.stuck = true; break; }
      m.sell(s, spare[1]);
      st.sells++;
      act(PACE.sell);
      continue;
    }
    if (!free.length) {
      const until = Math.min(...gens.map(([c]) => c.until));
      st.seconds += (until - now) / 1000;
      now = until;
      continue;
    }
    // chọn hệ số như người chơi: còn thiếu nhiều mới bật cao, chỉ còn săn món nhỏ thì hạ xuống
    const def = m.SHOPS[shop];
    const units = (chain) => {
      const value = (ids) => ids.filter((id) => m.parseItem(id).chain === chain).reduce((a, id) => a + 2 ** (m.parseItem(id).level - 1), 0);
      return Math.max(0, value(needs()) - value(m.ownedIds(s)));
    };
    const sideLow = Math.min(...need.filter((id) => m.parseItem(id).chain === def.side).map((id) => m.parseItem(id).level), 6);
    const main = units(def.main);
    // đơn vị C1 mà một lần chạm nhả ra: ×1=1, ×2=2, ×4=4
    // còn săn món phụ cấp thấp thì không bật cao (×4 nhả C3, không ghép ngược xuống được)
    const sideCap = units(def.side) > 0 ? (sideLow <= 1 ? 1 : sideLow === 2 ? 2 : 4) : 8;
    const low = Math.min(main || 8, sideCap);
    const cap = low === 8 ? 1 : low;
    const unlocked = m.unlockedBoosts({ shop, shops: {}, cleared: shop ? [0] : [] }, s.served);
    let mult = Math.max(1, ...unlocked.filter((b) => b <= Math.min(want, cap)));
    if (energy.value < mult) mult = 1;
    const res = m.spawn(s, free[Math.floor(r() * free.length)][1], energy, now, r, mult, streak.rush > 0);
    if (res.ok) {
      energy = res.energy;
      st.spent += mult;
      st.taps++;
      if (streak.rush > 0) { streak = { ...streak, rush: streak.rush - 1 }; if (res.boosted) st.ups++; }
      act(PACE.tap);
    } else if (res.reason === 'energy') {
      energy = m.energyNow(energy, now + m.RULES.energyMs);
      now += m.RULES.energyMs;
      st.waitEnergy += m.RULES.energyMs / 1000;
      st.seconds += m.RULES.energyMs / 1000;
    }
  }
  st.done = m.shiftDone(s);
  st.left = m.energyNow(energy, now).value;
  return st;
}

const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const min = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

function campaign(want, fire) {
  const runs = [[], [], []];
  for (let i = 0; i < RUNS; i++) {
    let energy = m.RULES.energyMax;
    for (const shop of [0, 1, 2]) {
      if (shop) energy = Math.min(m.RULES.energyMax, energy + m.RULES.openEnergy);
      const st = playShift(shop, 7 + i * 13 + shop, energy, want, fire);
      runs[shop].push(st);
      energy = st.left;
    }
  }
  return runs;
}

const CASES = [
  ['×1, không lửa/bong bóng (Đợt 1)', 1, false],
  ['×1 + lửa + bong bóng', 1, true],
  ['×2 + lửa + bong bóng', 2, true],
  ['×4 + lửa + bong bóng', 4, true],
];
console.log(`${RUNS} lượt chơi liền 3 tiệm mỗi cấu hình · +1⚡/${m.RULES.energyMs / 1000}s · mở tiệm mới +${m.RULES.openEnergy}⚡ · chưa tính thưởng Sổ Tay\n`);
const all = CASES.map(([name, want, fire]) => ({ name, runs: campaign(want, fire) }));
console.table(all.flatMap(({ name, runs }) => runs.map((a, shop) => {
  const pick = (k) => a.map((s) => s[k]);
  return {
    'cấu hình': name,
    'Tiệm': shop + 1,
    '⚡ TB': +avg(pick('spent')).toFixed(1),
    '⚡ p90': q(pick('spent'), 0.9),
    'chạm TB': +avg(pick('taps')).toFixed(1),
    'phút TB': min(avg(pick('seconds'))),
    'nâng cấp lửa': +avg(pick('ups')).toFixed(1),
    'bong bóng': +avg(pick('bubbles')).toFixed(1),
    'đầy bàn': +avg(pick('full')).toFixed(2),
    'chờ ⚡ (s)': Math.round(avg(pick('waitEnergy'))),
  };
})));

const spent = (c, shop) => avg(all[c].runs[shop].map((s) => s.spent));
const t1 = all[0].runs[0];
const checks = [
  ['mọi cấu hình đều chốt được ca (không kẹt)', all.every(({ runs }) => runs.flat().every((s) => s.done && !s.stuck))],
  ['Tiệm 1 (×1, không lửa) trung bình 3–5 phút', avg(t1.map((s) => s.seconds)) >= 180 && avg(t1.map((s) => s.seconds)) <= 300],
  ['Tiệm 1 ở mọi cấu hình: p90 ≤ 100⚡ và ≥ 95% lượt không phải chờ', all.every(({ runs }) => q(runs[0].map((s) => s.spent), 0.9) <= 100 && runs[0].filter((s) => !s.waitEnergy).length >= RUNS * 0.95)],
  ['lửa + bong bóng tiết kiệm ⚡ ở cả 3 tiệm', [0, 1, 2].every((shop) => spent(1, shop) < spent(0, shop))],
  ['≥ 75% lượt không phải chờ ⚡ ở Tiệm 2 (mọi cấu hình)', all.every(({ runs }) => runs[1].filter((s) => !s.waitEnergy).length >= RUNS * 0.75)],
];
let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failed++;
}
const taps = (c, shop) => avg(all[c].runs[shop].map((s) => s.taps)).toFixed(0);
console.log(`\nGHI CHÚ  số lần chạm ×1 / ×2 / ×4: Tiệm 2 ${taps(1, 1)} / ${taps(2, 1)} / ${taps(3, 1)} · Tiệm 3 ${taps(1, 2)} / ${taps(2, 2)} / ${taps(3, 2)} (đơn cần món phụ C2 làm ×4 kém lợi)`);
process.exit(failed ? 1 : 0);

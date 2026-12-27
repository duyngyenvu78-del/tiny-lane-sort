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
  stdin: { contents: `export * from './src/game/mergeEngine'; export * from './src/game/mergeChains'; export * from './src/game/mergeOrders'; export * from './src/game/unlocks'; export * from './src/game/progress'; export * from './src/game/ftue'; export { rng } from './src/game/rng';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', outfile: out,
});
const m = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const RUNS = Number(process.argv[2]) || 400;
// nhịp tay của người mới (giây)
const PACE = { tap: 1.3, merge: 2.4, deliver: 3, sell: 3, intro: 12, think: 1.15 };

/** want = hệ số người chơi thích dùng; fire = có hưởng Chuỗi Lửa và bong bóng (video miễn phí) */
function playShift(shop, seed, carry, want, fire, night = 0) {
  const r = m.rng(seed);
  const s = m.createShop(shop, night);
  const lockedCells = () => s.board.filter((c) => c && (c.t === 'wrap' || c.t === 'crate' || c.t === 'glass')).length;
  const lockedStart = lockedCells();
  let now = 1_000_000;
  let energy = { value: carry, at: now };
  let streak = { level: 1, heat: 0, rush: 0 };
  const st = { fed: 0, scraps: 0, spent: 0, points: 0, taps: 0, full: 0, sells: 0, waitEnergy: 0, seconds: PACE.intro, stuck: false, ups: 0, bubbles: 0 };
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
      // người chơi ưu tiên Đơn Nóng khi đủ món
      const hot = s.orders.find((o) => o.n === s.hot && m.orderSources(s, o));
      const d = m.deliver(s, (hot ?? ready).n);
      if (fire) streak = m.feverDeliver(streak, d.tip > 0);
      if (fire && d.hot) streak = m.feverDeliver(streak, d.tip > 0);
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
    const scrap = s.board.findIndex((c) => c?.t === 'scrap');
    if (scrap >= 0) {
      m.clearScrap(s, scrap);
      st.scraps++;
      act(PACE.tap);
      continue;
    }
    const hotConv = s.board.findIndex((c) => c?.t === 'conv' && c.left > 0);
    if (hotConv >= 0 && m.emptyCells(s).length) {
      m.eject(s, hotConv, r);
      act(PACE.tap);
      continue;
    }
    const need = needs();
    const conv = s.board.findIndex((c) => c?.t === 'conv' && !c.left && c.batches > 0);
    if (conv >= 0) {
      const want3 = m.convNeed(s.board[conv]);
      const spare = s.board.map((c, i) => [c, i]).filter(([c]) => c?.t === 'item' && c.id === want3);
      if (spare.length > need.filter((id) => id === want3).length) {
        m.drop(s, spare[0][1], conv, r);
        st.fed++;
        act(PACE.merge);
        continue;
      }
    }
    const have = (id) => s.board.filter((c) => c?.t === 'item' && c.id === id).length + s.bag.filter((v) => v === id).length;
    const pairs = m.mergePairs(s).filter(([a]) => {
      const id = s.board[a].id;
      const wanted = need.filter((n) => n === id).length;
      return !wanted || have(id) > wanted + 1;
    });
    if (pairs.length) {
      const unwrap = pairs.filter(([, b]) => s.board[b].t === 'wrap');
      const pool = unwrap.length && r() < 0.7 ? unwrap : pairs;
      // thích ghép cạnh thùng/kính; không có thì đôi khi dời món tới sát chướng ngại rồi mới ghép
      const sealed = (i) => m.neighbors(i).some((n) => ['crate', 'glass'].includes(s.board[n]?.t));
      const near = pool.filter(([, b]) => sealed(b));
      let [a, b] = (near.length ? near : pool)[Math.floor(r() * (near.length || pool.length))];
      if (!near.length && s.board[b].t === 'item' && r() < 0.6) {
        const spot = m.emptyCells(s).find(sealed);
        if (spot !== undefined) {
          m.drop(s, b, spot);
          b = spot;
          act(PACE.merge);
        }
      }
      m.drop(s, a, b, r);
      st.points += m.addEventPoints({ id: m.eventId(now), points: 0, claimed: 0 }, m.parseItem(s.board[b].id).level, streak.level === 3, now).event.points;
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
    // chọn máy có chuỗi còn thiếu, rồi chọn hệ số như người chơi: thiếu nhiều mới bật cao
    const units = (chain) => {
      const value = (ids) => ids.filter((id) => m.parseItem(id).chain === chain).reduce((a, id) => a + 2 ** (m.parseItem(id).level - 1), 0);
      return Math.max(0, value(needs()) - value(m.ownedIds(s)));
    };
    const lack = free.map(([c, i]) => ({ i, def: m.genShop(c.g), main: units(m.genShop(c.g).main), side: units(m.genShop(c.g).side) }));
    const hungry = lack.filter((l) => l.main + l.side > 0);
    const pool = hungry.length ? hungry : lack;
    const pick = pool[Math.floor(r() * pool.length)];
    const sideLow = Math.min(...need.filter((id) => m.parseItem(id).chain === pick.def.side).map((id) => m.parseItem(id).level), 6);
    // còn săn món phụ cấp thấp thì không bật cao (×4 nhả C3, không ghép ngược xuống được)
    const sideCap = pick.side > 0 ? (sideLow <= 1 ? 1 : sideLow === 2 ? 2 : 4) : 8;
    const low = Math.min(pick.main || 8, sideCap);
    const cap = low === 8 ? 1 : low;
    const unlocked = m.unlockedBoosts({ shop, shops: {}, cleared: shop ? [0] : [] }, s.served);
    let mult = Math.max(1, ...unlocked.filter((b) => b <= Math.min(want, cap)));
    if (energy.value < mult) mult = 1;
    const res = m.spawn(s, pick.i, energy, now, r, mult, streak.rush > 0);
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
  st.opened = lockedStart ? 1 - lockedCells() / lockedStart : 1;
  st.stars = m.shiftStars(shop, st.spent);
  st.left = m.energyNow(energy, now).value;
  // thu nhập Vàng của ca (chốt lần đầu): tiền đơn + thưởng chốt ca + thưởng sao
  st.orderGold = s.goods + s.tips;
  st.shiftGold = (m.SHOPS[shop]?.bonus ?? m.NIGHT_BONUS) + m.starBonus(shop, st.stars);
  st.served = s.served;
  return st;
}

const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const min = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

const NIGHTS = 3;
const LABELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, ...Array.from({ length: NIGHTS }, (_, i) => `Đêm ${i + 1}`)];

function campaign(want, fire) {
  const runs = LABELS.map(() => []);
  for (let i = 0; i < RUNS; i++) {
    let energy = m.RULES.energyMax;
    LABELS.forEach((_, k) => {
      const shop = Math.min(k, m.ENDLESS);
      if (k && k <= m.ENDLESS) energy = Math.min(m.RULES.energyMax, energy + m.RULES.openEnergy);
      const st = playShift(shop, 7 + i * 13 + k, energy, want, fire, k - m.ENDLESS);
      runs[k].push(st);
      // người chơi nghỉ giữa hai tiệm: hồi 20⚡
      energy = Math.min(m.RULES.energyMax, st.left + 20);
    });
  }
  return runs;
}

// ---------- bố cục mở màn ----------
const opening = [...m.SHOPS.map((d) => d.id), m.ENDLESS].map((shop) => {
  const s = m.createShop(shop, 0);
  const count = (pred) => s.board.filter((c) => c && pred(c)).length;
  const locked = (c) => c.t === 'wrap' || c.t === 'crate' || c.t === 'glass';
  const worst = (pred) => {
    const by = {};
    for (const c of s.board) if (c && pred(c)) by[c.id] = (by[c.id] ?? 0) + 1;
    return Math.max(0, ...Object.values(by));
  };
  // ghép tham lam không tốn ⚡ ngay lúc mở màn (chuỗi domino)
  const copy = m.createShop(shop, 0);
  let domino = 0;
  for (let pairs = m.mergePairs(copy); pairs.length; pairs = m.mergePairs(copy)) {
    const next = pairs.find(([, b]) => copy.board[b].t !== 'item') ?? pairs[0];
    m.drop(copy, next[0], next[1]);
    domino++;
  }
  // ô khóa nào cũng phải có đường mở: túi giấy tự mở được, thùng/kính cần một ô kề trở thành chỗ trống
  const space = s.board.map((c) => !c || c.t === 'item');
  for (let changed = true; changed; ) {
    changed = false;
    s.board.forEach((c, i) => {
      if (space[i] || !c || !locked(c)) return;
      if (m.neighbors(i).some((n) => space[n])) changed = space[i] = true;
    });
  }
  return {
    'tiệm': shop === m.ENDLESS ? 'Đêm' : shop + 1,
    'khóa %': Math.round((100 * count(locked)) / 56),
    'giấy': count((c) => c.t === 'wrap'),
    'thùng': count((c) => c.t === 'crate'),
    'kính': count((c) => c.t === 'glass'),
    'máy CB': count((c) => c.t === 'conv'),
    'mở sẵn trùng nhiều nhất': worst((c) => c.t === 'item'),
    'khóa trùng nhiều nhất': worst(locked),
    'domino 0⚡': domino,
    'kẹt': s.board.filter((c, i) => c && locked(c) && !space[i]).length,
  };
});
console.log('Bàn mở màn');
console.table(opening);

const CASES = [
  ['×1, không lửa/bong bóng', 1, false],
  ['×1 + lửa + bong bóng', 1, true],
  ['×2 + lửa + bong bóng', 2, true],
  ['×4 + lửa + bong bóng', 4, true],
];
console.log(`${RUNS} lượt chơi liền 9 tiệm + ${NIGHTS} đêm mỗi cấu hình · +1⚡/${m.RULES.energyMs / 1000}s · mở tiệm +${m.RULES.openEnergy}⚡ · nghỉ giữa tiệm +20⚡\n(chưa tính thưởng Sổ Tay, Sự Kiện, Nhiệm Vụ, đạo cụ và video)\n`);
const all = CASES.map(([name, want, fire]) => ({ name, runs: campaign(want, fire) }));
const row = (a, k) => {
  const pick = (key) => a.map((s) => s[key]);
  return {
    'ca': LABELS[k],
    '⚡ TB': +avg(pick('spent')).toFixed(1),
    '⚡ p90': q(pick('spent'), 0.9),
    'chạm': +avg(pick('taps')).toFixed(0),
    'phút TB': min(avg(pick('seconds'))),
    'đầy bàn': +avg(pick('full')).toFixed(2),
    'chờ ⚡ (s)': Math.round(avg(pick('waitEnergy'))),
    '% không chờ': Math.round((100 * a.filter((s) => !s.waitEnergy).length) / a.length),
    'mở khóa %': Math.round(100 * avg(pick('opened'))),
    'mẻ': +avg(pick('fed')).toFixed(1),
    'bột thừa': +avg(pick('scraps')).toFixed(1),
    'Par 3★/2★': m.PAR[Math.min(k, m.ENDLESS)].join('/'),
    '3★ %': Math.round((100 * a.filter((s) => s.stars === 3).length) / a.length),
    '≥2★ %': Math.round((100 * a.filter((s) => s.stars >= 2).length) / a.length),
  };
};
for (const c of [0, 1, 3]) {
  console.log(all[c].name);
  console.table(all[c].runs.map(row));
}

console.log('Thu nhập Vàng trung bình mỗi ca (×1, không lửa/bong bóng) — để đối chiếu giá Cửa hàng');
console.table(all[0].runs.slice(0, 3).map((a, k) => ({
  'tiệm': k + 1,
  'đơn': +avg(a.map((s) => s.served)).toFixed(0),
  '🪙/đơn': Math.round(avg(a.map((s) => s.orderGold / s.served))),
  'tiền đơn': Math.round(avg(a.map((s) => s.orderGold))),
  'chốt ca + sao': Math.round(avg(a.map((s) => s.shiftGold))),
  'tổng 🪙': Math.round(avg(a.map((s) => s.orderGold + s.shiftGold))),
})));

const t1 = all[0].runs[0];
const base = all[1].runs;
const noWait = (a) => a.filter((s) => !s.waitEnergy).length / a.length;
/** Đơn #1 đời đầu: chạm lò → kéo ghép → Giao, đúng 3 thao tác */
const ftue = (() => {
  const s = m.createShop(0);
  const log = [];
  let energy = { value: 100, at: 0 };
  for (let i = 0; i < 5; i++) {
    const step = m.ftueStep(s);
    if (!step) break;
    log.push(step.kind);
    if (step.kind === 'tap') energy = m.ftueSpawn(s, step.cell, energy, 1000).energy;
    else if (step.kind === 'merge') m.drop(s, step.from, step.to);
    else m.deliver(s, step.order);
  }
  return { log, ok: s.served === 1 && log.join() === 'tap,merge,serve' && energy.value === 99 };
})();

const checks = [
  [`hướng dẫn: Đơn #1 Tiệm 1 xong trong ≤ 3 thao tác (${ftue.log.join(' → ')})`, ftue.ok],
  ['mở màn: mỗi loại mở sẵn ≤ 3 bản, khóa trùng ≤ 8; Tiệm 1 Bột (bake-2) mở ≤ 4', opening.every((o) => o['mở sẵn trùng nhiều nhất'] <= 3 && o['khóa trùng nhiều nhất'] <= 8) && m.createShop(0).board.filter((c) => c?.t === 'item' && c.id === 'bake-2').length <= 4 && m.createShop(0).board.filter((c) => c?.t === 'wrap' && c.id === 'bake-2').length <= 4],
  ['mở màn: không ô khóa nào kẹt vĩnh viễn', opening.every((o) => !o['kẹt'])],
  ['tỷ lệ khóa tăng dần: T1 ~30%, T2–3 35–38%, T4–6 40–44%, T7–9 44–48%', opening.slice(0, 9).every((o, i) => { const [lo, hi] = i === 0 ? [28, 32] : i < 3 ? [34, 39] : i < 6 ? [40, 45] : [44, 49]; return o['khóa %'] >= lo && o['khóa %'] <= hi; })],
  ['mọi cấu hình đều chốt được cả 9 tiệm và các đêm (không kẹt)', all.every(({ runs }) => runs.flat().every((s) => s.done && !s.stuck))],
  ['Tiệm 1 (×1, không lửa) trung bình 3–5 phút', avg(t1.map((s) => s.seconds)) >= 180 && avg(t1.map((s) => s.seconds)) <= 300],
  ['×1 có lửa: ca nào p90 cũng ≤ 120⚡', base.every((a) => q(a.map((s) => s.spent), 0.9) <= 120)],
  ['×1 có lửa: ≥ 75% lượt không phải chờ ⚡ ở mọi ca', base.every((a) => noWait(a) >= 0.75)],
  ['mọi cấu hình: chờ ⚡ trung bình ≤ 5 phút mỗi ca', all.every(({ runs }) => runs.every((a) => avg(a.map((s) => s.waitEnergy)) <= 300))],
];
let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failed++;
}
const taps = (c, k) => avg(all[c].runs[k].map((s) => s.taps)).toFixed(0);
console.log(`\nGHI CHÚ  số lần chạm ×1/×2/×4: ${[1, 3, 6, 8].map((k) => `Tiệm ${k + 1} ${taps(1, k)}/${taps(2, k)}/${taps(3, k)}`).join(' · ')}`);
process.exit(failed ? 1 : 0);

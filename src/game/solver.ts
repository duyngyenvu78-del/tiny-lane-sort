// Bộ đo độ khó, chạy bằng chính engine: SmartBot (biết tính trước) và BlindBot (bấm bừa).
import { CATEGORIES } from './catalog';
import {
  accessibleItems, cloneState, createGame, isCovered, isLocked, isWrapped, nextUp, openContainer, partnerOf, tapItem, trayFor,
} from './engine';
import { rng } from './rng';
import type { GameState, LevelDef } from './types';

export type Action = { box: string } | { uid: number };

/** mọi cú chạm hợp lệ, có tác dụng */
export function legalActions(s: GameState): Action[] {
  const out: Action[] = [];
  for (const c of s.level.containers) if (!s.opened[c.id] && !isLocked(s, c.id)) out.push({ box: c.id });
  for (const uid of accessibleItems(s)) {
    const other = partnerOf(s, uid);
    if (other === null || !isCovered(s, other)) out.push({ uid });
  }
  return out;
}

export function perform(s: GameState, a: Action) {
  return 'box' in a ? openContainer(s, a.box) : tapItem(s, a.uid);
}

export function countsDivisible(level: LevelDef): boolean {
  return CATEGORIES.every((c) => {
    const n = level.items.filter((i) => !i.keyFor && i.cat === c).length;
    return n === level.queue.filter((q) => q === c).length * 6;
  });
}

// ---------- SmartBot ----------
// Chỉ dùng thông tin người chơi nhìn thấy: khay mở, Next-Up, khay chờ, đồ trên phòng (kể cả đồ mờ bên dưới).

/** bản sao để tính trước: giấu hàng chờ sau Next-Up */
function imagine(s: GameState): GameState {
  const c = cloneState(s);
  const next = nextUp(s);
  c.queue = next ? [next] : [];
  return c;
}

/** món "chắc ăn": vào khay ngay, không làm khay chờ dài thêm */
function safeMatches(s: GameState, open: number[]): number[] {
  return open.filter((u) => {
    if (s.level.items[u].keyFor || isWrapped(s, u) || trayFor(s, s.level.items[u].cat) < 0) return false;
    const other = partnerOf(s, u);
    return other === null || (!isCovered(s, other) && trayFor(s, s.level.items[other].cat) >= 0);
  });
}

function evaluate(s: GameState, start: GameState): number {
  if (s.over === 'win') return 1e9;
  if (s.over) return -1e9;
  const open = accessibleItems(s);
  const next = nextUp(s);
  let v = (s.doneCount - start.doneCount) * 100;
  v += s.completed.length * 80;
  // ô khay chờ càng đầy càng đắt
  v -= s.waiting.length * s.waiting.length * 7;
  if (next) v += s.waiting.filter((u) => s.level.items[u].cat === next).length * 14;
  v += safeMatches(s, open).length * 45;
  for (const u of open) {
    const it = s.level.items[u];
    if (it.keyFor) v += 60;
    else if (next && it.cat === next) v += 6;
  }
  // đào được thêm món mới
  v += open.length * 3;
  for (let u = 0; u < s.status.length; u++) {
    if (s.status[u] === 'field' && trayFor(s, s.level.items[u].cat) >= 0) v -= blockers(s, u) * 2;
  }
  return v;
}

/** số món còn đè lên (độ sâu cần đào) */
function blockers(s: GameState, uid: number): number {
  const it = s.level.items[uid];
  let n = 0;
  for (const o of s.level.items) {
    if (o.layer > it.layer && s.status[o.uid] === 'field' && Math.abs(o.x - it.x) < 36 && Math.abs(o.y - it.y) < 36) n++;
  }
  return n;
}

/** Beam search vài nước, trả về nước đầu tiên của nhánh tốt nhất. */
export function smartMove(state: GameState, depth = 5, width = 10): Action | null {
  const legal = legalActions(state);
  if (!legal.length) return null;
  // mở tủ, nhặt chìa, bóc giấy: không tốn ô nào
  const free =
    legal.find((a) => 'box' in a) ??
    legal.find((a) => 'uid' in a && state.level.items[a.uid].keyFor) ??
    legal.find((a) => 'uid' in a && isWrapped(state, a.uid));
  if (free) return free;
  const open = legal.map((a) => (a as { uid: number }).uid);
  const safe = safeMatches(state, open);
  if (safe.length) return { uid: safe[0] };

  let beam: { s: GameState; first: Action | null; v: number }[] = [{ s: imagine(state), first: null, v: 0 }];
  let best: { first: Action; v: number } | null = null;
  const seen = new Set<string>();
  for (let d = 0; d < depth && beam.length; d++) {
    const grown: typeof beam = [];
    for (const node of beam) {
      for (const a of legalActions(node.s)) {
        const s = cloneState(node.s);
        perform(s, a);
        const key = s.status.join() + s.waiting.length;
        if (seen.has(key)) continue;
        seen.add(key);
        // ưu tiên kết quả đạt được sớm
        const v = evaluate(s, state) - d * 4;
        const first = node.first ?? a;
        if (!best || v > best.v) best = { first, v };
        if (!s.over) grown.push({ s, first, v });
      }
    }
    beam = grown.sort((a, b) => b.v - a.v).slice(0, width);
  }
  return best?.first ?? legal[0];
}

export interface PlayResult {
  win: boolean;
  peak: number;
  moves: number;
  stuck: boolean;
}

function run(level: LevelDef, choose: (s: GameState) => Action | null): PlayResult {
  const s = createGame(level, 'chill');
  let moves = 0;
  while (!s.over && moves < 400) {
    const a = choose(s);
    if (!a) break;
    perform(s, a);
    moves++;
  }
  return { win: s.over === 'win', peak: s.peakWaiting, moves, stuck: !s.over };
}

export const smartPlay = (level: LevelDef, depth?: number, width?: number): PlayResult => run(level, (s) => smartMove(s, depth, width));

export interface BlindReport {
  winRate: number;
  avgPeak: number;
  stuck: number;
}

/** Bấm ngẫu nhiên một thao tác hợp lệ, lặp `runs` ván. */
export function blindPlay(level: LevelDef, runs = 50, seed = 1): BlindReport {
  const r = rng(level.seed * 31 + seed);
  let wins = 0;
  let peak = 0;
  let stuck = 0;
  for (let n = 0; n < runs; n++) {
    const res = run(level, (s) => {
      const legal = legalActions(s);
      return legal.length ? legal[Math.floor(r() * legal.length)] : null;
    });
    if (res.win) wins++;
    if (res.stuck) stuck++;
    peak += res.peak;
  }
  return { winRate: wins / runs, avgPeak: peak / runs, stuck };
}

/** Người chơi thường: thấy món khớp khay thì bấm, không thì bấm bừa; không tính trước. */
export function matchPlay(level: LevelDef, runs = 50, seed = 2): number {
  const r = rng(level.seed * 17 + seed);
  let wins = 0;
  for (let n = 0; n < runs; n++) {
    const res = run(level, (s) => {
      const legal = legalActions(s);
      const good = legal.filter((a) => 'uid' in a && !s.level.items[a.uid].keyFor && !isWrapped(s, a.uid) && trayFor(s, s.level.items[a.uid].cat) >= 0);
      const pool = good.length ? good : legal;
      return pool.length ? pool[Math.floor(r() * pool.length)] : null;
    });
    if (res.win) wins++;
  }
  return wins / runs;
}

// Kiểm chứng bằng chính engine của game: tìm kiếm độc lập với bộ sinh màn.
import { CATEGORIES } from './catalog';
import { accessibleItems, cloneState, createGame, openContainer, tapItem, trayFor, useMagnet, useUndo } from './engine';
import { rng } from './buildings';
import type { GameState, LevelDef } from './types';

export interface SolveReport {
  ok: boolean;
  divisible: boolean;
  nodes: number;
  peak: number;
  moves: number;
  playouts: number;
  softlocks: number;
}

export function countsDivisible(level: LevelDef): boolean {
  return (
    CATEGORIES.every((c) => level.items.filter((i) => i.cat === c).length % 6 === 0) &&
    CATEGORIES.every(
      (c) => level.items.filter((i) => i.cat === c).length === level.queue.filter((q) => q === c).length * 6,
    )
  );
}

function openAll(s: GameState) {
  for (const c of s.level.containers) openContainer(s, c.id);
}

export function solve(level: LevelDef, nodeLimit = 60000): { ok: boolean; nodes: number; peak: number; moves: number } {
  const start = createGame(level, 'chill');
  openAll(start);
  const seen = new Set<string>();
  let nodes = 0;
  const stack: { s: GameState; moves: number }[] = [{ s: start, moves: 0 }];
  while (stack.length && nodes < nodeLimit) {
    const { s, moves } = stack.pop()!;
    if (s.over === 'win') return { ok: true, nodes, peak: s.peakWaiting, moves };
    if (s.over) continue;
    const key = s.status.map((x) => x[0]).join('');
    if (seen.has(key)) continue;
    seen.add(key);
    nodes++;
    const open = accessibleItems(s);
    const match = open.find((u) => trayFor(s, level.items[u].cat) >= 0);
    // món khớp khay đang mở luôn an toàn để nhặt; chỉ rẽ nhánh khi buộc phải gửi khay chờ
    const choices = match !== undefined ? [match] : rankParking(s, open);
    for (let i = choices.length - 1; i >= 0; i--) {
      const next = cloneState(s);
      tapItem(next, choices[i]);
      stack.push({ s: next, moves: moves + 1 });
    }
  }
  return { ok: false, nodes, peak: -1, moves: 0 };
}

function rankParking(s: GameState, open: number[]): number[] {
  const score = (uid: number) => {
    const trial = cloneState(s);
    trial.status[uid] = 'done';
    const gain = accessibleItems(trial).filter((u) => trayFor(s, s.level.items[u].cat) >= 0).length;
    const q = s.queue.indexOf(s.level.items[uid].cat);
    return gain * 100 - (q < 0 ? 50 : q);
  };
  return open
    .map((u) => ({ u, v: score(u) }))
    .sort((a, b) => b.v - a.v)
    .map((x) => x.u);
}

/** Chơi ngẫu nhiên (có hoàn tác, nam châm): mọi ván phải kết thúc bằng thắng hoặc thua, không kẹt. */
export function softlockCheck(level: LevelDef, runs = 40): number {
  let stuck = 0;
  for (let n = 0; n < runs; n++) {
    const r = rng(level.seed * 13 + n);
    const s = createGame(level, 'chill');
    let steps = 0;
    while (!s.over && steps++ < 600) {
      const closed = level.containers.filter((c) => !s.opened[c.id]);
      const open = accessibleItems(s);
      if (closed.length && (!open.length || r() < 0.15)) openContainer(s, closed[0].id);
      else if (r() < 0.02) useUndo(s);
      else if (r() < 0.02) useMagnet(s);
      else if (open.length) {
        const good = open.filter((u) => trayFor(s, level.items[u].cat) >= 0);
        const pool = good.length && r() < 0.7 ? good : open;
        tapItem(s, pool[Math.floor(r() * pool.length)]);
      } else break;
    }
    if (!s.over) stuck++;
  }
  return stuck;
}

export function verify(level: LevelDef): SolveReport {
  const divisible = countsDivisible(level);
  const res = solve(level);
  const playouts = 40;
  const softlocks = softlockCheck(level, playouts);
  return { ...res, ok: res.ok && divisible && softlocks === 0, divisible, playouts, softlocks };
}

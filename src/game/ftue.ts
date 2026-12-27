// Hướng dẫn 15 giây ở Tiệm 1 (Chạm lò → Kéo ghép → Bấm Giao), mở dần giao diện và gợi ý khi đứng yên.
// Thuần logic: bước hiện tại luôn suy ra từ bàn, nên tải lại giữa chừng vẫn đi tiếp được.
import { itemKey, nextItem, SHOPS } from './mergeChains';
import { canMerge, drop, energyNow, genResting, mergePairs, nearestEmpty, neighbors, orderSources } from './mergeEngine';
import { CELLS, type Energy, type ItemKey, type ShopState } from './mergeTypes';
import type { SaveData } from './types';

const MAIN = SHOPS[0].main;
/** món lò nhả ra trong hướng dẫn: cấp 2, ghép ra đúng món Đơn #1 đòi */
export const FTUE_ITEM: ItemKey = itemKey(MAIN, 2);

export type FtueStep = { kind: 'tap'; cell: number } | { kind: 'merge'; from: number; to: number } | { kind: 'serve'; order: number };

const at = (s: ShopState, id: ItemKey) => s.board.flatMap((c, i) => (c?.t === 'item' && c.id === id ? [i] : []));
/** máy sinh chuỗi chính (Lò bánh) */
export const oven = (s: ShopState) => s.board.findIndex((c) => c?.t === 'gen' && c.g === SHOPS[0].gens[0]);

export function ftueStep(s: ShopState): FtueStep | null {
  if (s.shop !== 0 || s.served > 0) return null;
  const first = s.orders.find((o) => o.n === 0);
  if (!first) return null;
  if (orderSources(s, first)) return { kind: 'serve', order: 0 };
  const have = at(s, FTUE_ITEM);
  // đi từ món mới nhả (ô cuối) sang món có sẵn
  if (have.length >= 2) return { kind: 'merge', from: have[have.length - 1], to: have[0] };
  const cell = oven(s);
  return cell < 0 ? null : { kind: 'tap', cell };
}

/** ô món mới sẽ rơi vào: sát cạnh món cùng cấp để kéo một cái là ghép */
function landing(s: ShopState, gen: number) {
  for (const mate of at(s, FTUE_ITEM)) {
    const free = neighbors(mate).filter((n) => !s.board[n]);
    // ưu tiên ô phía dưới / hai bên, không che đường bay từ lò
    if (free.length) return free[free.length > 1 && free[0] < mate ? 1 : 0];
  }
  return nearestEmpty(s, gen);
}

/** cú chạm lò có kịch bản: luôn ra đúng một món chuỗi chính, không nhánh phụ, không quá nhiệt */
export function ftueSpawn(s: ShopState, gen: number, energy: Energy, now: number): { at: number; energy: Energy } | null {
  const cell = landing(s, gen);
  const e = energyNow(energy, now);
  if (cell === null || e.value < 1) return null;
  s.board[cell] = { t: 'item', id: FTUE_ITEM };
  s.spent = (s.spent ?? 0) + 1;
  return { at: cell, energy: { value: e.value - 1, at: e.at === 0 ? now : e.at } };
}

/** bước phụ 2b: một cú thả trùng món vào túi giấy ngay bên cạnh, để thấy ô khóa mở miễn phí */
export function ftueUnwrap(s: ShopState): { from: number; to: number } | null {
  for (let from = 0; from < CELLS; from++) {
    const a = s.board[from];
    if (a?.t !== 'item' || a.id === FTUE_ITEM || !a.id.startsWith(`${MAIN}-`)) continue;
    const to = neighbors(from).find((n) => s.board[n]?.t === 'wrap' && canMerge(s, from, n));
    if (to !== undefined) return { from, to };
  }
  return null;
}

// ---------- mở dần giao diện ----------

/** 0: chưa chốt đơn nào · 1: xong đơn 1 · 2: đầy đủ */
export function uiStage(save: SaveData, s: ShopState): 0 | 1 | 2 {
  if (save.uiFull || save.merge.cleared.length || s.shop !== 0) return 2;
  return s.served >= 2 ? 2 : s.served >= 1 ? 1 : 0;
}

// ---------- gợi ý khi đứng yên ----------

const ready = (s: ShopState) => s.orders.filter((o) => orderSources(s, o)).length;

/**
 * Hai ô nên gợi ý: (a) cặp ghép làm xong một đơn, (b) cặp mở được ô khóa,
 * (c) cặp bất kỳ, (d) hết cặp thì một Máy Sinh Đồ đang rảnh.
 */
export function idleHint(s: ShopState, now: number): number[] {
  // hai món mở thì thả chiều nào cũng được: xét cả hai, chiều thả quyết định ô nào bị tác động
  const moves = mergePairs(s).flatMap(([a, b]) => (s.board[b]?.t === 'item' ? [[a, b], [b, a]] : [[a, b]]));
  const before = ready(s);
  const finishes = moves.find(([a, b]) => {
    const copy: ShopState = { ...s, board: s.board.slice() };
    return nextItem((s.board[a] as { id: ItemKey }).id) !== null && !!drop(copy, a, b) && ready(copy) > before;
  });
  if (finishes) return finishes;
  const unlocks = moves.find(([, b]) => s.board[b]?.t !== 'item' || neighbors(b).some((n) => ['crate', 'glass'].includes(s.board[n]?.t ?? '')));
  if (unlocks) return unlocks;
  if (moves.length) return moves[0];
  const gen = s.board.findIndex((c) => c?.t === 'gen' && !genResting(c, now));
  return gen < 0 ? [] : [gen];
}

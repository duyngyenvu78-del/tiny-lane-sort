// Hướng dẫn tân thủ ở Tiệm 1: ba bước bàn tay (Bấm Lò → Ghép đôi → Giao đơn), không chữ.
// Thuần logic: bước hiện tại luôn suy ra từ bàn, nên tải lại giữa chừng vẫn đi tiếp được.
import { itemKey, SHOPS } from './mergeChains';
import { energyNow, nearestEmpty, neighbors, orderSources } from './mergeEngine';
import { type Energy, type ItemKey, type ShopState } from './mergeTypes';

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

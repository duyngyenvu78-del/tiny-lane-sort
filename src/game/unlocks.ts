// Mốc mở công tắc ⚡: ×2 từ đơn thứ 3 của Tiệm 1, ×4 từ Tiệm 2.
import type { Boost, MergeSave } from './mergeTypes';

export function unlockedBoosts(m: MergeSave, served: number): Boost[] {
  const past = m.cleared.includes(0) || m.shop > 0;
  if (past) return [1, 2, 4];
  return served >= 2 ? [1, 2] : [1];
}

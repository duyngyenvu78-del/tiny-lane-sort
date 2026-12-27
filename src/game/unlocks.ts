// Mốc mở công tắc ⚡: ×2 từ đơn thứ 3 của Tiệm 1, ×4 từ Tiệm 2.
import type { Boost, MergeSave, ToolId } from './mergeTypes';

export function unlockedBoosts(m: MergeSave, served: number): Boost[] {
  const past = m.cleared.includes(0) || m.shop > 0;
  if (past) return [1, 2, 4];
  return served >= 2 ? [1, 2] : [1];
}

/** đạo cụ được tặng một lần khi lần đầu vào tiệm: Kéo ở Tiệm 3, Sao ở Tiệm 6 */
export const TOOL_GIFTS: { shop: number; tool: ToolId }[] = [
  { shop: 2, tool: 'split' },
  { shop: 5, tool: 'star' },
];

/** tiệm xa nhất người chơi đã mở */
export const reached = (m: MergeSave) => Math.max(m.shop, ...m.cleared.map((c) => c + 1), 0);

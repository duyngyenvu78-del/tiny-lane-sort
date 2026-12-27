// Kịch bản đơn của từng ca. Cố định để cân bằng được bằng balance-sim.
import type { ItemKey, ShopId } from './mergeTypes';

export interface OrderSpec {
  items: ItemKey[];
  vip?: boolean;
}

/** số khách đứng quầy cùng lúc */
export const ACTIVE_ORDERS = [2, 3, 3];

export const SHIFTS: Record<ShopId, OrderSpec[]> = {
  // Tiệm Bánh Sớm — 5 đơn
  0: [
    { items: ['bake-4'] },
    { items: ['bake-4', 'candy-2'] },
    { items: ['bake-5', 'bake-3'] },
    { items: ['bake-5', 'candy-3'] },
    { items: ['bake-6', 'bake-4'] },
  ],
  // Góc Trà & Sách — 7 đơn
  1: [
    { items: ['tea-3'] },
    { items: ['tea-4'] },
    { items: ['book-2', 'tea-3'] },
    { items: ['tea-5'] },
    { items: ['tea-4', 'book-2'] },
    { items: ['tea-5', 'tea-3'] },
    { items: ['tea-5', 'book-3'], vip: true },
  ],
  // Sạp Hoa & Gốm — 9 đơn
  2: [
    { items: ['flower-3'] },
    { items: ['flower-4'] },
    { items: ['ribbon-2', 'flower-3'] },
    { items: ['flower-5'] },
    { items: ['flower-4', 'ribbon-2'] },
    { items: ['flower-5', 'ribbon-3'], vip: true },
    { items: ['flower-5'] },
    { items: ['flower-4', 'ribbon-2'] },
    { items: ['flower-6'], vip: true },
  ],
};

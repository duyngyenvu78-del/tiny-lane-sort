// Kịch bản đơn của từng ca. Cố định để cân bằng được bằng balance-sim.
import { ENDLESS, nightShops, SHOPS } from './mergeChains';
import { rng } from './rng';
import type { ItemKey, ShopId } from './mergeTypes';

export interface OrderSpec {
  items: ItemKey[];
  vip?: boolean;
}

/** số khách đứng quầy cùng lúc */
export const ACTIVE_ORDERS = [2, 3, 3, 3, 3, 3, 3, 3, 3, 3];

const FIRST: Record<number, OrderSpec[]> = {
  // Tiệm Bánh Sớm — 5 đơn
  0: [
    // đơn đầu đời: đúng món vừa ghép ra trong hướng dẫn
    { items: ['bake-3'] },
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
  // Quán Cà Phê Mưa
  3: [
    { items: ['coffee-3'] },
    { items: ['coffee-4'] },
    { items: ['cookie-2', 'coffee-3'] },
    { items: ['coffee-5'] },
    { items: ['coffee-4', 'cookie-2'] },
    { items: ['coffee-5', 'cookie-3'], vip: true },
    { items: ['coffee-4', 'cookie-2'] },
    { items: ['coffee-6'], vip: true },
  ],
  // Quầy Bếp Đèn Lồng — nhiều đơn đôi
  4: [
    { items: ['feast-3'] },
    { items: ['feast-3', 'lamp-2'] },
    { items: ['feast-4', 'feast-3'] },
    { items: ['feast-4', 'lamp-2'] },
    { items: ['lamp-3', 'feast-3'] },
    { items: ['feast-4', 'feast-4'] },
    { items: ['feast-5', 'lamp-3'], vip: true },
    { items: ['feast-4', 'lamp-2'] },
    { items: ['feast-5', 'lamp-2'], vip: true },
  ],
  // Xưởng Gốm Sứ
  5: [
    { items: ['clay-4'] },
    { items: ['clay-3', 'brush-2'] },
    { items: ['clay-5'] },
    { items: ['clay-4', 'brush-2'] },
    { items: ['clay-4', 'brush-3'] },
    { items: ['brush-3', 'clay-4'] },
    { items: ['clay-6'], vip: true },
    { items: ['clay-4', 'brush-2'] },
    { items: ['clay-5', 'brush-3'], vip: true },
  ],
  // Quầy Kem Biển
  6: [
    { items: ['ice-4'] },
    { items: ['ice-3', 'card-2'] },
    { items: ['ice-5'] },
    { items: ['ice-4', 'card-2'] },
    { items: ['ice-4', 'card-3'] },
    { items: ['ice-4', 'card-3'] },
    { items: ['ice-6'], vip: true },
    { items: ['ice-5', 'card-2'] },
    { items: ['ice-5', 'card-3'], vip: true },
  ],
  // Sạp Vỏ Ốc
  7: [
    { items: ['shell-4'] },
    { items: ['shell-3', 'pearl-3'] },
    { items: ['shell-5'] },
    { items: ['shell-3', 'pearl-2'] },
    { items: ['shell-4', 'pearl-3'] },
    { items: ['shell-4', 'pearl-3'] },
    { items: ['shell-6'], vip: true },
    { items: ['shell-4', 'pearl-3'] },
    { items: ['shell-5', 'pearl-3'], vip: true },
  ],
  // Nhà Kính Mây
  8: [
    { items: ['cloud-4'] },
    { items: ['cloud-3', 'wing-2'] },
    { items: ['cloud-5'] },
    { items: ['cloud-4', 'wing-3'] },
    { items: ['cloud-4', 'wing-2'] },
    { items: ['cloud-6'], vip: true },
    { items: ['cloud-4', 'wing-2'] },
    { items: ['cloud-5', 'wing-3'], vip: true },
    { items: ['cloud-4', 'wing-3'] },
    { items: ['cloud-6'], vip: true },
  ],
};

const NIGHT_ORDERS = 6;

/** đơn VIP của một đêm, lấy từ ba chuỗi đang mở; cùng đêm thì cùng đơn */
function nightOrders(night: number): OrderSpec[] {
  const r = rng(night * 977 + 13);
  const mains = nightShops(night).map((s) => s.main);
  const pick = (k: number, level: number): ItemKey => `${mains[(k + night) % 3]}-${level}`;
  return [
    [pick(0, 4)], [pick(1, 3), pick(2, 3)], [pick(2, 4)], [pick(0, 4)], [pick(1, 3), pick(0, 3)], [pick(2, 5)],
  ].slice(0, NIGHT_ORDERS).map((items, i) => ({ items: i % 2 && r() < 0.5 ? [...items].reverse() : items, vip: true }));
}

/** kịch bản đơn của một ca */
export const shiftOrders = (shop: ShopId, night = 0): OrderSpec[] => (shop === ENDLESS ? nightOrders(night) : FIRST[shop]);
/** mọi món từng được gọi ở một tiệm (để ghi bù Sổ Tay) */
export const shopOrderItems = (shop: ShopId): ItemKey[] => (shop < SHOPS.length ? FIRST[shop].flatMap((o) => o.items) : []);

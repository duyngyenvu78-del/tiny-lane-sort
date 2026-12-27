// Kiểu dữ liệu của lõi Merge-2. Thuần TS (không DOM) để chạy được trong scripts/balance-sim.mjs.
import type { MascotId } from './types';

export const COLS = 7;
export const ROWS = 8;
export const CELLS = COLS * ROWS;
export const BAG_SIZE = 4;

export type ChainId = 'bake' | 'candy' | 'tea' | 'book' | 'flower' | 'ribbon';
export type ItemKey = `${ChainId}-${number}`;
export type GenId = 'oven' | 'flourbin' | 'kettle' | 'bookcart' | 'seedcart' | 'kiln';
export type ShopId = 0 | 1 | 2;

/** món thường */
export interface ItemCell {
  t: 'item';
  id: ItemKey;
}
/** Máy Sinh Đồ: `uses` lần nhả từ lúc hồi xong, `until` = mốc hết hồi chiêu */
export interface GenCell {
  t: 'gen';
  g: GenId;
  uses: number;
  until: number;
}
/** ô bọc giấy kraft, lộ bóng mờ món `id` bên dưới */
export interface WrapCell {
  t: 'wrap';
  id: ItemKey;
}
/** bản sao bọc bong bóng: `left` ms còn lại, chỉ chạy khi đang chơi */
export interface BubbleCell {
  t: 'bubble';
  id: ItemKey;
  left: number;
}
export type Cell = ItemCell | GenCell | WrapCell | BubbleCell | null;

/** hệ số năng lượng mỗi lần chạm Máy Sinh Đồ */
export type Boost = 1 | 2 | 4;

/** Chuỗi Đỏ Lửa: cấp 1..3, `heat` ms trước khi nguội, `rush` lượt chạm còn được nâng cấp miễn phí */
export interface Streak {
  level: number;
  heat: number;
  rush: number;
}

/** Sổ Tay Phố Nhỏ: món đã từng có và món đã nhận thưởng */
export interface Album {
  found: ItemKey[];
  claimed: ItemKey[];
}

export interface Order {
  /** thứ tự trong ca (0..n-1) */
  n: number;
  items: ItemKey[];
  mascot: MascotId;
  vip: boolean;
  /** tổng thời gian thanh tiền bo (ms) và phần còn lại */
  tipMs: number;
  tipLeft: number;
}

export interface ShopState {
  shop: ShopId;
  board: Cell[];
  bag: (ItemKey | null)[];
  /** các đơn đang đứng quầy */
  orders: Order[];
  /** số đơn đã gọi ra / đã giao trong ca này */
  called: number;
  served: number;
  /** tiền hàng và tiền bo của ca (đã cộng vào ví, giữ lại để in hóa đơn) */
  goods: number;
  tips: number;
  /** đã nhận hóa đơn chốt ca */
  claimed: boolean;
  /** chuỗi lửa cao nhất và số lần được nâng cấp miễn phí trong ca */
  bestStreak?: number;
  feverUps?: number;
}

export interface Energy {
  value: number;
  /** mốc thời gian tính hồi năng lượng */
  at: number;
}

export interface MergeSave {
  shop: ShopId;
  /** bàn của từng tiệm: đổi tiệm là cất nguyên bàn cũ (kèm Máy Sinh Đồ) */
  shops: Partial<Record<ShopId, ShopState>>;
  /** tiệm đã chốt ca ít nhất một lần */
  cleared: ShopId[];
}

// Kiểu dữ liệu của lõi Merge-2. Thuần TS (không DOM) để chạy được trong scripts/balance-sim.mjs.
import type { MascotId } from './types';

export const COLS = 7;
export const ROWS = 8;
export const CELLS = COLS * ROWS;
export const BAG_SIZE = 4;

export type ChainId =
  | 'bake' | 'candy' | 'tea' | 'book' | 'flower' | 'ribbon'
  | 'coffee' | 'cookie' | 'feast' | 'lamp' | 'clay' | 'brush'
  | 'ice' | 'card' | 'shell' | 'pearl' | 'cloud' | 'wing';
export type ItemKey = `${ChainId}-${number}`;
export type GenId =
  | 'oven' | 'flourbin' | 'kettle' | 'bookcart' | 'seedcart' | 'kiln'
  | 'roaster' | 'cookiejar' | 'steamer' | 'lampdesk' | 'wheel' | 'paintbox'
  | 'icecart' | 'postbox' | 'tidepail' | 'oyster' | 'cloudpot' | 'cocoon';
/** 0–8: chín tiệm; 9: Phố Đêm Vô Tận */
export type ShopId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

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
  /** mốc các cú chạm gần đây, cho Lò Quá Nhiệt */
  taps?: number[];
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
/** thùng gỗ đóng nắp: ghép ở ô liền kề `hp` lần thì bung */
export interface CrateCell {
  t: 'crate';
  id: ItemKey;
  hp: number;
}
/** chụp kính 2 lớp: ghép sát cạnh làm nứt rồi vỡ; thả món trùng vào là phá ngay */
export interface GlassCell {
  t: 'glass';
  id: ItemKey;
  hp: number;
}
/** Máy Chế Biến của tiệm `home`: nạp một món cấp 3 được một mẻ `left` lượt nhả, mỗi ca `batches` mẻ */
export interface ConvCell {
  t: 'conv';
  home: number;
  left: number;
  batches: number;
}
/** bột thừa văng ra khi lò quá nhiệt: chạm hoặc ghép sát cạnh để dọn */
export interface ScrapCell {
  t: 'scrap';
}
export type Cell = ItemCell | GenCell | WrapCell | BubbleCell | CrateCell | GlassCell | ConvCell | ScrapCell | null;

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

/** đạo cụ chiến thuật */
export type ToolId = 'star' | 'split' | 'mallet' | 'cooler' | 'chest';
export type Tools = Record<ToolId, number>;

/** Thanh Mốc Sự Kiện Mini: `id` = số chu kỳ, `claimed` = số mốc đã trao */
export interface EventState {
  id: number;
  points: number;
  claimed: number;
}

export type QuestKind = 'merge' | 'serve' | 'unwrap' | 'spawn';
export interface Quest {
  kind: QuestKind;
  goal: number;
  done: number;
}
export interface Daily {
  date: string;
  quests: Quest[];
  /** đã mở Rương Bất Ngờ */
  opened: boolean;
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
  /** Phố Đêm: đêm thứ mấy (quyết định Máy Sinh Đồ và đơn) */
  night?: number;
  /** năng lượng đã dùng trong ca (chấm Sao Hiệu Suất) */
  spent?: number;
  /** số thứ tự của Đơn Nóng */
  hot?: number;
  /** phiên bản bố cục bàn */
  v?: number;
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

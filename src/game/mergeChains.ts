// Ba tiệm của Tòa 1 · Phố Nắng Mai: chuỗi món, Máy Sinh Đồ và luật số.
import type { ChainId, GenId, ItemKey, ShopId } from './mergeTypes';

export const CHAIN_MAX: Record<ChainId, number> = { bake: 6, candy: 4, tea: 6, book: 4, flower: 6, ribbon: 4 };

export interface ShopDef {
  id: ShopId;
  /** khóa i18n floor.* */
  key: 'bakery' | 'grocery' | 'attic';
  main: ChainId;
  side: ChainId;
  gens: GenId[];
  /** vàng thưởng khi chốt ca lần đầu */
  bonus: number;
}

export const SHOPS: ShopDef[] = [
  { id: 0, key: 'bakery', main: 'bake', side: 'candy', gens: ['oven', 'flourbin'], bonus: 80 },
  { id: 1, key: 'grocery', main: 'tea', side: 'book', gens: ['kettle', 'bookcart'], bonus: 120 },
  { id: 2, key: 'attic', main: 'flower', side: 'ribbon', gens: ['seedcart', 'kiln'], bonus: 180 },
];

export const RULES = {
  energyMax: 100,
  /** +1⚡ mỗi ngần này ms */
  energyMs: 60_000,
  /** mở tiệm mới được tặng thêm năng lượng */
  openEnergy: 50,
  sideRate: 0.15,
  /** tỉ lệ văng thẳng C2 */
  level2Rate: 0.1,
  /** Máy Sinh Đồ nhả ngần này lần thì nghỉ */
  genUses: 18,
  genRestMs: 45_000,
  undoMs: 5_000,
  /** tiền bo tối thiểu / tối đa khi thanh còn vàng */
  tipMin: 0.3,
  tipMax: 0.5,
  /** ×4 nổ tia vàng ra thẳng C4 */
  jackpotRate: 0.09,
  /** video nạp năng lượng */
  adEnergy: 25,
  /** thanh lửa nguội sau ngần này ms đang chơi */
  fireMs: 75_000,
  rushTaps: 3,
  /** ghép ra ≥ C4 có ngần này cơ hội văng bản sao */
  bubbleRate: 0.22,
  bubbleMs: 60_000,
  bubbleCoins: 2,
};

/** thưởng Sổ Tay theo cấp 1..6 */
const ALBUM_COINS = [0, 5, 8, 12, 18, 28, 40];
const ALBUM_ENERGY = [0, 1, 1, 2, 3, 4, 5];
export const albumReward = (id: ItemKey) => ({ coins: ALBUM_COINS[parseItem(id).level], energy: ALBUM_ENERGY[parseItem(id).level] });

/** theo cấp 1..6 */
const ORDER_VALUE = [0, 4, 9, 18, 36, 72, 150];
const SELL_VALUE = [0, 1, 2, 4, 8, 16, 32];

export const parseItem = (id: ItemKey): { chain: ChainId; level: number } => {
  const i = id.lastIndexOf('-');
  return { chain: id.slice(0, i) as ChainId, level: Number(id.slice(i + 1)) };
};
export const itemKey = (chain: ChainId, level: number): ItemKey => `${chain}-${level}`;
export const isItemKey = (v: unknown): v is ItemKey => {
  if (typeof v !== 'string') return false;
  const { chain, level } = parseItem(v as ItemKey);
  return chain in CHAIN_MAX && Number.isInteger(level) && level >= 1 && level <= CHAIN_MAX[chain];
};
/** cấp kế tiếp, null nếu đã tối đa */
export const nextItem = (id: ItemKey): ItemKey | null => {
  const { chain, level } = parseItem(id);
  return level < CHAIN_MAX[chain] ? itemKey(chain, level + 1) : null;
};
export const orderValue = (id: ItemKey) => ORDER_VALUE[parseItem(id).level];
export const sellValue = (id: ItemKey) => SELL_VALUE[parseItem(id).level];

export const ALL_ITEMS: ItemKey[] = (Object.keys(CHAIN_MAX) as ChainId[]).flatMap((c) => Array.from({ length: CHAIN_MAX[c] }, (_, i) => itemKey(c, i + 1)));

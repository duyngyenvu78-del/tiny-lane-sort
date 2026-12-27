// Chín tiệm của 3 tòa + Phố Đêm: chuỗi món, Máy Sinh Đồ và luật số.
import type { ChainId, GenId, ItemKey, ShopId } from './mergeTypes';

/** chuỗi chính 6 cấp, chuỗi phụ 4 cấp */
export const CHAIN_MAX: Record<ChainId, number> = {
  bake: 6, candy: 4, tea: 6, book: 4, flower: 6, ribbon: 4,
  coffee: 6, cookie: 4, feast: 6, lamp: 4, clay: 6, brush: 4,
  ice: 6, card: 4, shell: 6, pearl: 4, cloud: 6, wing: 4,
};

export type ShopKey = 'bakery' | 'grocery' | 'attic' | 'drinkbar' | 'snacks' | 'rooftop' | 'beach' | 'workshop' | 'keepsake' | 'night';

export interface ShopDef {
  id: ShopId;
  /** khóa i18n floor.* */
  key: ShopKey;
  main: ChainId;
  side: ChainId;
  gens: GenId[];
  /** vàng thưởng khi chốt ca lần đầu */
  bonus: number;
  /** tỉ lệ văng bong bóng riêng của tiệm */
  bubbleRate?: number;
}

export const SHOPS: ShopDef[] = [
  { id: 0, key: 'bakery', main: 'bake', side: 'candy', gens: ['oven', 'flourbin'], bonus: 80 },
  { id: 1, key: 'grocery', main: 'tea', side: 'book', gens: ['kettle', 'bookcart'], bonus: 120 },
  { id: 2, key: 'attic', main: 'flower', side: 'ribbon', gens: ['seedcart', 'kiln'], bonus: 180 },
  { id: 3, key: 'drinkbar', main: 'coffee', side: 'cookie', gens: ['roaster', 'cookiejar'], bonus: 240 },
  { id: 4, key: 'snacks', main: 'feast', side: 'lamp', gens: ['steamer', 'lampdesk'], bonus: 300 },
  { id: 5, key: 'rooftop', main: 'clay', side: 'brush', gens: ['wheel', 'paintbox'], bonus: 380 },
  { id: 6, key: 'beach', main: 'ice', side: 'card', gens: ['icecart', 'postbox'], bonus: 450 },
  { id: 7, key: 'workshop', main: 'shell', side: 'pearl', gens: ['tidepail', 'oyster'], bonus: 540, bubbleRate: 0.28 },
  { id: 8, key: 'keepsake', main: 'cloud', side: 'wing', gens: ['cloudpot', 'cocoon'], bonus: 700 },
];

export const ENDLESS: ShopId = 9;
export const NIGHT_BONUS = 250;

/** Phố Đêm: mỗi đêm ba tiệm ở ba tòa khác nhau cùng mở, mỗi tiệm góp một máy */
export const nightShops = (night: number) => [night % 3, 3 + ((night + 1) % 3), 6 + ((night + 2) % 3)].map((i) => SHOPS[i]);

/** Máy Sinh Đồ thuộc tiệm nào thì nhả chuỗi của tiệm đó */
export const genShop = (g: GenId) => SHOPS.find((s) => s.gens.includes(g))!;

export const shopKey = (id: ShopId): ShopKey => (id === ENDLESS ? 'night' : SHOPS[id].key);
/** tòa 0..2 (Phố Đêm dùng tông đèn lồng) */
export const buildingOf = (id: ShopId) => (id === ENDLESS ? 1 : Math.floor(id / 3));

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
  /** Đơn Nóng: tiền bo nhân thêm */
  hotTip: 1.25,
  /** Máy Chế Biến: số mẻ mỗi ca, số lượt mỗi mẻ (tối thiểu), cơ hội được thêm 1 lượt */
  convBatches: 2,
  convUses: 3,
  convBonusRate: 0.35,
  /** Lò Quá Nhiệt: ≥ `heatRed` cú chạm trong `heatMs` là vào vùng đỏ */
  heatMs: 6_000,
  heatRed: 5,
  heatMax: 6,
  heatSide: 0.15,
  heatScrap: 0.2,
  /** ngần này bản sao cấp thấp nằm không thì Máy Sinh đổi hướng */
  glut: 4,
};

/** Máy Chế Biến từ Tiệm 2, Chụp Kính từ Tiệm 4, Lò Quá Nhiệt từ Tiệm 5 */
export const hasHeat = (shop: ShopId) => shop >= 4;

/** [3★, 2★]: tổng ⚡ tối đa mỗi ca; hiệu chỉnh bằng scripts/balance-sim.mjs */
export const PAR: [number, number][] = [[28, 40], [30, 45], [36, 55], [38, 55], [42, 60], [48, 70], [50, 75], [48, 72], [60, 95], [30, 45]];
export const shiftStars = (shop: ShopId, spent: number) => (spent <= PAR[shop][0] ? 3 : spent <= PAR[shop][1] ? 2 : 1);
/** túi Vàng theo số sao */
export const starBonus = (shop: ShopId, stars: number) => (stars === 3 ? 40 + shop * 10 : stars === 2 ? 20 + shop * 5 : 0);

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

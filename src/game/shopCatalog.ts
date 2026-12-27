// Dữ liệu cửa hàng. Hai luật thanh toán:
//   'coin_or_ad' — mua bằng vàng HOẶC xem đủ `videos` video (tiến độ lưu dần)
//   'coin_only'  — hàng VIP, chỉ mua bằng vàng
import type { TKey } from '../i18n';
import type { ToolId } from './mergeTypes';
import type { BoardSkin, SaveData } from './types';

export type Payment = 'coin_or_ad' | 'coin_only';
export type Rarity = 'common' | 'nice' | 'gorgeous' | 'promax';

export type AccessoryId =
  | 'strawHat' | 'terracottaBow' | 'catEars' | 'roundGlasses' | 'sageWreath' | 'chefHat'
  | 'meteorCrown' | 'rainbowHalo' | 'lanternWizard' | 'goldDragon' | 'crystalWings'
  // món của bản trước: không bán nữa, ai đã mua vẫn đeo được
  | 'sunglasses' | 'tinyCrown' | 'lanternFrame';
export type FrameId = 'wood' | 'mint' | 'strawberry' | 'sakura' | 'galaxy' | 'royal';
export type TapFxId = 'bubble' | 'leaf' | 'fireworks' | 'gems';

interface Base {
  id: string;
  name: TKey;
  payment: Payment;
  price: number;
  /** số video cần xem (chỉ với coin_or_ad) */
  videos: number;
  rarity: Rarity;
  legacy?: boolean;
}
export type ShopItem = Base &
  (
    | { kind: 'boardSkin'; skin: BoardSkin }
    | { kind: 'tool'; tool: ToolId }
    | { kind: 'bagSlots'; slots: number }
    | { kind: 'accessory'; acc: AccessoryId }
    | { kind: 'frame'; frame: FrameId }
    | { kind: 'tapFx'; fx: TapFxId }
  );

const skin = (s: BoardSkin, payment: Payment, price: number, videos: number, rarity: Rarity): ShopItem => ({
  id: `skin.${s}`, kind: 'boardSkin', skin: s, name: `skin.${s}`, payment, price, videos, rarity,
});
const tool = (t: ToolId, price: number, videos: number, rarity: Rarity): ShopItem => ({
  id: `tool.${t}`, kind: 'tool', tool: t, name: `tool.${t}`, payment: 'coin_or_ad', price, videos, rarity,
});
const bagSlots = (slots: number, payment: Payment, price: number, videos: number, rarity: Rarity): ShopItem => ({
  id: `bag.${slots}`, kind: 'bagSlots', slots, name: 'shop.bagSlots', payment, price, videos, rarity,
});
const accessory = (acc: AccessoryId, payment: Payment, price: number, videos: number, rarity: Rarity, legacy?: boolean): ShopItem => ({
  id: acc, kind: 'accessory', acc, name: `acc.${acc}`, payment, price, videos, rarity, legacy,
});
const frame = (f: FrameId, payment: Payment, price: number, videos: number, rarity: Rarity): ShopItem => ({
  id: `frame.${f}`, kind: 'frame', frame: f, name: `frame.${f}`, payment, price, videos, rarity,
});
const tapFx = (fx: TapFxId, payment: Payment, price: number, videos: number, rarity: Rarity): ShopItem => ({
  id: `fx.${fx}`, kind: 'tapFx', fx, name: `tapfx.${fx}`, payment, price, videos, rarity,
});

export const SHOP_ITEMS: ShopItem[] = [
  skin('oak', 'coin_or_ad', 0, 0, 'common'),
  skin('terrazzo', 'coin_or_ad', 400, 4, 'nice'),
  skin('marble', 'coin_only', 1100, 0, 'promax'),
  tool('split', 120, 1, 'common'),
  tool('star', 200, 2, 'nice'),
  bagSlots(6, 'coin_or_ad', 350, 5, 'nice'),
  bagSlots(8, 'coin_only', 900, 0, 'gorgeous'),

  accessory('strawHat', 'coin_or_ad', 100, 2, 'common'),
  accessory('terracottaBow', 'coin_or_ad', 120, 2, 'common'),
  accessory('catEars', 'coin_or_ad', 150, 3, 'common'),
  accessory('roundGlasses', 'coin_or_ad', 180, 3, 'nice'),
  accessory('sageWreath', 'coin_or_ad', 220, 4, 'nice'),
  accessory('chefHat', 'coin_or_ad', 200, 3, 'nice'),
  accessory('meteorCrown', 'coin_only', 650, 0, 'promax'),
  accessory('rainbowHalo', 'coin_only', 780, 0, 'promax'),
  accessory('lanternWizard', 'coin_only', 720, 0, 'gorgeous'),
  accessory('goldDragon', 'coin_only', 950, 0, 'promax'),
  accessory('crystalWings', 'coin_only', 1200, 0, 'promax'),
  accessory('sunglasses', 'coin_or_ad', 180, 3, 'nice', true),
  accessory('tinyCrown', 'coin_or_ad', 350, 4, 'nice', true),
  accessory('lanternFrame', 'coin_or_ad', 300, 4, 'nice', true),

  frame('wood', 'coin_or_ad', 0, 0, 'common'),
  frame('mint', 'coin_or_ad', 160, 3, 'common'),
  frame('strawberry', 'coin_or_ad', 190, 3, 'nice'),
  frame('sakura', 'coin_only', 680, 0, 'gorgeous'),
  frame('galaxy', 'coin_only', 980, 0, 'promax'),
  frame('royal', 'coin_only', 1500, 0, 'promax'),

  tapFx('bubble', 'coin_or_ad', 150, 3, 'common'),
  tapFx('leaf', 'coin_or_ad', 180, 3, 'nice'),
  tapFx('fireworks', 'coin_only', 850, 0, 'promax'),
  tapFx('gems', 'coin_only', 1350, 0, 'promax'),
];

/** video đổi xu: hai lượt mới mở rương */
export const CHEST = { id: 'coinChest', videos: 2, coins: 120 };

export const isOwned = (s: SaveData, item: ShopItem) =>
  item.kind === 'bagSlots' ? s.bagSlots >= item.slots : item.id === 'frame.wood' || item.id === 'skin.oak' || s.ownedItems.includes(item.id);

export const isEquipped = (s: SaveData, item: ShopItem) =>
  (item.kind === 'accessory' && s.equippedAccessory === item.acc) ||
  (item.kind === 'frame' && s.equippedFrame === item.frame) ||
  (item.kind === 'boardSkin' && s.boardSkin === item.skin) ||
  (item.kind === 'tapFx' && s.equippedTapFx === item.fx);

/** đeo vào / gỡ ra (khung gỗ là mặc định) */
export function toggleEquip(s: SaveData, item: ShopItem): Partial<SaveData> {
  const on = isEquipped(s, item);
  if (item.kind === 'accessory') return { equippedAccessory: on ? null : item.acc };
  if (item.kind === 'frame') return { equippedFrame: on ? 'wood' : item.frame };
  if (item.kind === 'tapFx') return { equippedTapFx: on ? null : item.fx };
  if (item.kind === 'boardSkin') return { boardSkin: on ? 'oak' : item.skin };
  return {};
}

/** nhận hàng (đã trả tiền hoặc xem đủ video): đạo cụ cộng vào túi, ô kho nới thêm, đồ trang trí mở khóa và đeo luôn */
export function grant(s: SaveData, item: ShopItem): Partial<SaveData> {
  if (item.kind === 'tool') return { tools: { ...s.tools, [item.tool]: s.tools[item.tool] + 1 } };
  if (item.kind === 'bagSlots') return { bagSlots: Math.max(s.bagSlots, item.slots) };
  const ownedItems = s.ownedItems.includes(item.id) ? s.ownedItems : [...s.ownedItems, item.id];
  return { ownedItems, ...(isEquipped(s, item) ? {} : toggleEquip(s, item)) };
}

/** một video đã xem xong: cộng tiến độ, đủ thì trao */
export function watched(s: SaveData, item: ShopItem): Partial<SaveData> {
  const seen = (s.shopAdProgress[item.id] ?? 0) + 1;
  const shopAdProgress = { ...s.shopAdProgress, [item.id]: seen };
  if (seen < item.videos) return { shopAdProgress };
  delete shopAdProgress[item.id];
  return { ...grant(s, item), shopAdProgress };
}

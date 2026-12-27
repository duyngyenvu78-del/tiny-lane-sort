// Dữ liệu cửa hàng. Ba luật thanh toán:
//   'coin'       — chỉ Vàng
//   'coin_or_ad' — Vàng HOẶC xem đủ `videos` video (tiến độ lưu dần)
//   'coin_only'  — hàng ProMax, chỉ Vàng
import type { TKey } from '../i18n';
import { energyNow } from './mergeEngine';
import { RULES } from './mergeChains';
import type { ToolId } from './mergeTypes';
import { applyPerks } from './perks';
import type { BoardSkin, Perk, SaveData } from './types';

export type ShopTab = 'energy' | 'board' | 'mascot' | 'fx' | 'packs';
export const SHOP_TABS: ShopTab[] = ['energy', 'board', 'mascot', 'fx', 'packs'];
export type Payment = 'coin' | 'coin_or_ad' | 'coin_only';

export type AccessoryId =
  | 'chefHat' | 'apron' | 'roundGlasses' | 'peachBow' | 'scarf' | 'summerWreath' | 'bakeryCrown' | 'goldChef'
  | 'strawHat' | 'terracottaBow' | 'catEars' | 'sageWreath'
  | 'meteorCrown' | 'rainbowHalo' | 'lanternWizard' | 'goldDragon' | 'crystalWings'
  // món của bản trước: không bán nữa, ai đã mua vẫn đeo được
  | 'sunglasses' | 'tinyCrown' | 'lanternFrame';
export type FrameId = 'wood' | 'mint' | 'strawberry' | 'sakura' | 'galaxy' | 'royal';
export type TapFxId = 'sakura' | 'star' | 'bubble' | 'fireworks' | 'leaf' | 'gems';

interface Base {
  id: string;
  tab: ShopTab;
  name: TKey;
  /** tác dụng, thật ngắn */
  desc: TKey;
  payment: Payment;
  price: number;
  /** số video cần xem (chỉ với coin_or_ad) */
  videos: number;
  legacy?: boolean;
}
/** những gì một món tiêu hao / gói đem lại */
export interface Loot {
  coins?: number;
  energy?: number;
  tools?: Partial<Record<ToolId, number>>;
  items?: string[];
}
export type ShopItem = Base &
  (
    | { kind: 'energy'; amount: number }
    | { kind: 'tool'; tool: ToolId; qty: number }
    | { kind: 'bagSlots'; slots: number }
    | { kind: 'boardSkin'; skin: BoardSkin }
    | { kind: 'frame'; frame: FrameId }
    | { kind: 'accessory'; acc: AccessoryId }
    | { kind: 'tapFx'; fx: TapFxId | null }
    | { kind: 'perk'; perk: Perk | 'removeAds' }
    | { kind: 'pack'; loot: Loot }
  );

const energy = (amount: number, payment: Payment, price: number, videos = 0): ShopItem => ({
  id: `energy.${amount}`, tab: 'energy', kind: 'energy', amount, name: `shop.i.e${amount}` as TKey, desc: 'shop.d.energy', payment, price, videos,
});
const tool = (t: ToolId, qty: number, payment: Payment, price: number, videos = 0): ShopItem => ({
  id: qty > 1 ? `tool.${t}.${qty}` : `tool.${t}`, tab: 'energy', kind: 'tool', tool: t, qty, name: `tool.${t}`, desc: `shop.d.${t}`, payment, price, videos,
});
const bag = (slots: number, payment: Payment, price: number, videos = 0): ShopItem => ({
  id: `bag.${slots}`, tab: 'energy', kind: 'bagSlots', slots, name: 'shop.bagSlots', desc: 'shop.d.bag', payment, price, videos,
});
const skin = (s: BoardSkin, payment: Payment, price: number, videos = 0): ShopItem => ({
  id: `skin.${s}`, tab: 'board', kind: 'boardSkin', skin: s, name: `skin.${s}`, desc: 'shop.d.skin', payment, price, videos,
});
const frame = (f: FrameId, payment: Payment, price: number, videos = 0): ShopItem => ({
  id: `frame.${f}`, tab: 'board', kind: 'frame', frame: f, name: `frame.${f}`, desc: 'shop.d.frame', payment, price, videos,
});
const accessory = (acc: AccessoryId, payment: Payment, price: number, videos = 0, legacy?: boolean): ShopItem => ({
  id: acc, tab: 'mascot', kind: 'accessory', acc, name: `acc.${acc}`, desc: 'shop.d.acc', payment, price, videos, legacy,
});
const tapFx = (fx: TapFxId | null, payment: Payment, price: number, videos = 0, legacy?: boolean): ShopItem => ({
  id: `fx.${fx ?? 'sun'}`, tab: 'fx', kind: 'tapFx', fx, name: `tapfx.${fx ?? 'sun'}`, desc: 'shop.d.fx', payment, price, videos, legacy,
});
const perk = (p: Perk | 'removeAds', price: number): ShopItem => ({
  id: `perk.${p}`, tab: 'packs', kind: 'perk', perk: p, name: `shop.p.${p}`, desc: `shop.d.${p}`, payment: 'coin_only', price, videos: 0,
});
const pack = (id: 'starter' | 'decor', price: number, loot: Loot): ShopItem => ({
  id: `pack.${id}`, tab: 'packs', kind: 'pack', loot, name: `shop.p.${id}`, desc: `shop.d.${id}`, payment: 'coin_only', price, videos: 0,
});

// giá neo theo thu nhập: một đơn 25–80, chốt ca 100–250 (xem scripts/balance-sim.mjs)
export const SHOP_ITEMS: ShopItem[] = [
  // +25 bằng video dùng chung hạn mức nạp ⚡ mỗi ngày
  energy(25, 'coin_or_ad', 60, 1),
  energy(50, 'coin', 100),
  energy(100, 'coin_only', 180),
  tool('cooler', 1, 'coin_or_ad', 40, 1),
  tool('star', 1, 'coin_or_ad', 90, 2),
  tool('star', 3, 'coin', 240),
  tool('split', 1, 'coin_or_ad', 60, 1),
  tool('split', 3, 'coin', 160),
  tool('mallet', 1, 'coin_or_ad', 80, 1),
  tool('mallet', 3, 'coin', 210),
  tool('chest', 1, 'coin', 120),
  bag(5, 'coin_or_ad', 100, 3),
  bag(6, 'coin_or_ad', 180, 4),
  bag(7, 'coin', 280),
  bag(8, 'coin', 400),

  skin('oak', 'coin', 0),
  skin('terrazzo', 'coin', 250),
  skin('marble', 'coin', 300),
  skin('walnut', 'coin', 350),
  skin('jade', 'coin_or_ad', 300, 4),
  skin('bluepot', 'coin', 420),
  skin('royal', 'coin_only', 450),
  frame('wood', 'coin', 0),
  frame('mint', 'coin_or_ad', 150, 3),
  frame('strawberry', 'coin_or_ad', 180, 3),
  frame('sakura', 'coin_only', 300),
  frame('galaxy', 'coin_only', 400),
  frame('royal', 'coin_only', 450),

  accessory('chefHat', 'coin_or_ad', 150, 3),
  accessory('apron', 'coin', 160),
  accessory('roundGlasses', 'coin_or_ad', 180, 3),
  accessory('peachBow', 'coin', 140),
  accessory('scarf', 'coin', 220),
  accessory('summerWreath', 'coin', 260),
  accessory('bakeryCrown', 'coin', 380),
  accessory('goldChef', 'coin_only', 450),
  accessory('strawHat', 'coin_or_ad', 100, 2),
  accessory('terracottaBow', 'coin_or_ad', 120, 2),
  accessory('catEars', 'coin_or_ad', 150, 3),
  accessory('sageWreath', 'coin_or_ad', 220, 4),
  accessory('meteorCrown', 'coin_only', 500),
  accessory('rainbowHalo', 'coin_only', 550),
  accessory('lanternWizard', 'coin_only', 500),
  accessory('goldDragon', 'coin_only', 600),
  accessory('crystalWings', 'coin_only', 600),
  accessory('sunglasses', 'coin_or_ad', 180, 3, true),
  accessory('tinyCrown', 'coin_or_ad', 350, 4, true),
  accessory('lanternFrame', 'coin_or_ad', 300, 4, true),

  tapFx(null, 'coin', 0),
  tapFx('sakura', 'coin', 180),
  tapFx('star', 'coin', 220),
  tapFx('bubble', 'coin_or_ad', 150, 3),
  tapFx('fireworks', 'coin_only', 450),
  tapFx('leaf', 'coin_or_ad', 180, 3, true),
  tapFx('gems', 'coin_only', 450, 0, true),

  perk('removeAds', 1500),
  perk('bigTank', 900),
  perk('fastRegen', 900),
  pack('starter', 450, { coins: 150, energy: 100, tools: { star: 2, split: 2, mallet: 2 } }),
  pack('decor', 900, { items: ['skin.walnut', 'skin.jade', 'fx.sakura', 'fx.star', 'peachBow', 'scarf', 'summerWreath'] }),
];

/** video đổi Vàng: hai lượt mới mở rương */
export const CHEST = { id: 'coinChest', videos: 2, coins: 120 };

export const consumable = (item: ShopItem) => item.kind === 'energy' || item.kind === 'tool';
const free = (id: string) => id === 'skin.oak' || id === 'frame.wood' || id === 'fx.sun';

export function isOwned(s: SaveData, item: ShopItem): boolean {
  if (consumable(item)) return false;
  if (item.kind === 'bagSlots') return s.bagSlots >= item.slots;
  if (item.kind === 'perk') return item.perk === 'removeAds' ? s.removeAds : s.perks[item.perk];
  return free(item.id) || s.ownedItems.includes(item.id);
}
/** ô kho chỉ mở lần lượt từng ô */
export const canBuy = (s: SaveData, item: ShopItem) => !isOwned(s, item) && (item.kind !== 'bagSlots' || item.slots === s.bagSlots + 1);

export const isEquipped = (s: SaveData, item: ShopItem) =>
  (item.kind === 'accessory' && s.equippedAccessory === item.acc) ||
  (item.kind === 'frame' && s.equippedFrame === item.frame) ||
  (item.kind === 'boardSkin' && s.boardSkin === item.skin) ||
  (item.kind === 'tapFx' && s.equippedTapFx === item.fx);

/** đeo vào / gỡ ra (gỗ sồi, khung gỗ, nắng mai là mặc định) */
export function toggleEquip(s: SaveData, item: ShopItem): Partial<SaveData> {
  const on = isEquipped(s, item);
  if (item.kind === 'accessory') return { equippedAccessory: on ? null : item.acc };
  if (item.kind === 'frame') return { equippedFrame: on ? 'wood' : item.frame };
  if (item.kind === 'tapFx') return { equippedTapFx: on ? null : item.fx };
  if (item.kind === 'boardSkin') return { boardSkin: on ? 'oak' : item.skin };
  return {};
}

function loot(s: SaveData, l: Loot, now: number): Partial<SaveData> {
  const out: Partial<SaveData> = {};
  if (l.coins) out.coins = s.coins + l.coins;
  if (l.energy) {
    // bình uống thêm được phép vượt trần
    const e = energyNow(s.energy, now);
    out.energy = { value: e.value + l.energy, at: e.at };
  }
  if (l.tools) {
    const tools = { ...s.tools };
    for (const [t, n] of Object.entries(l.tools)) tools[t as ToolId] += n;
    out.tools = tools;
  }
  if (l.items) out.ownedItems = [...new Set([...s.ownedItems, ...l.items])];
  return out;
}

/** nhận hàng (đã trả tiền hoặc xem đủ video); đồ trang trí mua xong đeo luôn */
export function grant(s: SaveData, item: ShopItem, now = Date.now()): Partial<SaveData> {
  if (item.kind === 'energy') return loot(s, { energy: item.amount }, now);
  if (item.kind === 'tool') return loot(s, { tools: { [item.tool]: item.qty } }, now);
  if (item.kind === 'bagSlots') return { bagSlots: Math.max(s.bagSlots, item.slots) };
  if (item.kind === 'perk') {
    if (item.perk === 'removeAds') return { removeAds: true };
    const before = energyNow(s.energy, now);
    const perks = { ...s.perks, [item.perk]: true };
    applyPerks(perks);
    // bắt đầu tính hồi từ lúc mua, không trả bù cho thời gian bình đang đầy
    return { perks, energy: { value: before.value, at: before.value >= RULES.energyMax ? now : Math.max(before.at, now - 1) } };
  }
  if (item.kind === 'pack') return { ...loot(s, item.loot, now), ownedItems: [...new Set([...s.ownedItems, ...(item.loot.items ?? []), item.id])] };
  const ownedItems = free(item.id) || s.ownedItems.includes(item.id) ? s.ownedItems : [...s.ownedItems, item.id];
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

/** món vĩnh viễn đang đủ tiền mua (để chấm xanh chỉ báo cái mới) */
export const affordable = (s: SaveData) =>
  SHOP_ITEMS.filter((i) => !consumable(i) && !i.legacy && i.price > 0 && i.price <= s.coins && canBuy(s, i)).map((i) => i.id);

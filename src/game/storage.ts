import { isItemKey, RULES, SHOPS } from './mergeChains';
import { discover, ownedIds, upgradeShop, validShop } from './mergeEngine';
import { shopOrderItems } from './mergeOrders';
import type { Album, Daily, EventState, ItemKey, MergeSave, ShopId, Streak, Tools } from './mergeTypes';
import { BOOSTER_PRICE } from './prices';
import { applyPerks } from './perks';
import { BOARD_SKINS, type BoosterId, type Perks, type SaveData } from './types';

const KEY = 'tls.save';

export const defaultSave = (): SaveData => ({
  version: 3,
  energy: { value: RULES.energyMax, at: 0 },
  hearts: 0,
  merge: { shop: 0, shops: {}, cleared: [] },
  boost: 1,
  streak: { level: 1, heat: 0, rush: 0 },
  album: { found: [], claimed: [] },
  tools: { star: 0, split: 0, mallet: 0, cooler: 0, chest: 0 },
  perks: { bigTank: false, fastRegen: false },
  shopSeen: [],
  toolGifts: [],
  bagSlots: 4,
  boardSkin: 'oak',
  event: { id: 0, points: 0, claimed: 0 },
  daily: { date: '', quests: [], opened: false },
  musicEnabled: true,
  musicVolume: 0.6,
  sfxEnabled: true,
  sfxVolume: 0.8,
  removeAds: false,
  adStats: {
    lastInterstitialAt: 0,
    levelsSinceInterstitial: 0,
    rewardedToday: 0,
    rewardedDate: '',
    lastGiftAt: 0,
    totalRewardedWatched: 0,
    totalInterstitialShown: 0,
    refillsToday: 0,
    refillDate: '',
  },
  adConsent: 'unknown',
  ownedItems: [],
  equippedAccessory: null,
  equippedFrame: 'wood',
  equippedTapFx: null,
  shopAdProgress: {},
  unlockedEarly: [],
  haptics: true,
  mode: 'chill',
  coins: 120,
  boosters: { hint: 1, magnet: 1, undo: 1, bag: 1 },
  stars: {},
  best: {},
  tutorialDone: false,
  hasSeenIntro: false,
  ftueDone: false,
});

/** đọc tiến trình Merge-2, bỏ phần hỏng */
function readMerge(raw: unknown): MergeSave {
  const m = (raw ?? {}) as Partial<MergeSave>;
  const ids: ShopId[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const shops: MergeSave['shops'] = {};
  for (const id of ids) if (validShop(m.shops?.[id], id)) shops[id] = upgradeShop(m.shops![id]!);
  const cleared = Array.isArray(m.cleared) ? ids.filter((id) => m.cleared!.includes(id)) : [];
  let shop = ids.includes(m.shop as ShopId) ? m.shop! : 0;
  // bản Đợt 1–2 đã xong hết Tòa 1 thì đứng ở Tiệm 3: đưa sang tiệm mới vừa mở
  if (shop < SHOPS.length - 1 && cleared.includes(shop) && shops[shop]?.claimed) shop = (shop + 1) as ShopId;
  return { shop, shops, cleared };
}

function readStreak(raw: unknown): Streak {
  const f = (raw ?? {}) as Partial<Streak>;
  const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  return { level: Math.round(num(f.level, 1, 3)), heat: num(f.heat, 0, RULES.fireMs), rush: Math.round(num(f.rush, 0, RULES.rushTaps)) };
}

/** bản lưu Đợt 1 chưa có Sổ Tay: ghi lại những món người chơi đã làm ra */
function readAlbum(raw: unknown, merge: MergeSave): Album {
  const a = (raw ?? {}) as Partial<Album>;
  const list = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter(isItemKey))] : []);
  const made: ItemKey[] = [...merge.cleared.flatMap(shopOrderItems), ...Object.values(merge.shops).flatMap((s) => ownedIds(s!))];
  const album = discover({ found: list(a.found), claimed: list(a.claimed) }, raw ? [] : made);
  return { ...album, claimed: album.claimed.filter((id) => album.found.includes(id)) };
}

const count = (v: unknown, max = 999) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

function readTools(raw: unknown): Tools {
  const v = (raw ?? {}) as Partial<Tools>;
  return { star: count(v.star), split: count(v.split), mallet: count(v.mallet), cooler: count(v.cooler), chest: count(v.chest) };
}
function readEvent(raw: unknown): EventState {
  const v = (raw ?? {}) as Partial<EventState>;
  return { id: count(v.id, 1e9), points: count(v.points, 1e9), claimed: count(v.claimed, 99) };
}
function readDaily(raw: unknown): Daily {
  const v = (raw ?? {}) as Partial<Daily>;
  const kinds = ['merge', 'serve', 'unwrap', 'spawn'];
  const quests = Array.isArray(v.quests) ? v.quests.filter((q) => q && kinds.includes(q.kind) && count(q.goal) > 0).map((q) => ({ kind: q.kind, goal: count(q.goal), done: count(q.done) })) : [];
  return { date: typeof v.date === 'string' ? v.date : '', quests, opened: v.opened === true };
}

function readPerks(raw: unknown): Perks {
  const v = (raw ?? {}) as Partial<Perks>;
  return { bigTank: v.bigTank === true, fastRegen: v.fastRegen === true };
}

/** booster đã mua ở bản cũ không còn dùng được: hoàn lại Vàng (trừ 1 cái tặng sẵn mỗi loại) */
function refundBoosters(owned: Partial<Record<BoosterId, number>> | undefined) {
  return (Object.keys(BOOSTER_PRICE) as BoosterId[]).reduce((a, id) => a + Math.max(0, (owned?.[id] ?? 0) - 1) * BOOSTER_PRICE[id], 0);
}

/** Nâng cấp bản lưu cũ: v1 (chưa có version) và v2 (lõi nhặt đồ) -> v3 (Merge-2). */
export function migrate(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  // bản cũ chỉ có hai công tắc `sound` / `music`
  // uiFull / seenTips: cờ của bản trước, không còn dùng
  const { sound, music, ownedAccessories, uiFull: _a, seenTips: _b, ...r } = raw as Partial<SaveData> & { sound?: boolean; music?: boolean; ownedAccessories?: string[]; uiFull?: unknown; seenTips?: unknown };
  const old = ((r as { version?: number }).version ?? 1) < 3;
  const coins = Number.isFinite(r.coins) ? r.coins! : base.coins;
  const energy = r.energy && Number.isFinite(r.energy.value) && Number.isFinite(r.energy.at) ? r.energy : base.energy;
  const merge = readMerge(r.merge);
  // bản lưu cũ đã chơi thật (chưa có các cờ mới): không bắt học lại, giữ đủ giao diện
  const veteran = old || Object.keys(merge.shops).length > 0 || merge.cleared.length > 0;
  return {
    ...base,
    ...r,
    version: 3,
    coins: old ? coins + refundBoosters(r.boosters) : coins,
    energy,
    hearts: Number.isFinite(r.hearts) ? r.hearts! : 0,
    merge,
    boost: r.boost === 2 || r.boost === 4 ? r.boost : 1,
    streak: readStreak(r.streak),
    album: readAlbum(r.album, merge),
    tools: readTools(r.tools),
    toolGifts: Array.isArray(r.toolGifts) ? r.toolGifts.filter(Number.isFinite) : [],
    bagSlots: [5, 6, 7, 8].includes(r.bagSlots!) ? r.bagSlots! : 4,
    boardSkin: BOARD_SKINS.includes(r.boardSkin!) ? r.boardSkin! : 'oak',
    perks: readPerks(r.perks),
    shopSeen: Array.isArray(r.shopSeen) ? r.shopSeen.filter((v) => typeof v === 'string') : [],
    event: readEvent(r.event),
    daily: readDaily(r.daily),
    // người chơi cũ cũng cần gợi ý lại vì cách chơi đã đổi
    tutorialDone: old ? false : (r.tutorialDone ?? false),
    musicEnabled: r.musicEnabled ?? music ?? base.musicEnabled,
    sfxEnabled: r.sfxEnabled ?? sound ?? base.sfxEnabled,
    adStats: { ...base.adStats, ...(r.adStats ?? {}) },
    boosters: old ? { ...base.boosters } : { ...base.boosters, ...(r.boosters ?? {}) },
    // phụ kiện mua ở bản trước vẫn là của người chơi
    ownedItems: [...new Set([...(r.ownedItems ?? []), ...(ownedAccessories ?? [])])],
    equippedAccessory: r.equippedAccessory ?? null,
    equippedFrame: r.equippedFrame ?? base.equippedFrame,
    equippedTapFx: r.equippedTapFx ?? null,
    shopAdProgress: { ...(r.shopAdProgress ?? {}) },
    unlockedEarly: [...(r.unlockedEarly ?? [])],
    stars: { ...(r.stars ?? {}) },
    best: { ...(r.best ?? {}) },
    ftueDone: r.ftueDone ?? veteran,
  };
}

export function loadSave(): SaveData {
  try {
    const s = localStorage.getItem(KEY);
    const data = s ? migrate(JSON.parse(s)) : defaultSave();
    applyPerks(data.perks);
    return data;
  } catch {
    return defaultSave();
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* chế độ riêng tư / hết quota: bỏ qua */
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* bỏ qua */
  }
}

/** STUB: chỗ gắn đồng bộ đám mây (Play Games, Supabase…). Hiện chưa gửi dữ liệu đi đâu. */
export async function connectCloud(): Promise<{ ok: false; reason: 'stub' }> {
  return { ok: false, reason: 'stub' };
}

import { isItemKey, RULES } from './mergeChains';
import { discover, ownedIds, validShop } from './mergeEngine';
import { SHIFTS } from './mergeOrders';
import type { Album, ItemKey, MergeSave, ShopId, Streak } from './mergeTypes';
import { BOOSTER_PRICE } from './prices';
import type { BoosterId, SaveData } from './types';

const KEY = 'tls.save';

export const defaultSave = (): SaveData => ({
  version: 3,
  energy: { value: RULES.energyMax, at: 0 },
  hearts: 0,
  merge: { shop: 0, shops: {}, cleared: [] },
  boost: 1,
  streak: { level: 1, heat: 0, rush: 0 },
  album: { found: [], claimed: [] },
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
});

/** đọc tiến trình Merge-2, bỏ phần hỏng */
function readMerge(raw: unknown): MergeSave {
  const m = (raw ?? {}) as Partial<MergeSave>;
  const ids: ShopId[] = [0, 1, 2];
  const shops: MergeSave['shops'] = {};
  for (const id of ids) if (validShop(m.shops?.[id], id)) shops[id] = m.shops![id];
  const cleared = Array.isArray(m.cleared) ? ids.filter((id) => m.cleared!.includes(id)) : [];
  return { shop: ids.includes(m.shop as ShopId) ? m.shop! : 0, shops, cleared };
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
  const made: ItemKey[] = [...merge.cleared.flatMap((id) => SHIFTS[id].flatMap((o) => o.items)), ...Object.values(merge.shops).flatMap((s) => ownedIds(s!))];
  const album = discover({ found: list(a.found), claimed: list(a.claimed) }, raw ? [] : made);
  return { ...album, claimed: album.claimed.filter((id) => album.found.includes(id)) };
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
  const { sound, music, ownedAccessories, ...r } = raw as Partial<SaveData> & { sound?: boolean; music?: boolean; ownedAccessories?: string[] };
  const old = ((r as { version?: number }).version ?? 1) < 3;
  const coins = Number.isFinite(r.coins) ? r.coins! : base.coins;
  const energy = r.energy && Number.isFinite(r.energy.value) && Number.isFinite(r.energy.at) ? r.energy : base.energy;
  const merge = readMerge(r.merge);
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
  };
}

export function loadSave(): SaveData {
  try {
    const s = localStorage.getItem(KEY);
    return s ? migrate(JSON.parse(s)) : defaultSave();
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

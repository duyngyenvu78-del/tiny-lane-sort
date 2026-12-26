import type { SaveData } from './types';

const KEY = 'tls.save';

export const defaultSave = (): SaveData => ({
  version: 2,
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

/** Nâng cấp bản lưu cũ: v1 (chưa có version, booster/best) -> v2. */
export function migrate(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  // bản cũ chỉ có hai công tắc `sound` / `music`
  const { sound, music, ownedAccessories, ...r } = raw as Partial<SaveData> & { sound?: boolean; music?: boolean; ownedAccessories?: string[] };
  return {
    ...base,
    ...r,
    version: 2,
    musicEnabled: r.musicEnabled ?? music ?? base.musicEnabled,
    sfxEnabled: r.sfxEnabled ?? sound ?? base.sfxEnabled,
    adStats: { ...base.adStats, ...(r.adStats ?? {}) },
    boosters: { ...base.boosters, ...(r.boosters ?? {}) },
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

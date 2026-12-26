import type { SaveData } from './types';

const KEY = 'tls.save';

export const defaultSave = (): SaveData => ({
  version: 2,
  sound: true,
  music: true,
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
  const r = raw as Partial<SaveData>;
  return {
    ...base,
    ...r,
    version: 2,
    boosters: { ...base.boosters, ...(r.boosters ?? {}) },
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

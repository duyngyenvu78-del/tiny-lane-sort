import type { AccessoryId, FrameId, TapFxId } from './shopCatalog';
import type { Album, Boost, Energy, MergeSave, Streak } from './mergeTypes';

export type MascotId = 'fox' | 'cat' | 'bunny' | 'bear' | 'owl' | 'duck';
export type Mood = 'idle' | 'happy' | 'ready' | 'impatient' | 'cheer';
export type GameMode = 'chill' | 'rush';

/** kho booster của bản cũ: lõi Merge-2 không dùng, giữ kiểu để đọc bản lưu và shopCatalog */
export interface Boosters {
  hint: number;
  magnet: number;
  undo: number;
  bag: number;
}
export type BoosterId = keyof Boosters;

export type AdConsent = 'unknown' | 'personalized' | 'limited';

export interface AdStats {
  lastInterstitialAt: number;
  levelsSinceInterstitial: number;
  /** số quà xu (xem quảng cáo) đã nhận trong ngày `rewardedDate` */
  rewardedToday: number;
  rewardedDate: string;
  lastGiftAt: number;
  totalRewardedWatched: number;
  totalInterstitialShown: number;
}

export interface SaveData {
  version: 3;
  energy: Energy;
  /** Tim Phố: +1 mỗi đơn giao khi thanh tiền bo còn vàng */
  hearts: number;
  merge: MergeSave;
  /** công tắc ⚡ ×1/×2/×4 */
  boost: Boost;
  streak: Streak;
  album: Album;
  musicEnabled: boolean;
  musicVolume: number;
  sfxEnabled: boolean;
  sfxVolume: number;
  removeAds: boolean;
  adStats: AdStats;
  adConsent: AdConsent;
  /** id món trong SHOP_ITEMS đã mở khóa */
  ownedItems: string[];
  equippedAccessory: AccessoryId | null;
  equippedFrame: FrameId;
  equippedTapFx: TapFxId | null;
  /** số video đã xem cho từng món chưa đủ */
  shopAdProgress: Record<string, number>;
  /** tầng đã bỏ xu mở sớm */
  unlockedEarly: number[];
  haptics: boolean;
  mode: GameMode;
  coins: number;
  boosters: Boosters;
  stars: Record<string, number>;
  best: Record<string, number>;
  tutorialDone: boolean;
  hasSeenIntro: boolean;
}

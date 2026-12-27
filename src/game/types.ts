import type { AccessoryId, FrameId, TapFxId } from './shopCatalog';
import type { Album, Boost, Daily, Energy, EventState, MergeSave, Streak, Tools } from './mergeTypes';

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
  /** lượt video nạp ⚡ đã dùng trong ngày `refillDate` */
  refillsToday: number;
  refillDate: string;
}

export const BOARD_SKINS = ['oak', 'terrazzo', 'marble', 'walnut', 'jade', 'bluepot', 'royal'] as const;
export type BoardSkin = (typeof BOARD_SKINS)[number];
export type Perk = 'bigTank' | 'fastRegen';
export type Perks = Record<Perk, boolean>;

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
  tools: Tools;
  /** tiệm đã tặng đạo cụ */
  toolGifts: number[];
  /** số ô Kho Tạm: 4, 6 hoặc 8 */
  bagSlots: number;
  boardSkin: BoardSkin;
  event: EventState;
  daily: Daily;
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
  /** đã xong (hoặc bỏ qua) hướng dẫn 15 giây */
  ftueDone: boolean;
  perks: Perks;
  /** món đã đủ tiền mua mà người chơi đã ghé xem (tắt chấm xanh) */
  shopSeen: string[];
}

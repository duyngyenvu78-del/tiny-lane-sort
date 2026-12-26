import type { AccessoryId, FrameId, TapFxId } from './shopCatalog';
import type { ZoneId } from './roomZones';
export type CategoryId =
  | 'bakery' | 'drinks' | 'stationery' | 'plush' | 'ceramics' | 'plants'
  | 'sea' | 'tools' | 'lanterns' | 'fruits' | 'sweets' | 'retro';

export type MascotId = 'fox' | 'cat' | 'bunny' | 'bear' | 'owl' | 'duck';
export type Mood = 'idle' | 'happy' | 'impatient' | 'cheer';
export type GameMode = 'chill' | 'rush';
export type ContainerKind = 'drawer' | 'box' | 'curtain';
export type Layer = 0 | 1 | 2 | 3;

export interface ItemDef {
  id: string;
  cat: CategoryId;
  variant: number;
}

export interface LevelItem {
  uid: number;
  itemId: string;
  cat: CategoryId;
  /** tâm món đồ, hệ toạ độ thế giới WORLD_W × WORLD_H */
  x: number;
  y: number;
  size: number;
  layer: Layer;
  rot: number;
  hiddenInsideContainerId?: string;
  /** vùng nội thất đang đặt món */
  zoneId?: ZoneId;
  /** chìa khóa gỗ: không phải đồ để phân loại, nhặt là mở tủ này */
  keyFor?: string;
  /** gói giấy kraft: chạm một lần (hoặc dọn món đè/kề) mới lộ hình */
  wrapped?: boolean;
  /** hai món cùng pairId bị buộc ruy-băng, chỉ nhặt được cùng nhau */
  pairId?: number;
}

export interface Container {
  id: string;
  kind: ContainerKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** khóa: hoàn tất một khay loại này thì mở */
  lockCat?: CategoryId;
  /** khóa: cần chìa gỗ nằm trong phòng */
  lockKey?: boolean;
}

export type ThemeId =
  | 'bakery' | 'grocery' | 'attic'
  | 'drinkbar' | 'snacks' | 'rooftop'
  | 'beach' | 'workshop' | 'keepsake';

export interface LevelDef {
  index: number;
  building: number;
  floor: number;
  theme: ThemeId;
  seed: number;
  items: LevelItem[];
  containers: Container[];
  /** thứ tự khách ghé: mỗi phần tử là một đợt 6 món */
  queue: CategoryId[];
  timeLimit: number;
  /** số vùng đèn mờ (thắp dần theo số khay hoàn tất) */
  dim: number;
}

export type ItemStatus = 'field' | 'hidden' | 'waiting' | 'done';

export interface TrayState {
  cat: CategoryId | null;
  count: number;
  mascot: MascotId;
}

export type Outcome = 'win' | 'full' | 'time';

export interface GameState {
  level: LevelDef;
  mode: GameMode;
  status: ItemStatus[];
  opened: Record<string, boolean>;
  trays: TrayState[];
  queue: CategoryId[];
  waiting: number[];
  parkStack: number[];
  capacity: number;
  doneCount: number;
  combo: number;
  maxCombo: number;
  fever: number;
  score: number;
  timeLeft: number;
  peakWaiting: number;
  revived: boolean;
  /** danh mục đã đủ 6/6 */
  completed: CategoryId[];
  unlocked: Record<string, boolean>;
  unwrapped: Record<number, boolean>;
  /** số lần chạm món đang bị che / bị buộc */
  mistakes: number;
  boosterUses: number;
  over: Outcome | null;
}

export type GameEvent =
  | { t: 'tray'; uid: number; tray: number; fromSlot?: number }
  | { t: 'wait'; uid: number; slot: number }
  | { t: 'complete'; tray: number; cat: CategoryId }
  | { t: 'blocked'; uid: number }
  | { t: 'tether'; uid: number; other: number }
  | { t: 'unwrap'; uid: number }
  | { t: 'key'; uid: number; id: string }
  | { t: 'unlock'; id: string }
  | { t: 'locked'; id: string }
  | { t: 'container'; id: string; kind: ContainerKind }
  | { t: 'fever' }
  | { t: 'over'; result: Outcome };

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
  version: 2;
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

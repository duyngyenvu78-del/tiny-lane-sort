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
}

export interface Container {
  id: string;
  kind: ContainerKind;
  x: number;
  y: number;
  w: number;
  h: number;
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
  over: Outcome | null;
}

export type GameEvent =
  | { t: 'tray'; uid: number; tray: number; fromSlot?: number }
  | { t: 'wait'; uid: number; slot: number }
  | { t: 'complete'; tray: number; cat: CategoryId }
  | { t: 'blocked'; uid: number }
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

export interface SaveData {
  version: 2;
  sound: boolean;
  music: boolean;
  haptics: boolean;
  mode: GameMode;
  coins: number;
  boosters: Boosters;
  stars: Record<string, number>;
  best: Record<string, number>;
  tutorialDone: boolean;
  hasSeenIntro: boolean;
}

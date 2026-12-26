// 3 Tòa Tiệm × 3 tầng + màn vô hạn theo seed.
// Cách đảm bảo giải được: chọn trước một thứ tự nhặt hợp lệ (bóc từ tầng trên xuống),
// rồi mới gán loại đồ theo thứ tự đó và mô phỏng để khay chờ không vượt 5.
import { CATEGORIES } from './catalog';
import { createGame, openContainer, accessibleItems, tapItem } from './engine';
import type { CategoryId, Container, ContainerKind, Layer, LevelDef, LevelItem, ThemeId } from './types';

export const WORLD_W = 360;
export const WORLD_H = 470;
export const DESIGNED_LEVELS = 9;

interface FloorSpec {
  theme: ThemeId;
  cats: CategoryId[];
  batches: number;
  containers: ContainerKind[];
  hidden: number;
  maxHeight: number;
  avgHeight: number;
  mix: number;
  seed: number;
}

export const BUILDINGS: { id: number; floors: FloorSpec[] }[] = [
  {
    id: 0,
    floors: [
      { theme: 'bakery', cats: ['bakery', 'sweets', 'fruits'], batches: 3, containers: ['drawer', 'box'], hidden: 2, maxHeight: 2, avgHeight: 1.3, mix: 0, seed: 101 },
      { theme: 'grocery', cats: ['drinks', 'fruits', 'ceramics', 'sweets'], batches: 4, containers: ['drawer', 'box'], hidden: 3, maxHeight: 3, avgHeight: 1.5, mix: 4, seed: 202 },
      { theme: 'attic', cats: ['stationery', 'retro', 'ceramics', 'plush', 'plants'], batches: 5, containers: ['drawer', 'box', 'curtain'], hidden: 3, maxHeight: 3, avgHeight: 1.7, mix: 6, seed: 303 },
    ],
  },
  {
    id: 1,
    floors: [
      { theme: 'drinkbar', cats: ['drinks', 'fruits', 'lanterns', 'ceramics', 'sweets'], batches: 5, containers: ['curtain', 'drawer', 'box'], hidden: 3, maxHeight: 3, avgHeight: 1.8, mix: 7, seed: 404 },
      { theme: 'snacks', cats: ['bakery', 'sweets', 'drinks', 'tools', 'lanterns', 'fruits'], batches: 6, containers: ['drawer', 'box', 'curtain'], hidden: 3, maxHeight: 4, avgHeight: 2, mix: 8, seed: 505 },
      { theme: 'rooftop', cats: ['lanterns', 'plush', 'plants', 'retro', 'stationery', 'sweets', 'drinks'], batches: 7, containers: ['box', 'drawer', 'curtain'], hidden: 4, maxHeight: 4, avgHeight: 2.1, mix: 9, seed: 606 },
    ],
  },
  {
    id: 2,
    floors: [
      { theme: 'beach', cats: ['sea', 'drinks', 'fruits', 'plush', 'tools', 'retro', 'lanterns'], batches: 7, containers: ['box', 'curtain', 'drawer', 'box'], hidden: 3, maxHeight: 4, avgHeight: 2.1, mix: 9, seed: 707 },
      { theme: 'workshop', cats: ['tools', 'stationery', 'ceramics', 'plush', 'sea', 'lanterns', 'plants', 'retro'], batches: 8, containers: ['drawer', 'drawer', 'box', 'curtain'], hidden: 3, maxHeight: 4, avgHeight: 2.3, mix: 10, seed: 808 },
      { theme: 'keepsake', cats: ['plants', 'retro', 'sea', 'ceramics', 'plush', 'stationery', 'lanterns', 'bakery', 'sweets'], batches: 9, containers: ['drawer', 'curtain', 'box', 'drawer'], hidden: 4, maxHeight: 4, avgHeight: 2.5, mix: 12, seed: 909 },
    ],
  },
];

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], r: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const SLOTS = [
  { x: 66, y: 418 },
  { x: 294, y: 418 },
  { x: 66, y: 56 },
  { x: 294, y: 56 },
];
const BOX_W = 112;
const BOX_H = 88;

function makeContainers(kinds: ContainerKind[]): Container[] {
  // rèm treo ở trên (cửa sổ), ngăn kéo/hộp đặt ở dưới
  const top = [2, 3];
  const bottom = [0, 1];
  return kinds.map((kind, i) => {
    const pool = kind === 'curtain' ? (top.length ? top : bottom) : bottom.length ? bottom : top;
    const slot = SLOTS[pool.shift()!];
    return { id: `c${i}`, kind, x: slot.x, y: slot.y, w: BOX_W, h: BOX_H };
  });
}

function anchorsFor(containers: Container[]) {
  const out: { x: number; y: number }[] = [];
  for (const y of [62, 130, 196, 262, 328, 402]) {
    for (const x of [46, 113, 180, 247, 314]) {
      const clash = containers.some((c) => Math.abs(c.x - x) < c.w / 2 + 28 && Math.abs(c.y - y) < c.h / 2 + 26);
      if (!clash) out.push({ x, y });
    }
  }
  return out;
}

type Slot = Omit<LevelItem, 'cat' | 'itemId'>;

function layout(spec: FloorSpec, containers: Container[], r: () => number): Slot[] {
  const total = spec.batches * 6;
  const slots: Slot[] = [];
  for (const c of containers) {
    const n = Math.min(spec.hidden, 4);
    const spots = [[-26, -19], [26, -19], [-26, 23], [26, 23]];
    for (let i = 0; i < n; i++) {
      slots.push({
        uid: slots.length,
        x: c.x + spots[i][0],
        y: c.y + spots[i][1],
        size: 46,
        layer: 1,
        rot: (r() - 0.5) * 0.3,
        hiddenInsideContainerId: c.id,
      });
    }
  }
  const field = total - slots.length;
  const anchors = shuffle(anchorsFor(containers), r);
  const piles = Math.min(anchors.length, Math.max(Math.round(field / spec.avgHeight), Math.ceil(field / spec.maxHeight)));
  const heights = new Array<number>(piles).fill(1);
  for (let left = field - piles; left > 0; ) {
    const i = Math.floor(r() * piles);
    if (heights[i] < spec.maxHeight) {
      heights[i]++;
      left--;
    }
  }
  heights.forEach((h, p) => {
    const a = anchors[p];
    const bx = a.x + (r() - 0.5) * 10;
    const by = a.y + (r() - 0.5) * 10;
    const lean = r() < 0.5 ? -1 : 1;
    for (let k = 0; k < h; k++) {
      slots.push({
        uid: slots.length,
        x: Math.min(WORLD_W - 30, Math.max(30, bx + lean * k * 9 + (r() - 0.5) * 6)),
        y: Math.max(30, by - k * 11 + (r() - 0.5) * 6),
        size: 54,
        layer: k as Layer,
        rot: (r() - 0.5) * 0.42,
      });
    }
  });
  return slots;
}

/** Thứ tự nhặt hợp lệ ngẫu nhiên trên bố cục (chưa cần biết loại đồ). */
function peelOrder(level: LevelDef, r: () => number): number[] {
  const s = createGame(level, 'chill');
  for (const c of level.containers) openContainer(s, c.id);
  const order: number[] = [];
  for (;;) {
    const open = accessibleItems(s);
    if (!open.length) break;
    const uid = open[Math.floor(r() * open.length)];
    s.status[uid] = 'done';
    order.push(uid);
  }
  return order;
}

function assign(level: LevelDef, order: number[], cats: CategoryId[]) {
  const variantCount: Partial<Record<CategoryId, number>> = {};
  order.forEach((uid, i) => {
    const cat = cats[i];
    const v = variantCount[cat] ?? 0;
    variantCount[cat] = v + 1;
    level.items[uid].cat = cat;
    level.items[uid].itemId = `${cat}-${v % 6}`;
  });
}

/** Chơi thử đúng thứ tự: trả về đỉnh khay chờ. */
function replayPeak(level: LevelDef, order: number[]): number {
  const s = createGame(level, 'chill');
  for (const c of level.containers) openContainer(s, c.id);
  for (const uid of order) {
    if (s.status[uid] === 'field') tapItem(s, uid);
    if (s.over === 'full') return 99;
  }
  return s.over === 'win' ? s.peakWaiting : 99;
}

function endlessSpec(index: number): FloorSpec {
  const n = index - DESIGNED_LEVELS;
  const r = rng(7919 * (n + 1));
  const themes = BUILDINGS.flatMap((b) => b.floors.map((f) => f.theme));
  return {
    theme: themes[Math.floor(r() * themes.length)],
    cats: shuffle(CATEGORIES.slice(), r),
    batches: 6 + (n % 4),
    containers: shuffle<ContainerKind>(['drawer', 'box', 'curtain', 'drawer'], r).slice(0, 3 + (n % 2)),
    hidden: 2 + Math.floor(r() * 3),
    maxHeight: 4,
    avgHeight: 2.1,
    mix: 8 + Math.floor(r() * 5),
    seed: 5000 + index * 31,
  };
}

export function makeLevel(index: number, seedOverride?: number): LevelDef {
  const designed = index < DESIGNED_LEVELS;
  const building = designed ? Math.floor(index / 3) : Math.floor((index - DESIGNED_LEVELS) / 3) % 3;
  const floor = index % 3;
  const spec = designed ? BUILDINGS[building].floors[floor] : endlessSpec(index);
  const seed = seedOverride ?? spec.seed;
  const r = rng(seed);
  const containers = makeContainers(spec.containers);
  const items: LevelItem[] = layout(spec, containers, r).map((s) => ({ ...s, cat: 'bakery', itemId: 'bakery-0' }));
  const queue = shuffle(spec.cats.slice(), r).slice(0, spec.batches);
  const level: LevelDef = {
    index,
    building,
    floor,
    theme: spec.theme,
    seed,
    items,
    containers,
    queue,
    timeLimit: 40 + items.length * 4,
  };

  const order = peelOrder(level, r);
  // nhóm 3 đợt khách một, trộn trong nhóm rồi hoán đổi xa dần theo độ khó
  const grouped: CategoryId[] = [];
  for (let g = 0; g < queue.length; g += 3) {
    grouped.push(...shuffle(queue.slice(g, g + 3).flatMap((c) => Array<CategoryId>(6).fill(c)), r));
  }
  // đổi chỗ món "đến sớm" với món của đợt sau: tạo áp lực lên khay chờ, vẫn giải được theo `order`
  for (let swaps = spec.mix; swaps > 0; swaps--) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const cats = grouped.slice();
      for (let n = 0; n < swaps; n++) {
        const i = Math.floor(r() * cats.length * 0.7);
        const j = Math.min(cats.length - 1, i + 12 + Math.floor(r() * 18));
        [cats[i], cats[j]] = [cats[j], cats[i]];
      }
      assign(level, order, cats);
      if (replayPeak(level, order) <= 5) return level;
    }
  }
  assign(level, order, grouped); // không trộn: khay chờ luôn trống
  return level;
}

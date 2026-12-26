// 3 Tòa Tiệm × 3 tầng + màn vô hạn theo seed.
// Cách sinh: chọn trước một thứ tự nhặt hợp lệ, gán loại đồ theo thứ tự đó rồi "chôn" món của 3 khay đầu
// xuống dưới món của các khay chưa mở (vẫn giữ lời giải), cuối cùng cho SmartBot chơi thử.
import { CATEGORIES } from './catalog';
import { anchorsFor, BOX_H, BOX_SPOTS, BOX_W, ITEM_SIZE, RISE, type Anchor } from './roomZones';
import { createGame, isLocked, isCovered, openContainer, partnerOf, tapItem } from './engine';
import { rng, shuffle } from './rng';
import { smartPlay } from './solver';
import { TONE } from './tones';
import type { CategoryId, Container, ContainerKind, Layer, LevelDef, LevelItem, ThemeId } from './types';

export { rng } from './rng';

export const WORLD_W = 360;
export const WORLD_H = 470;
export const DESIGNED_LEVELS = 9;

type Lock = 'cat' | 'key' | null;

interface FloorSpec {
  theme: ThemeId;
  /** số danh mục khác nhau, và số đợt khách (đợt > danh mục = có danh mục quay lại) */
  cats: number;
  batches: number;
  boxes: [ContainerKind, Lock][];
  hidden: number;
  maxHeight: number;
  avgHeight: number;
  wrapped: number;
  pairs: number;
  dim: number;
  /** khay chờ cao nhất của lời giải mẫu */
  peak: number;
  /** mức chôn món của khay đầu (-1..1) */
  bury: number;
  seed: number;
  /** lần sinh đã kiểm chứng (màn thiết kế không cần chạy bot lúc chơi) */
  attempt?: number;
}

/** huy hiệu độ khó 1..3 trên bản đồ */
export const DIFFICULTY = [1, 1, 2, 2, 2, 2, 3, 3, 3];

/** dải tỉ lệ thắng mong muốn của BlindBot (bấm bừa) cho 9 màn; màn vô hạn giữ ≤ 10% */
export const BANDS: [number, number][] = [
  [0.85, 0.95], [0.65, 0.8], [0.45, 0.6],
  [0.35, 0.45], [0.25, 0.35], [0.18, 0.28],
  [0.15, 0.22], [0, 0.15], [0, 0.1],
];

export const BUILDINGS: { id: number; floors: FloorSpec[] }[] = [
  {
    id: 0,
    floors: [
      { theme: 'bakery', cats: 4, batches: 6, boxes: [['drawer', null]], hidden: 2, maxHeight: 2, avgHeight: 1.8, wrapped: 0, pairs: 0, dim: 0, peak: 5, bury: -0.2, seed: 101, attempt: 1 },
      { theme: 'grocery', cats: 4, batches: 5, boxes: [['drawer', null]], hidden: 3, maxHeight: 3, avgHeight: 2.1, wrapped: 0, pairs: 0, dim: 0, peak: 5, bury: -0.2, seed: 202, attempt: 0 },
      { theme: 'attic', cats: 5, batches: 5, boxes: [['drawer', 'key'], ['box', null]], hidden: 3, maxHeight: 3, avgHeight: 2.7, wrapped: 0, pairs: 0, dim: 0, peak: 5, bury: -0.4, seed: 303, attempt: 211 },
    ],
  },
  {
    id: 1,
    floors: [
      { theme: 'drinkbar', cats: 5, batches: 5, boxes: [['curtain', null], ['drawer', null]], hidden: 3, maxHeight: 3, avgHeight: 2.3, wrapped: 2, pairs: 0, dim: 0, peak: 5, bury: -0.7, seed: 404, attempt: 31 },
      { theme: 'snacks', cats: 6, batches: 6, boxes: [['drawer', null], ['box', 'cat']], hidden: 3, maxHeight: 3, avgHeight: 2.4, wrapped: 2, pairs: 0, dim: 2, peak: 5, bury: -0.7, seed: 505, attempt: 267 },
      { theme: 'rooftop', cats: 7, batches: 7, boxes: [['box', 'cat'], ['drawer', 'key'], ['curtain', null]], hidden: 3, maxHeight: 4, avgHeight: 3, wrapped: 4, pairs: 0, dim: 0, peak: 5, bury: -0.7, seed: 606, attempt: 74 },
    ],
  },
  {
    id: 2,
    floors: [
      { theme: 'beach', cats: 7, batches: 7, boxes: [['box', null], ['curtain', 'cat'], ['drawer', 'key']], hidden: 3, maxHeight: 4, avgHeight: 2.6, wrapped: 4, pairs: 2, dim: 0, peak: 5, bury: -0.7, seed: 707, attempt: 73 },
      { theme: 'workshop', cats: 8, batches: 8, boxes: [['drawer', 'cat'], ['drawer', 'key'], ['box', 'cat'], ['curtain', null]], hidden: 3, maxHeight: 4, avgHeight: 2.8, wrapped: 5, pairs: 3, dim: 0, peak: 5, bury: -0.4, seed: 808, attempt: 3 },
      { theme: 'keepsake', cats: 9, batches: 9, boxes: [['drawer', 'key'], ['curtain', 'cat'], ['box', 'cat'], ['drawer', null]], hidden: 3, maxHeight: 4, avgHeight: 3, wrapped: 6, pairs: 4, dim: 0, peak: 5, bury: -0.2, seed: 909, attempt: 0 },
    ],
  },
];

function makeContainers(kinds: [ContainerKind, Lock][]): Container[] {
  // rèm treo ở trên (cửa sổ), ngăn kéo/hộp đặt ở dưới
  const top = [2, 3];
  const bottom = [0, 1];
  return kinds.map(([kind, lock], i) => {
    const pool = kind === 'curtain' ? (top.length ? top : bottom) : bottom.length ? bottom : top;
    const slot = BOX_SPOTS[pool.shift()!];
    return { id: `c${i}`, kind, x: slot.x, y: slot.y, w: BOX_W, h: BOX_H, lockKey: lock === 'key' || undefined, lockCat: lock === 'cat' ? 'bakery' : undefined };
  });
}

type Slot = Omit<LevelItem, 'cat' | 'itemId'>;

function layout(spec: FloorSpec, containers: Container[], r: () => number): Slot[] {
  const keys = containers.filter((c) => c.lockKey);
  const total = spec.batches * 6 + keys.length;
  const slots: Slot[] = [];
  for (const c of containers) {
    const spots = [[-26, -19], [26, -19], [-26, 23], [26, 23]];
    for (let i = 0; i < spec.hidden; i++) {
      slots.push({ uid: slots.length, x: c.x + spots[i][0], y: c.y + spots[i][1], size: 46, layer: 1, rot: (r() - 0.5) * 0.2, zoneId: 'cabinet', hiddenInsideContainerId: c.id });
    }
  }
  const field = total - slots.length;
  // xáo trộn rồi lấy luân phiên giữa các vùng để đồ không dồn một góc
  const groups = new Map<string, Anchor[]>();
  for (const a of shuffle(anchorsFor(containers), r)) groups.set(a.zone, [...(groups.get(a.zone) ?? []), a]);
  const anchors: Anchor[] = [];
  for (let i = 0; [...groups.values()].some((g) => g[i]); i++) for (const g of groups.values()) if (g[i]) anchors.push(g[i]);
  const piles = Math.min(anchors.length, Math.max(Math.round(field / spec.avgHeight), Math.ceil(field / spec.maxHeight)));
  const heights = new Array<number>(piles).fill(1);
  for (let left = field - piles; left > 0; ) {
    const i = Math.floor(r() * piles);
    if (heights[i] < spec.maxHeight) {
      heights[i]++;
      left--;
    }
  }
  // cả một hàng nghiêng cùng phía để hai chồng cạnh nhau không chạm nhau
  const side = new Map<number, number>();
  heights.forEach((h, p) => {
    const a = anchors[p];
    if (!side.has(a.y)) side.set(a.y, r() < 0.5 ? -1 : 1);
    const lean = side.get(a.y)! * a.lean;
    const bx = a.x + (r() - 0.5) * 4;
    for (let k = 0; k < h; k++) {
      slots.push({
        uid: slots.length,
        x: bx + (k % 2 ? lean : 0),
        y: a.y - k * RISE,
        size: ITEM_SIZE,
        layer: k as Layer,
        rot: (r() - 0.5) * (k ? 0.24 : 0.1),
        zoneId: a.zone,
      });
    }
  });
  // chìa khóa nằm dưới lớp đồ khác
  const buried = shuffle(
    slots.filter((s) => !s.hiddenInsideContainerId && s.layer === 0 && slots.some((o) => !o.hiddenInsideContainerId && o.layer === 1 && Math.abs(o.x - s.x) < 20 && Math.abs(o.y - s.y) < 20)),
    r,
  );
  keys.forEach((c, i) => {
    const slot = buried[i] ?? slots[slots.length - 1 - i];
    slot.keyFor = c.id;
  });
  return slots;
}

/** Thứ tự nhặt hợp lệ ngẫu nhiên (chưa cần biết loại đồ). Tủ khóa chỉ mở sau khi có chìa / đã dọn một đoạn. */
function peelOrder(level: LevelDef, r: () => number): number[] | null {
  const s = createGame(level, 'chill');
  const order: number[] = [];
  let items = 0;
  for (;;) {
    for (const c of level.containers) {
      if (s.opened[c.id]) continue;
      if (c.lockKey && !s.unlocked[c.id]) continue;
      // tủ khóa theo loại: mở sau ít nhất một khay (6 món) và thêm vài nhịp
      if (c.lockCat && items < 14) continue;
      s.opened[c.id] = true;
      for (const it of level.items) if (it.hiddenInsideContainerId === c.id) s.status[it.uid] = 'field';
    }
    const open: number[] = [];
    for (let u = 0; u < s.status.length; u++) if (s.status[u] === 'field' && !isCovered(s, u)) open.push(u);
    if (!open.length) break;
    const uid = open[Math.floor(r() * open.length)];
    s.status[uid] = 'done';
    const it = level.items[uid];
    if (it.keyFor) s.unlocked[it.keyFor] = true;
    else items++;
    order.push(uid);
  }
  return order.length === level.items.length ? order : null;
}

/** gán loại đồ theo thứ tự; chọn biến thể để đồ cùng tông màu nằm cạnh nhau */
function assign(level: LevelDef, order: number[], cats: CategoryId[], tone: boolean) {
  const used: Partial<Record<CategoryId, number[]>> = {};
  let n = 0;
  const placed: LevelItem[] = [];
  for (const uid of order) {
    const it = level.items[uid];
    if (it.keyFor) continue;
    const cat = cats[n++];
    let pool = used[cat];
    if (!pool?.length) pool = used[cat] = [0, 1, 2, 3, 4, 5];
    let pick = 0;
    if (tone) {
      const near = placed.filter((o) => Math.hypot(o.x - it.x, o.y - it.y) < 80 && o.cat !== cat);
      let best = -1;
      pool.forEach((v, i) => {
        const score = near.filter((o) => TONE[o.itemId] === TONE[`${cat}-${v}`]).length;
        if (score > best) {
          best = score;
          pick = i;
        }
      });
    }
    const [v] = pool.splice(pick, 1);
    it.cat = cat;
    it.itemId = `${cat}-${v}`;
    placed.push(it);
  }
}

/** Chơi đúng thứ tự mẫu: trả về đỉnh khay chờ (99 = không đi được). */
function replayPeak(level: LevelDef, order: number[], limit: number): number {
  const s = createGame(level, 'chill');
  for (const uid of order) {
    const box = level.items[uid].hiddenInsideContainerId;
    if (box && !s.opened[box]) {
      if (isLocked(s, box)) return 99;
      openContainer(s, box);
    }
    if (s.status[uid] !== 'field') continue;
    if (level.items[uid].wrapped) s.unwrapped[uid] = true;
    const other = partnerOf(s, uid);
    if (other !== null && isCovered(s, other)) return 99;
    tapItem(s, uid);
    if (s.over === 'full' || s.peakWaiting > limit) return 99;
  }
  return s.over === 'win' ? s.peakWaiting : 99;
}

/** Điểm "bị chôn": món của đợt sau nằm càng sớm (càng trên mặt) càng cao; lộ ngay đầu ván cao nhất. */
function burial(cats: CategoryId[], queue: CategoryId[], surface: number[]): number {
  let score = 0;
  for (let i = 0; i < cats.length; i++) {
    const wave = queue.indexOf(cats[i]);
    if (wave >= 3) score += (cats.length - i) * (i < surface.length && surface[i] ? 3 : 1) * Math.min(3, wave - 2);
  }
  return score;
}

function pickCats(spec: FloorSpec, r: () => number): CategoryId[] {
  const cats = shuffle(CATEGORIES.slice(), r).slice(0, spec.cats);
  const queue = cats.slice();
  // đợt quay lại: danh mục đang ẩn đến thêm lần nữa, nên khay chờ có thể nghẽn thật
  for (let i = 0; queue.length < spec.batches; i++) queue.push(cats[cats.length - 1 - (i % cats.length)]);
  return queue;
}

function build(index: number, spec: FloorSpec, seed: number, attempt: number): LevelDef | null {
  const r = rng(seed * 1009 + attempt);
  const containers = makeContainers(spec.boxes);
  const items: LevelItem[] = layout(spec, containers, r).map((s) => ({ ...s, cat: 'bakery', itemId: 'bakery-0' }));
  const queue = pickCats(spec, r);
  const locks = shuffle(queue.slice(0, 3), r);
  for (const c of containers) if (c.lockCat) c.lockCat = locks.pop() ?? queue[0];
  const level: LevelDef = {
    index,
    building: index < DESIGNED_LEVELS ? Math.floor(index / 3) : Math.floor((index - DESIGNED_LEVELS) / 3) % 3,
    floor: index % 3,
    theme: spec.theme,
    seed,
    items,
    containers,
    queue,
    dim: spec.dim,
    timeLimit: 0,
  };

  const order = peelOrder(level, r);
  if (!order) return null;
  const itemOrder = order.filter((u) => !level.items[u].keyFor);
  // vị trí nào trong thứ tự đang lộ ngay từ đầu
  const fresh = createGame(level, 'chill');
  const surface = itemOrder.map((u) => (fresh.status[u] === 'field' && !isCovered(fresh, u) ? 1 : 0));

  // lời giải dễ nhất: nhóm 3 đợt khách một, trộn trong nhóm
  const cats: CategoryId[] = [];
  for (let g = 0; g < queue.length; g += 3) {
    cats.push(...shuffle(queue.slice(g, g + 3).flatMap((c) => Array<CategoryId>(6).fill(c)), r));
  }
  assign(level, order, cats, false);
  if (replayPeak(level, order, spec.peak) === 99) return null;

  let score = burial(cats, queue, surface);
  // bury âm: dìm món đợt sau xuống đáy (chỉ dùng cho màn làm quen)
  const steps = Math.round(cats.length * 14 * Math.abs(spec.bury));
  const dir = Math.sign(spec.bury);
  for (let n = 0; n < steps; n++) {
    const i = Math.floor(r() * cats.length);
    const j = Math.floor(r() * cats.length);
    if (cats[i] === cats[j]) continue;
    [cats[i], cats[j]] = [cats[j], cats[i]];
    const next = burial(cats, queue, surface);
    if ((next - score) * dir > 0 && (assign(level, order, cats, false), replayPeak(level, order, spec.peak) !== 99)) score = next;
    else [cats[i], cats[j]] = [cats[j], cats[i]];
  }
  assign(level, order, cats, true);

  // ruy-băng: hai món liền nhau trong lời giải, cùng lộ được, nằm cách nhau đủ để thấy sợi dây
  let pairs = 0;
  const spots = shuffle(itemOrder.map((_, i) => i).slice(0, -1), r);
  for (const i of spots) {
    if (pairs >= spec.pairs) break;
    const a = level.items[itemOrder[i]];
    const b = level.items[itemOrder[i + 1]];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (a.pairId !== undefined || b.pairId !== undefined || a.hiddenInsideContainerId || b.hiddenInsideContainerId || d < 55 || d > 170) continue;
    a.pairId = b.pairId = pairs;
    if (replayPeak(level, order, spec.peak + 1) === 99) delete a.pairId, delete b.pairId;
    else pairs++;
  }
  const plain = shuffle(level.items.filter((it) => !it.keyFor && it.pairId === undefined && !it.hiddenInsideContainerId), r);
  // ít nhất một gói giấy lộ ngay đầu ván để người chơi gặp cơ chế này
  const open = plain.findIndex((it) => !isCovered(fresh, it.uid));
  if (open > 0) plain.unshift(...plain.splice(open, 1));
  for (const it of plain.slice(0, spec.wrapped)) it.wrapped = true;

  level.timeLimit = 45 + level.items.length * 4 + containers.length * 6 + (spec.wrapped + spec.pairs * 2) * 3;
  return level;
}

function endlessSpec(index: number): FloorSpec {
  const n = index - DESIGNED_LEVELS;
  const r = rng(7919 * (n + 1));
  const themes = BUILDINGS.flatMap((b) => b.floors.map((f) => f.theme));
  const kinds = shuffle<ContainerKind>(['drawer', 'box', 'curtain', 'drawer'], r).slice(0, 3);
  return {
    theme: themes[Math.floor(r() * themes.length)],
    cats: 9,
    batches: 9,
    boxes: kinds.map((k, i) => [k, (['cat', 'key', null] as Lock[])[i]]),
    hidden: 3,
    maxHeight: 4,
    avgHeight: 2.3,
    wrapped: 4 + (n % 3),
    pairs: 2 + (n % 2),
    dim: n % 3 === 1 ? 2 : 0,
    peak: 5,
    bury: 1,
    seed: 5000 + index * 31,
  };
}

export const specFor = (index: number): FloorSpec =>
  index < DESIGNED_LEVELS ? BUILDINGS[Math.floor(index / 3)].floors[index % 3] : endlessSpec(index);

/** Thử lần sinh thứ `attempt`: trả về màn nếu dựng được (chưa kiểm chứng). */
export const tryLevel = (index: number, seed: number, attempt: number, tune?: Partial<FloorSpec>) =>
  build(index, { ...specFor(index), ...tune }, seed, attempt);

const cache = new Map<string, LevelDef>();

export function makeLevel(index: number, seedOverride?: number): LevelDef {
  const spec = specFor(index);
  const seed = seedOverride ?? spec.seed;
  const key = `${index}:${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let level: LevelDef | null = null;
  if (seedOverride === undefined && spec.attempt !== undefined) level = build(index, spec, seed, spec.attempt);
  // màn ngẫu nhiên: chỉ nhận màn SmartBot thắng được
  for (let attempt = 0; !level && attempt < 80; attempt++) {
    const made = build(index, spec, seed, attempt);
    if (made && smartPlay(made, 4, 8).win) level = made;
  }
  // phương án cuối: bớt chôn, chắc chắn giải được
  for (let attempt = 0; !level && attempt < 200; attempt++) {
    const made = build(index, { ...spec, bury: 0.2, peak: 4, pairs: 0 }, seed, attempt);
    if (made && smartPlay(made).win) level = made;
  }
  if (!level) throw new Error(`Không dựng được màn ${index}`);
  cache.set(key, level);
  return level;
}

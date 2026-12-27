// 3 Tòa Tiệm × 3 tầng + màn vô hạn theo seed.
// Cách sinh: xếp cụm, chọn trước một thứ tự nhặt hợp lệ, gán loại đồ theo thứ tự đó rồi đổi chỗ loại đồ
// cho tới khi độ lộ và số bẫy của 3 khay đầu đúng ý đồ từng màn (vẫn giữ lời giải), cuối cùng cho SmartBot chơi thử.
import { CATEGORIES } from './catalog';
import { layoutFor, SPOT_PREFS, SPOTS, type Layout, type SpotId } from './roomLayout';
import { BOX_H, BOX_W, covered, INSIDE_SIZE, INSIDE_SPOTS, overlap, scatter } from './scatter';
import { createGame, isLocked, isCovered, openContainer, partnerOf, tapItem } from './engine';
import { rng, shuffle } from './rng';
import { smartPlay } from './solver';
import { TONE } from './tones';
import type { CategoryId, Container, ContainerKind, Layer, LevelDef, LevelItem, ThemeId } from './types';

export { rng } from './rng';

export const WORLD_W = 360;
export const WORLD_H = 500;
export const DESIGNED_LEVELS = 9;

type Lock = 'cat' | 'key' | null;

interface FloorSpec {
  theme: ThemeId;
  /** số danh mục khác nhau, và số đợt khách (đợt > danh mục = có danh mục quay lại) */
  cats: number;
  batches: number;
  boxes: [ContainerKind, Lock][];
  hidden: number;
  /** số tầng tối đa và số món mỗi cụm */
  maxHeight: number;
  pile: number;
  /** tỉ lệ món của 3 khay đầu lộ ngay lúc mở màn, và số món loại đó bị món khay sau đè */
  open: number;
  traps: number;
  squeeze: number;
  wrapped: number;
  pairs: number;
  dim: number;
  /** khay chờ cao nhất của lời giải mẫu */
  peak: number;
  seed: number;
  /** lần sinh đã kiểm chứng (màn thiết kế không cần chạy bot lúc chơi) */
  attempt?: number;
}

/** huy hiệu độ khó 1..3 trên bản đồ */
export const DIFFICULTY = [1, 1, 2, 2, 2, 2, 3, 3, 3];

/** dải tỉ lệ thắng mong muốn của BlindBot (bấm bừa) cho 9 màn; màn vô hạn giữ ≤ 10% */
export const BANDS: [number, number][] = [
  [0.75, 0.85], [0.5, 0.65], [0.3, 0.45],
  [0.1, 0.3], [0.1, 0.3], [0.1, 0.3],
  [0.02, 0.1], [0, 0.1], [0, 0.08],
];

export const BUILDINGS: { id: number; floors: FloorSpec[] }[] = [
  {
    id: 0,
    floors: [
      { theme: 'bakery', cats: 4, batches: 6, boxes: [['drawer', null]], hidden: 2, maxHeight: 3, pile: 3, open: 0.66, traps: 2, squeeze: 0, wrapped: 0, pairs: 0, dim: 0, peak: 5, seed: 101, attempt: 802 },
      { theme: 'grocery', cats: 4, batches: 6, boxes: [['drawer', null]], hidden: 3, maxHeight: 3, pile: 4, open: 0.46, traps: 3, squeeze: 1, wrapped: 0, pairs: 0, dim: 0, peak: 5, seed: 202, attempt: 312 },
      { theme: 'attic', cats: 5, batches: 5, boxes: [['drawer', 'key'], ['box', null]], hidden: 3, maxHeight: 3, pile: 4, open: 0.6, traps: 3, squeeze: 1, wrapped: 0, pairs: 0, dim: 0, peak: 5, seed: 303, attempt: 2732 },
    ],
  },
  {
    id: 1,
    floors: [
      { theme: 'drinkbar', cats: 5, batches: 5, boxes: [['curtain', null], ['drawer', null]], hidden: 3, maxHeight: 4, pile: 4, open: 0.32, traps: 4, squeeze: 3, wrapped: 2, pairs: 0, dim: 0, peak: 6, seed: 404, attempt: 1059 },
      { theme: 'snacks', cats: 5, batches: 5, boxes: [['drawer', null], ['box', 'cat']], hidden: 3, maxHeight: 4, pile: 4, open: 0.35, traps: 4, squeeze: 2, wrapped: 2, pairs: 0, dim: 2, peak: 6, seed: 505, attempt: 1230 },
      { theme: 'rooftop', cats: 5, batches: 5, boxes: [['box', 'cat'], ['drawer', 'key'], ['curtain', null]], hidden: 3, maxHeight: 4, pile: 4, open: 0.34, traps: 3, squeeze: 1, wrapped: 4, pairs: 0, dim: 0, peak: 6, seed: 606, attempt: 2509 },
    ],
  },
  {
    id: 2,
    floors: [
      { theme: 'beach', cats: 5, batches: 5, boxes: [['box', null], ['curtain', 'cat'], ['drawer', 'key']], hidden: 3, maxHeight: 4, pile: 4, open: 0.32, traps: 5, squeeze: 5, wrapped: 4, pairs: 2, dim: 0, peak: 6, seed: 707, attempt: 1300 },
      { theme: 'workshop', cats: 8, batches: 8, boxes: [['drawer', 'cat'], ['drawer', 'key'], ['box', 'cat'], ['curtain', null]], hidden: 3, maxHeight: 4, pile: 4, open: 0.26, traps: 5, squeeze: 5, wrapped: 5, pairs: 3, dim: 0, peak: 6, seed: 808, attempt: 96 },
      { theme: 'keepsake', cats: 9, batches: 9, boxes: [['drawer', 'key'], ['curtain', 'cat'], ['box', 'cat'], ['drawer', null]], hidden: 3, maxHeight: 4, pile: 4, open: 0.25, traps: 3, squeeze: 1, wrapped: 6, pairs: 4, dim: 0, peak: 6, seed: 909, attempt: 112 },
    ],
  },
];

function makeContainers(kinds: [ContainerKind, Lock][], r: () => number): Container[] {
  const taken = new Set<SpotId>();
  return kinds.map(([kind, lock], i) => {
    // mỗi loại ưa một kiểu chỗ; hai chỗ đầu danh sách đổi bên ngẫu nhiên
    const prefs = SPOT_PREFS[kind];
    const order = [...shuffle(prefs.slice(0, 2), r), ...prefs.slice(2)];
    const spot = order.find((id) => !taken.has(id))!;
    taken.add(spot);
    return { id: `c${i}`, kind, ...SPOTS[spot], w: BOX_W, h: BOX_H, lockKey: lock === 'key' || undefined, lockCat: lock === 'cat' ? 'bakery' : undefined };
  });
}

type Slot = Omit<LevelItem, 'cat' | 'itemId'>;

function layout(spec: FloorSpec, room: Layout, containers: Container[], r: () => number): Slot[] | null {
  const keys = containers.filter((c) => c.lockKey);
  const total = spec.batches * 6 + keys.length;
  const slots: Slot[] = [];
  for (const c of containers) {
    for (let i = 0; i < spec.hidden; i++) {
      const [dx, dy] = INSIDE_SPOTS[i];
      slots.push({ uid: slots.length, x: c.x + dx, y: c.y + dy, size: INSIDE_SIZE, layer: 1, rot: (r() - 0.5) * 0.3, hiddenInsideContainerId: c.id });
    }
  }
  const field = total - slots.length;
  const spots = scatter(field, { pile: spec.pile, layers: spec.maxHeight }, room.surfaces, containers, r);
  if (!spots) return null;
  for (const p of spots) slots.push({ uid: slots.length, x: p.x, y: p.y, size: p.size, layer: p.layer as Layer, rot: (r() - 0.5) * 0.56 * room.surfaces[p.surface!].tilt });
  // chìa khóa nằm dưới lớp đồ khác
  const floor = slots.filter((s) => !s.hiddenInsideContainerId);
  const buried = shuffle(floor.filter((s) => s.layer === 0 && covered(s, floor) >= 0.38), r);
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

export interface Tactics {
  /** tỉ lệ món 3 khay đầu đang lộ ngay lúc mở màn (kể cả món trong tủ vào mẫu số) */
  exposed: number;
  /** món 3 khay đầu bị món khay sau đè: phải cất tạm vào khay chờ mới moi được */
  traps: number;
  /** trong đó bị món "Kế tiếp" đè */
  next: number;
  /** món 3 khay đầu giấu trong tủ */
  stashed: number;
  /** khay đầu "rẻ" nhất vẫn phải dọn chừng này món nhóm sau đè bên trên: sức ép lên khay chờ */
  squeeze: number;
}

/** quan hệ che lúc mở màn chỉ phụ thuộc hình học: tính một lần, rồi đo lại nhanh sau mỗi lần đổi loại đồ */
function meter(level: LevelDef, want = 0): () => Tactics & { load: number } {
  const s = createGame(level, 'chill');
  const opening = level.queue.slice(0, 3);
  const floor = level.items.filter((it) => !it.hiddenInsideContainerId);
  const info = level.items.map((it) => {
    const shown = s.status[it.uid] === 'field';
    const stuck = shown && isCovered(s, it.uid);
    const above = stuck ? floor.filter((o) => o.layer > it.layer && !o.keyFor && overlap(it, o) > 0) : [];
    return { it, free: shown && !stuck, above, hidden: !!it.hiddenInsideContainerId };
  });
  // mọi món nằm chồng phía trên, kể cả gián tiếp
  const over = new Map<LevelItem, Set<LevelItem>>();
  const stack = (it: LevelItem): Set<LevelItem> => {
    let set = over.get(it);
    if (!set) {
      set = new Set();
      over.set(it, set);
      if (!it.hiddenInsideContainerId) {
        for (const o of floor) {
          if (o.layer > it.layer && overlap(it, o) > 0.15) {
            set.add(o);
            for (const q of stack(o)) set.add(q);
          }
        }
      }
    }
    return set;
  };
  level.items.forEach(stack);
  return () => {
    let mine = 0;
    let free = 0;
    let traps = 0;
    let next = 0;
    let stashed = 0;
    for (const x of info) {
      if (x.it.keyFor || !opening.includes(x.it.cat)) continue;
      mine++;
      if (x.free) free++;
      if (x.hidden) stashed++;
      if (x.above.some((o) => !opening.includes(o.cat))) traps++;
      if (x.above.some((o) => o.cat === level.queue[3])) next++;
    }
    let squeeze = Infinity;
    let load = 0;
    for (const cat of opening) {
      const dig = new Set<LevelItem>();
      for (const x of info) if (!x.it.keyFor && x.it.cat === cat) for (const o of stack(x.it)) if (!o.keyFor && !opening.includes(o.cat)) dig.add(o);
      squeeze = Math.min(squeeze, dig.size);
      load += Math.min(dig.size, want);
    }
    return { exposed: free / mine, traps, next, stashed, squeeze, load };
  };
}

export const tactics = (level: LevelDef): Tactics => meter(level)();

/** càng cao càng đúng ý đồ của tầng */
function tacticScore(t: Tactics & { load: number }, index: number, spec: FloorSpec): number {
  const stash = index === 0 ? 0 : Math.min(t.stashed, 2) * 8 - Math.max(0, t.stashed - 4) * 3;
  // màn vô tận chỉ sinh ngẫu nhiên, không chọn lọc được: độ lộ phải nặng hơn hẳn các bẫy
  const weight = index < DESIGNED_LEVELS ? 200 : 900;
  return -Math.abs(t.exposed - spec.open) * weight + Math.min(t.traps, spec.traps) * 6 + Math.min(t.next, 3) * 4 + Math.min(t.squeeze, spec.squeeze) * 8 + t.load * 4 + stash;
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
  const containers = makeContainers(spec.boxes, r);
  const slots = layout(spec, layoutFor(index, seed), containers, r);
  if (!slots) return null;
  const items: LevelItem[] = slots.map((s) => ({ ...s, cat: 'bakery', itemId: 'bakery-0' }));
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
  const fresh = createGame(level, 'chill');

  // lời giải dễ nhất: nhóm 3 đợt khách một, trộn trong nhóm
  const cats: CategoryId[] = [];
  let solvable = false;
  for (let tries = 0; !solvable && tries < 8; tries++) {
    cats.length = 0;
    for (let g = 0; g < queue.length; g += 3) {
      cats.push(...shuffle(queue.slice(g, g + 3).flatMap((c) => Array<CategoryId>(6).fill(c)), r));
    }
    assign(level, order, cats, false);
    solvable = replayPeak(level, order, spec.peak) !== 99;
  }
  if (!solvable) return null;

  // đổi chỗ loại đồ cho tới khi độ lộ và số bẫy đúng ý đồ; mỗi bước đều giữ lời giải mẫu
  const measure = meter(level, spec.squeeze);
  let score = tacticScore(measure(), index, spec);
  // màn vô tận dựng ngay lúc chơi nên dò ngắn hơn (màn thiết kế chỉ dựng đúng một lần sinh đã chọn)
  const rounds = cats.length * (index < DESIGNED_LEVELS ? 12 : 12);
  for (let n = 0, stale = 0; n < rounds && stale < cats.length * (index < DESIGNED_LEVELS ? 3 : 8); n++, stale++) {
    const i = Math.floor(r() * cats.length);
    const j = Math.floor(r() * cats.length);
    if (cats[i] === cats[j]) continue;
    [cats[i], cats[j]] = [cats[j], cats[i]];
    assign(level, order, cats, false);
    const next = tacticScore(measure(), index, spec);
    // đi ngang thỉnh thoảng để thoát kẹt
    if ((next > score || (next === score && r() < 0.12)) && replayPeak(level, order, spec.peak) !== 99) {
      if (next > score) stale = 0;
      score = next;
    } else [cats[i], cats[j]] = [cats[j], cats[i]];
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
    pile: 4,
    open: 0.22,
    traps: 5,
    squeeze: 5,
    wrapped: 4 + (n % 3),
    pairs: 2 + (n % 2),
    dim: n % 3 === 1 ? 2 : 0,
    peak: 6,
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
  // phương án cuối: bớt bẫy, chắc chắn giải được
  for (let attempt = 0; !level && attempt < 200; attempt++) {
    const made = build(index, { ...spec, open: 0.45, traps: 2, squeeze: 1, peak: 4, pairs: 0 }, seed, attempt);
    if (made && smartPlay(made).win) level = made;
  }
  if (!level) throw new Error(`Không dựng được màn ${index}`);
  cache.set(key, level);
  return level;
}

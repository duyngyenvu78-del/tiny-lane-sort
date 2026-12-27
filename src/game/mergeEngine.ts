// Luật chơi Merge-2. Mọi hàm sửa thẳng ShopState truyền vào; không đụng DOM.
import { CHAIN_MAX, ENDLESS, genShop, isItemKey, itemKey, nextItem, nightShops, orderValue, parseItem, RULES, sellValue, SHOPS } from './mergeChains';
import { ACTIVE_ORDERS, shiftOrders } from './mergeOrders';
import { BAG_SIZE, CELLS, COLS, ROWS, type Album, type Boost, type Cell, type Energy, type GenCell, type ItemKey, type Order, type ShopId, type ShopState, type Streak } from './mergeTypes';
import { rng, shuffle } from './rng';
import type { MascotId } from './types';

const MASCOT_ORDER: MascotId[] = ['fox', 'cat', 'bunny', 'bear', 'owl', 'duck'];

export const col = (i: number) => i % COLS;
export const row = (i: number) => Math.floor(i / COLS);

/** bóng dưới giấy gói: càng xa giữa bàn cấp càng cao (số = cấp, s = chuỗi phụ) */
const WRAP_PLAN = ['2', '2', '2s', '2', '2', '2s', '2', '2', '2s', '2', '2', '2s', '2', '3', '3', '3s', '3', '3', '4', '4', '5'];

export function createShop(shop: ShopId, seed = Date.now(), night = 0): ShopState {
  // Phố Đêm: ba máy của ba tiệm; tiệm thường: hai máy của chính nó
  const homes = shop === ENDLESS ? nightShops(night) : [SHOPS[shop]];
  const gens = shop === ENDLESS ? homes.map((h) => h.gens[0]) : homes[0].gens;
  const r = rng(seed);
  const board: Cell[] = Array.from({ length: CELLS }, () => null);
  // khoảng cách tới giữa bàn, xáo nhẹ để viền giấy không thẳng hàng
  const far = shuffle(Array.from({ length: CELLS }, (_, i) => i), r)
    .map((i) => ({ i, d: Math.hypot((col(i) - (COLS - 1) / 2) * 1.15, row(i) - (ROWS - 1) / 2) + r() * 0.6 }))
    .sort((a, b) => b.d - a.d)
    .slice(0, WRAP_PLAN.length)
    .reverse();
  far.forEach(({ i }, k) => {
    const plan = WRAP_PLAN[k];
    const home = homes[k % homes.length];
    board[i] = { t: 'wrap', id: itemKey(plan.endsWith('s') ? home.side : home.main, parseInt(plan, 10)) };
  });
  const free = () => board.map((c, i) => [c, i] as const).filter(([c]) => !c).map(([, i]) => i);
  const center = free().sort((a, b) => Math.hypot(col(a) - 3, row(a) - 3.5) - Math.hypot(col(b) - 3, row(b) - 3.5));
  gens.forEach((g, k) => (board[center[k]] = { t: 'gen', g, uses: 0, until: 0 }));
  // vài món mồi để cú ghép đầu tiên có ngay
  for (let k = 0; k < 4; k++) board[center[gens.length + k]] = { t: 'item', id: itemKey(homes[Math.floor(k / 2) % homes.length].main, 1) };
  const s: ShopState = { shop, board, bag: Array(BAG_SIZE).fill(null), orders: [], called: 0, served: 0, goods: 0, tips: 0, claimed: false, bestStreak: 1, feverUps: 0 };
  if (shop === ENDLESS) s.night = night;
  callOrders(s);
  return s;
}

/** ca mới trên bàn cũ (chơi lại tiệm) */
export function restartShift(s: ShopState) {
  Object.assign(s, { orders: [], called: 0, served: 0, goods: 0, tips: 0, claimed: false, bestStreak: 1, feverUps: 0 });
  callOrders(s);
}

export const orderCount = (shop: ShopId) => shiftOrders(shop).length;
export const shiftDone = (s: ShopState) => s.served >= orderCount(s.shop);

/** thời gian thanh tiền bo: món càng lớn càng được nhiều thời gian */
const tipTime = (items: ItemKey[]) => 45_000 + items.reduce((a, id) => a + 2 ** parseItem(id).level * 4_000, 0);

export function callOrders(s: ShopState) {
  const list = shiftOrders(s.shop, s.night);
  while (s.orders.length < ACTIVE_ORDERS[s.shop] && s.called < list.length) {
    const spec = list[s.called];
    const busy = new Set(s.orders.map((o) => o.mascot));
    let k = s.shop * 2 + s.called;
    while (busy.has(MASCOT_ORDER[k % 6])) k++;
    const tipMs = tipTime(spec.items);
    s.orders.push({ n: s.called, items: [...spec.items], mascot: MASCOT_ORDER[k % 6], vip: !!spec.vip, tipMs, tipLeft: tipMs });
    s.called++;
  }
}

/** thanh tiền bo chỉ chạy lúc đang chơi */
export function tickTips(s: ShopState, ms: number) {
  for (const o of s.orders) o.tipLeft = Math.max(0, o.tipLeft - ms);
}

// ---------- năng lượng ----------

export function energyNow(e: Energy, now: number): Energy {
  if (e.value >= RULES.energyMax) return { value: e.value, at: now };
  // đồng hồ máy bị chỉnh lùi: tính lại từ bây giờ
  if (now < e.at) return { value: e.value, at: now };
  const gained = Math.floor((now - e.at) / RULES.energyMs);
  if (!gained) return e;
  const value = Math.min(RULES.energyMax, e.value + gained);
  return { value, at: value >= RULES.energyMax ? now : e.at + gained * RULES.energyMs };
}

// ---------- Máy Sinh Đồ ----------

export const emptyCells = (s: ShopState) => s.board.reduce<number[]>((a, c, i) => (c ? a : (a.push(i), a)), []);

export function nearestEmpty(s: ShopState, from: number): number | null {
  let best: number | null = null;
  let bestD = Infinity;
  for (const i of emptyCells(s)) {
    const d = Math.hypot(col(i) - col(from), row(i) - row(from));
    if (d < bestD) [best, bestD] = [i, d];
  }
  return best;
}

export const genResting = (g: GenCell, now: number) => g.until > now;

export function recharge(s: ShopState, at: number) {
  const c = s.board[at];
  if (c?.t === 'gen') Object.assign(c, { uses: 0, until: 0 });
}

export type SpawnResult =
  | { ok: true; at: number; id: ItemKey; energy: Energy; tired: boolean; jackpot: boolean; boosted: boolean }
  | { ok: false; reason: 'full' | 'energy' | 'rest' | 'none' };

/**
 * Chạm Máy Sinh Đồ. Bàn kín hoặc máy đang nghỉ thì KHÔNG trừ năng lượng.
 * ×1 ra C1 (đôi khi C2), ×2 ra C2, ×4 ra C3 (hiếm khi C4). `rush` nâng thêm một cấp.
 */
export function spawn(s: ShopState, genAt: number, energy: Energy, now: number, r: () => number = Math.random, mult: Boost = 1, rush = false): SpawnResult {
  const gen = s.board[genAt];
  if (gen?.t !== 'gen') return { ok: false, reason: 'none' };
  const at = nearestEmpty(s, genAt);
  if (at === null) return { ok: false, reason: 'full' };
  if (genResting(gen, now)) return { ok: false, reason: 'rest' };
  const e = energyNow(energy, now);
  if (e.value < mult) return { ok: false, reason: 'energy' };
  const def = genShop(gen.g);
  const chain = r() < RULES.sideRate ? def.side : def.main;
  const jackpot = mult === 4 && r() < RULES.jackpotRate;
  const rolled = mult === 1 ? (r() < RULES.level2Rate ? 2 : 1) : mult === 2 ? 2 : jackpot ? 4 : 3;
  const level = Math.min(CHAIN_MAX[chain], rolled + (rush ? 1 : 0));
  const id = itemKey(chain, level);
  s.board[at] = { t: 'item', id };
  if (gen.until) Object.assign(gen, { uses: 0, until: 0 });
  gen.uses++;
  const tired = gen.uses >= RULES.genUses;
  if (tired) gen.until = now + RULES.genRestMs;
  // đang đầy thì đồng hồ hồi bắt đầu từ cú chạm này
  return { ok: true, at, id, tired, jackpot, boosted: level > rolled, energy: { value: e.value - mult, at: e.value >= RULES.energyMax ? now : e.at } };
}

// ---------- chuỗi lửa ----------

/** giao một đơn: còn tiền bo, hoặc lửa chưa nguội, thì chuỗi lên một nấc */
export function feverDeliver(f: Streak, tipped: boolean): Streak {
  const level = tipped || f.heat > 0 ? Math.min(3, f.level + 1) : 1;
  return { level, heat: RULES.fireMs, rush: level === 3 ? RULES.rushTaps : f.rush };
}

export function feverTick(f: Streak, ms: number): Streak {
  if (!f.heat) return f;
  const heat = Math.max(0, f.heat - ms);
  return { ...f, heat, level: heat ? f.level : 1 };
}

// ---------- bong bóng bản sao ----------

/** sau cú ghép ra món ≥ C4: may mắn thì văng thêm một bản sao bọc bong bóng */
export function makeBubble(s: ShopState, from: number, r: () => number = Math.random): number | null {
  const c = s.board[from];
  if (c?.t !== 'item' || parseItem(c.id).level < 4 || r() >= (SHOPS[s.shop]?.bubbleRate ?? RULES.bubbleRate)) return null;
  const at = nearestEmpty(s, from);
  if (at !== null) s.board[at] = { t: 'bubble', id: c.id, left: RULES.bubbleMs };
  return at;
}

/** trả về các ô bong bóng vừa hết giờ (đã nổ) */
export function tickBubbles(s: ShopState, ms: number): number[] {
  const popped: number[] = [];
  s.board.forEach((c, i) => {
    if (c?.t !== 'bubble') return;
    c.left -= ms;
    if (c.left > 0) return;
    s.board[i] = null;
    popped.push(i);
  });
  return popped;
}

export function openBubble(s: ShopState, at: number): boolean {
  const c = s.board[at];
  if (c?.t !== 'bubble') return false;
  s.board[at] = { t: 'item', id: c.id };
  return true;
}

export const bubblePrice = (id: ItemKey) => orderValue(id);

// ---------- đạo cụ ----------

export type ToolResult = 'ok' | 'target' | 'full';

/** Sao Hợp Nhất: nâng thẳng một cấp cho món bất kỳ còn lên được */
export function useStar(s: ShopState, at: number): ToolResult {
  const c = s.board[at];
  const up = c?.t === 'item' ? nextItem(c.id) : null;
  if (!up) return 'target';
  s.board[at] = { t: 'item', id: up };
  return 'ok';
}

/** Kéo Tách Đôi: một món cấp ≥ 2 thành hai món thấp hơn một cấp */
export function useSplit(s: ShopState, at: number): ToolResult {
  const c = s.board[at];
  if (c?.t !== 'item') return 'target';
  const { chain, level } = parseItem(c.id);
  if (level < 2) return 'target';
  const other = nearestEmpty(s, at);
  if (other === null) return 'full';
  const id = itemKey(chain, level - 1);
  s.board[at] = { t: 'item', id };
  s.board[other] = { t: 'item', id };
  return 'ok';
}

// ---------- sổ tay ----------

/** ghi các món đang có (kèm mọi cấp dưới nó); trả về đúng `album` nếu không có gì mới */
export function discover(album: Album, ids: ItemKey[]): Album {
  const found = new Set(album.found);
  for (const id of ids) {
    const { chain, level } = parseItem(id);
    for (let n = 1; n <= level; n++) found.add(itemKey(chain, n));
  }
  return found.size === album.found.length ? album : { ...album, found: [...found] };
}

export const ownedIds = (s: ShopState): ItemKey[] => [...s.board.flatMap((c) => (c?.t === 'item' ? [c.id] : [])), ...s.bag.filter((b): b is ItemKey => !!b)];

// ---------- kéo thả / ghép ----------

export type DropKind = 'merge' | 'unwrap' | 'move' | 'swap';

/** thả ô `from` lên ô `to` sẽ ra chuyện gì (không sửa gì) */
export function dropKind(s: ShopState, from: number, to: number): DropKind | null {
  const a = s.board[from];
  if (from === to || !a || a.t === 'wrap' || to < 0 || to >= CELLS) return null;
  const b = s.board[to];
  if (!b) return 'move';
  if (a.t === 'item' && (b.t === 'item' || b.t === 'wrap') && a.id === b.id && nextItem(a.id)) return b.t === 'wrap' ? 'unwrap' : 'merge';
  return b.t === 'wrap' ? null : 'swap';
}

export function drop(s: ShopState, from: number, to: number): DropKind | null {
  const kind = dropKind(s, from, to);
  if (!kind) return null;
  const a = s.board[from];
  if (kind === 'merge' || kind === 'unwrap') {
    s.board[to] = { t: 'item', id: nextItem((a as { id: ItemKey }).id)! };
    s.board[from] = null;
  } else {
    s.board[from] = s.board[to];
    s.board[to] = a;
  }
  return kind;
}

export const canMerge = (s: ShopState, from: number, to: number) => {
  const k = dropKind(s, from, to);
  return k === 'merge' || k === 'unwrap';
};

/** mọi cặp đang ghép được (ô đi trước luôn là món mở) */
export function mergePairs(s: ShopState): [number, number][] {
  const out: [number, number][] = [];
  for (let a = 0; a < CELLS; a++) {
    if (s.board[a]?.t !== 'item') continue;
    for (let b = 0; b < CELLS; b++) {
      if (s.board[b]?.t === 'item' && b <= a) continue;
      if (canMerge(s, a, b)) out.push([a, b]);
    }
  }
  return out;
}

// ---------- kho tạm & bán ----------

export const bagCount = (s: ShopState) => s.bag.filter(Boolean).length;

export function toBag(s: ShopState, at: number): boolean {
  const c = s.board[at];
  const slot = s.bag.indexOf(null);
  if (c?.t !== 'item' || slot < 0) return false;
  s.bag[slot] = c.id;
  s.board[at] = null;
  return true;
}

export function fromBag(s: ShopState, slot: number): number | null {
  const id = s.bag[slot];
  const at = nearestEmpty(s, Math.floor(ROWS / 2) * COLS + Math.floor(COLS / 2));
  if (!id || at === null) return null;
  s.board[at] = { t: 'item', id };
  s.bag[slot] = null;
  return at;
}

export interface Sale {
  id: ItemKey;
  at: number;
  price: number;
}

export function sell(s: ShopState, at: number): Sale | null {
  const c = s.board[at];
  if (c?.t !== 'item') return null;
  s.board[at] = null;
  return { id: c.id, at, price: sellValue(c.id) };
}

/** trả món về ô cũ (hoặc ô trống gần nhất); null nếu bàn kín */
export function undoSell(s: ShopState, sale: Sale): number | null {
  const at = s.board[sale.at] ? nearestEmpty(s, sale.at) : sale.at;
  if (at === null) return null;
  s.board[at] = { t: 'item', id: sale.id };
  return at;
}

// ---------- giao đơn ----------

export interface Source {
  cell?: number;
  bag?: number;
}

/** nơi lấy từng món của đơn (ưu tiên trên bàn, rồi tới kho); null nếu thiếu */
export function orderSources(s: ShopState, o: Order): Source[] | null {
  const cells = new Set<number>();
  const slots = new Set<number>();
  const out: Source[] = [];
  for (const id of o.items) {
    const cell = s.board.findIndex((c, i) => c?.t === 'item' && c.id === id && !cells.has(i));
    if (cell >= 0) {
      cells.add(cell);
      out.push({ cell });
      continue;
    }
    const bag = s.bag.findIndex((v, i) => v === id && !slots.has(i));
    if (bag < 0) return null;
    slots.add(bag);
    out.push({ bag });
  }
  return out;
}

export interface Delivery {
  order: Order;
  from: Source[];
  base: number;
  tip: number;
  hearts: number;
}

export function quote(o: Order) {
  const base = o.items.reduce((a, id) => a + orderValue(id), 0) * (o.vip ? 2 : 1);
  const rate = o.tipLeft > 0 ? RULES.tipMin + (RULES.tipMax - RULES.tipMin) * (o.tipLeft / o.tipMs) : 0;
  return { base, tip: rate ? Math.max(1, Math.round(base * rate)) : 0 };
}

export function deliver(s: ShopState, n: number): Delivery | null {
  const order = s.orders.find((o) => o.n === n);
  const from = order && orderSources(s, order);
  if (!order || !from) return null;
  for (const src of from) {
    if (src.cell !== undefined) s.board[src.cell] = null;
    else s.bag[src.bag!] = null;
  }
  const { base, tip } = quote(order);
  s.orders = s.orders.filter((o) => o !== order);
  s.served++;
  s.goods += base;
  s.tips += tip;
  callOrders(s);
  return { order, from, base, tip, hearts: tip ? 1 : 0 };
}

// ---------- đọc bản lưu ----------

/** bản lưu hỏng (hoặc từ phiên bản lạ) thì bỏ bàn đó, không để màn hình trắng */
export function validShop(v: unknown, shop: ShopId): v is ShopState {
  const s = v as ShopState;
  if (!s || s.shop !== shop || !Array.isArray(s.board) || s.board.length !== CELLS) return false;
  if (!Array.isArray(s.bag) || ![4, 6, 8].includes(s.bag.length) || !s.bag.every((b) => b === null || isItemKey(b))) return false;
  const gens = shop === ENDLESS ? SHOPS.flatMap((d) => d.gens) : SHOPS[shop].gens;
  if (shop === ENDLESS && !Number.isFinite(s.night)) return false;
  const cellOk = (c: Cell) =>
    c === null || (c.t === 'gen' ? gens.includes(c.g) : (c.t === 'item' || c.t === 'wrap' || (c.t === 'bubble' && Number.isFinite(c.left))) && isItemKey(c.id));
  if (!s.board.every(cellOk) || !s.board.some((c) => c?.t === 'gen')) return false;
  if (![s.called, s.served, s.goods, s.tips].every(Number.isFinite)) return false;
  return Array.isArray(s.orders) && s.orders.every((o) => Array.isArray(o.items) && o.items.every(isItemKey) && MASCOT_ORDER.includes(o.mascot));
}

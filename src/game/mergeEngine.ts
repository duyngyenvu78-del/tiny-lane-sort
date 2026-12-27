// Luật chơi Merge-2. Mọi hàm sửa thẳng ShopState truyền vào; không đụng DOM.
import { isItemKey, itemKey, nextItem, orderValue, parseItem, RULES, sellValue, SHOPS } from './mergeChains';
import { ACTIVE_ORDERS, SHIFTS } from './mergeOrders';
import { BAG_SIZE, CELLS, COLS, ROWS, type Cell, type Energy, type GenCell, type ItemKey, type Order, type ShopId, type ShopState } from './mergeTypes';
import { rng, shuffle } from './rng';
import type { MascotId } from './types';

const MASCOT_ORDER: MascotId[] = ['fox', 'cat', 'bunny', 'bear', 'owl', 'duck'];

export const col = (i: number) => i % COLS;
export const row = (i: number) => Math.floor(i / COLS);

/** bóng dưới giấy gói: càng xa giữa bàn cấp càng cao (số = cấp, s = chuỗi phụ) */
const WRAP_PLAN = ['2', '2', '2s', '2', '2', '2s', '2', '2', '2s', '2', '2', '2s', '2', '3', '3', '3s', '3', '3', '4', '4', '5'];

export function createShop(shop: ShopId, seed = Date.now()): ShopState {
  const def = SHOPS[shop];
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
    board[i] = { t: 'wrap', id: itemKey(plan.endsWith('s') ? def.side : def.main, parseInt(plan, 10)) };
  });
  const free = () => board.map((c, i) => [c, i] as const).filter(([c]) => !c).map(([, i]) => i);
  const center = free().sort((a, b) => Math.hypot(col(a) - 3, row(a) - 3.5) - Math.hypot(col(b) - 3, row(b) - 3.5));
  def.gens.forEach((g, k) => (board[center[k]] = { t: 'gen', g, uses: 0, until: 0 }));
  // vài món mồi để cú ghép đầu tiên có ngay
  for (let k = 0; k < 4; k++) board[center[def.gens.length + k]] = { t: 'item', id: itemKey(def.main, 1) };
  const s: ShopState = { shop, board, bag: Array(BAG_SIZE).fill(null), orders: [], called: 0, served: 0, goods: 0, tips: 0, claimed: false };
  callOrders(s);
  return s;
}

/** ca mới trên bàn cũ (chơi lại tiệm) */
export function restartShift(s: ShopState) {
  Object.assign(s, { orders: [], called: 0, served: 0, goods: 0, tips: 0, claimed: false });
  callOrders(s);
}

export const orderCount = (shop: ShopId) => SHIFTS[shop].length;
export const shiftDone = (s: ShopState) => s.served >= orderCount(s.shop);

/** thời gian thanh tiền bo: món càng lớn càng được nhiều thời gian */
const tipTime = (items: ItemKey[]) => 45_000 + items.reduce((a, id) => a + 2 ** parseItem(id).level * 4_000, 0);

export function callOrders(s: ShopState) {
  const list = SHIFTS[s.shop];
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
  | { ok: true; at: number; id: ItemKey; energy: Energy; tired: boolean }
  | { ok: false; reason: 'full' | 'energy' | 'rest' | 'none' };

/** chạm Máy Sinh Đồ. Bàn kín hoặc máy đang nghỉ thì KHÔNG trừ năng lượng. */
export function spawn(s: ShopState, genAt: number, energy: Energy, now: number, r: () => number = Math.random): SpawnResult {
  const gen = s.board[genAt];
  if (gen?.t !== 'gen') return { ok: false, reason: 'none' };
  const at = nearestEmpty(s, genAt);
  if (at === null) return { ok: false, reason: 'full' };
  if (genResting(gen, now)) return { ok: false, reason: 'rest' };
  const e = energyNow(energy, now);
  if (e.value < 1) return { ok: false, reason: 'energy' };
  const def = SHOPS[s.shop];
  const id = itemKey(r() < RULES.sideRate ? def.side : def.main, r() < RULES.level2Rate ? 2 : 1);
  s.board[at] = { t: 'item', id };
  if (gen.until) Object.assign(gen, { uses: 0, until: 0 });
  gen.uses++;
  const tired = gen.uses >= RULES.genUses;
  if (tired) gen.until = now + RULES.genRestMs;
  // đang đầy thì đồng hồ hồi bắt đầu từ cú chạm này
  return { ok: true, at, id, tired, energy: { value: e.value - 1, at: e.value >= RULES.energyMax ? now : e.at } };
}

// ---------- kéo thả / ghép ----------

export type DropKind = 'merge' | 'unwrap' | 'move' | 'swap';

/** thả ô `from` lên ô `to` sẽ ra chuyện gì (không sửa gì) */
export function dropKind(s: ShopState, from: number, to: number): DropKind | null {
  const a = s.board[from];
  if (from === to || !a || a.t === 'wrap' || to < 0 || to >= CELLS) return null;
  const b = s.board[to];
  if (!b) return 'move';
  if (a.t === 'item' && b.t !== 'gen' && a.id === b.id && nextItem(a.id)) return b.t === 'wrap' ? 'unwrap' : 'merge';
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
  if (!Array.isArray(s.bag) || s.bag.length !== BAG_SIZE || !s.bag.every((b) => b === null || isItemKey(b))) return false;
  const gens = SHOPS[shop].gens;
  const cellOk = (c: Cell) => c === null || (c.t === 'gen' ? gens.includes(c.g) : (c.t === 'item' || c.t === 'wrap') && isItemKey(c.id));
  if (!s.board.every(cellOk) || !s.board.some((c) => c?.t === 'gen')) return false;
  if (![s.called, s.served, s.goods, s.tips].every(Number.isFinite)) return false;
  return Array.isArray(s.orders) && s.orders.every((o) => Array.isArray(o.items) && o.items.every(isItemKey) && MASCOT_ORDER.includes(o.mascot));
}

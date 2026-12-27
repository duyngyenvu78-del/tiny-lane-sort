// Luật chơi Merge-2. Mọi hàm sửa thẳng ShopState truyền vào; không đụng DOM.
import { CHAIN_MAX, ENDLESS, genShop, hasHeat, isItemKey, itemKey, nextItem, nightShops, orderValue, parseItem, RULES, sellValue, SHOPS } from './mergeChains';
import { ACTIVE_ORDERS, shiftOrders } from './mergeOrders';
import { BAG_SIZE, CELLS, COLS, ROWS, type Album, type Boost, type Cell, type ConvCell, type Energy, type GenCell, type ItemKey, type Order, type ShopId, type ShopState, type Streak } from './mergeTypes';
import { LAYOUTS, NIGHT_LAYOUT } from './openingLayout';
import type { MascotId } from './types';

const MASCOT_ORDER: MascotId[] = ['fox', 'cat', 'bunny', 'bear', 'owl', 'duck'];

export const col = (i: number) => i % COLS;
export const row = (i: number) => Math.floor(i / COLS);

export const LAYOUT_VERSION = 2;

/** bàn mở màn theo bố cục soạn tay; đêm lẻ được lật gương cho khác mắt */
export function curatedOpeningLayout(shop: ShopId, night = 0): Cell[] {
  const homes = shop === ENDLESS ? nightShops(night) : [SHOPS[shop]];
  const gens = shop === ENDLESS ? homes.map((h) => h.gens[0]) : homes[0].gens;
  const rows = (shop === ENDLESS ? NIGHT_LAYOUT : LAYOUTS[shop]).split('\n').map((r) => r.trim().split(/\s+/));
  if (shop === ENDLESS && night % 2) rows.forEach((r) => r.reverse());
  let k = 0;
  return rows.flat().map((token): Cell => {
    if (token === '..') return null;
    if (token === 'CV') return { t: 'conv', home: homes[0].id, left: 0, batches: RULES.convBatches };
    if (token[0] === 'G') return { t: 'gen', g: gens[Number(token[1]) - 1], uses: 0, until: 0 };
    const [kind, code] = token;
    // Phố Đêm: lần lượt chia ô cho ba tiệm
    const home = homes[k++ % homes.length];
    const id = code >= 'a' ? itemKey(home.side, code.charCodeAt(0) - 96) : itemKey(home.main, Number(code));
    if (kind === 'i') return { t: 'item', id };
    if (kind === 'p') return { t: 'wrap', id };
    if (kind === 'g') return { t: 'glass', id, hp: 2 };
    return { t: 'crate', id, hp: kind === 'd' ? 2 : 1 };
  });
}

export function createShop(shop: ShopId, night = 0): ShopState {
  const s: ShopState = { shop, board: curatedOpeningLayout(shop, night), bag: Array(BAG_SIZE).fill(null), orders: [], called: 0, served: 0, goods: 0, tips: 0, claimed: false, bestStreak: 1, feverUps: 0, spent: 0, v: LAYOUT_VERSION };
  if (shop === ENDLESS) s.night = night;
  callOrders(s);
  return s;
}

/**
 * Bàn của bản cũ (chỉ có túi giấy, lặp cùng một món): thay bằng bố cục mới, giữ đơn đang dở,
 * Kho Tạm và mọi món từ cấp 3 trở lên người chơi đã làm ra.
 */
export function upgradeShop(old: ShopState): ShopState {
  if (old.v === LAYOUT_VERSION) return old;
  const board = curatedOpeningLayout(old.shop, old.night);
  const keep = old.board.flatMap((c) => (c?.t === 'item' && parseItem(c.id).level >= 3 ? [c.id] : []));
  for (let i = CELLS - 1; i >= 0 && keep.length; i--) if (!board[i]) board[i] = { t: 'item', id: keep.pop()! };
  return { ...old, board, spent: 0, v: LAYOUT_VERSION };
}

/** ca mới trên bàn cũ (chơi lại tiệm) */
export function restartShift(s: ShopState) {
  Object.assign(s, { orders: [], called: 0, served: 0, goods: 0, tips: 0, claimed: false, bestStreak: 1, feverUps: 0, spent: 0, hot: undefined });
  for (const c of s.board) if (c?.t === 'conv') c.batches = RULES.convBatches;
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
  pickHot(s);
}

/** luôn có đúng một Đơn Nóng: ưu tiên khách mới tới */
function pickHot(s: ShopState) {
  if (!s.orders.some((o) => o.n === s.hot)) s.hot = s.orders[s.orders.length - 1]?.n;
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
  | { ok: true; at: number; id: ItemKey; energy: Energy; tired: boolean; jackpot: boolean; boosted: boolean; hot: boolean; scrapAt: number | null }
  | { ok: false; reason: 'full' | 'energy' | 'rest' | 'none' };

/** số cú chạm còn "nóng" trên một máy */
export const genHeat = (g: GenCell, now: number) => (g.taps ?? []).filter((t) => t <= now && now - t < RULES.heatMs).length;

/** số món đang nằm trên bàn của một chuỗi, chỉ tính cấp 1–2 mà không đơn nào đang đợi */
function idle(s: ShopState, chain: string) {
  const wanted = new Set(s.orders.flatMap((o) => o.items));
  return s.board.filter((c) => c?.t === 'item' && !wanted.has(c.id) && c.id.startsWith(`${chain}-`) && parseItem(c.id).level <= 2).length;
}

/**
 * Chạm Máy Sinh Đồ. Bàn kín hoặc máy đang nghỉ thì KHÔNG trừ năng lượng.
 * ×1 ra C1 (đôi khi C2), ×2 ra C2, ×4 ra C3 (hiếm khi C4). `rush` nâng thêm một cấp.
 * Chống lặp: thừa đồ cấp thấp của một nhánh thì đẩy sang nhánh đang cần.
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
  const heat = hasHeat(s.shop);
  if (heat) gen.taps = [...(gen.taps ?? []).filter((t) => t <= now && now - t < RULES.heatMs), now].slice(-RULES.heatMax);
  const hot = heat && gen.taps!.length >= RULES.heatRed;
  const needSide = s.orders.some((o) => o.items.some((id) => parseItem(id).chain === def.side));
  const mainGlut = idle(s, def.main) >= RULES.glut;
  let sideRate = idle(s, def.side) >= RULES.glut ? 0.03 : mainGlut ? (needSide ? 0.45 : 0.25) : RULES.sideRate;
  if (hot) sideRate += RULES.heatSide;
  const chain = r() < sideRate ? def.side : def.main;
  const jackpot = mult === 4 && r() < RULES.jackpotRate;
  const low = s.board.filter((c) => c?.t === 'item' && c.id === itemKey(chain, 1)).length >= RULES.glut;
  const rolled = mult === 1 ? (r() < (low ? 0.3 : RULES.level2Rate) ? 2 : 1) : mult === 2 ? 2 : jackpot ? 4 : 3;
  const level = Math.min(CHAIN_MAX[chain], rolled + (rush ? 1 : 0));
  const id = itemKey(chain, level);
  s.board[at] = { t: 'item', id };
  if (gen.until) Object.assign(gen, { uses: 0, until: 0 });
  gen.uses++;
  const tired = gen.uses >= RULES.genUses;
  if (tired) gen.until = now + RULES.genRestMs;
  let scrapAt: number | null = null;
  if (hot && r() < RULES.heatScrap) {
    scrapAt = nearestEmpty(s, genAt);
    if (scrapAt !== null) s.board[scrapAt] = { t: 'scrap' };
  }
  s.spent = (s.spent ?? 0) + mult;
  // đang đầy thì đồng hồ hồi bắt đầu từ cú chạm này
  return { ok: true, at, id, tired, jackpot, hot, scrapAt, boosted: level > rolled, energy: { value: e.value - mult, at: e.value >= RULES.energyMax ? now : e.at } };
}

// ---------- Máy Chế Biến ----------

/** nguyên liệu máy đang chờ: món cấp 3 của chuỗi chính */
export const convNeed = (c: ConvCell): ItemKey => itemKey(SHOPS[c.home].main, 3);

export function clearScrap(s: ShopState, at: number): boolean {
  if (s.board[at]?.t !== 'scrap') return false;
  s.board[at] = null;
  return true;
}

/** một lượt nhả của mẻ đang nóng: đồ cấp cao hoặc nhánh phụ, không tốn ⚡ */
export function eject(s: ShopState, at: number, r: () => number = Math.random): { at: number; id: ItemKey } | 'full' | null {
  const c = s.board[at];
  if (c?.t !== 'conv' || !c.left) return null;
  const to = nearestEmpty(s, at);
  if (to === null) return 'full';
  const def = SHOPS[c.home];
  const roll = r();
  const id = roll < 0.5 ? itemKey(def.main, 2) : roll < 0.7 ? itemKey(def.main, 3) : itemKey(def.side, 2);
  s.board[to] = { t: 'item', id };
  c.left--;
  return { at: to, id };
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

/** Búa Mở Khóa: phá một lớp giấy / thùng / kính, không cần ghép */
export function useMallet(s: ShopState, at: number): ToolResult {
  const c = s.board[at];
  if (c?.t === 'wrap') s.board[at] = { t: 'item', id: c.id };
  else if (c?.t === 'crate' || c?.t === 'glass') s.board[at] = c.hp <= 1 ? { t: 'item', id: c.id } : { ...c, hp: c.hp - 1 };
  else return 'target';
  return 'ok';
}

/** Nước Làm Mát: máy hết nghỉ, lò hết nóng. false = chẳng có gì để làm mát */
export function cool(s: ShopState, now: number): boolean {
  let did = false;
  for (const c of s.board) {
    if (c?.t !== 'gen' || (!genResting(c, now) && !genHeat(c, now))) continue;
    Object.assign(c, { uses: 0, until: 0, taps: [] });
    did = true;
  }
  return did;
}

/** số món một Rương Tiệm Phố văng ra */
export const CHEST_ITEMS = 3;

/**
 * Rương Tiệm Phố: ba món C2–C4 vào ô trống, ưu tiên nguyên liệu cho đơn đang chờ, rồi nhánh phụ.
 * null = chưa đủ chỗ (rương giữ nguyên trong túi).
 */
export function openChest(s: ShopState, r: () => number = Math.random): number[] | null {
  if (s.board.filter((c) => !c).length < CHEST_ITEMS) return null;
  const wanted = s.orders.flatMap((o) => o.items).map(parseItem);
  const home = s.shop === ENDLESS ? nightShops(s.night ?? 0)[0] : SHOPS[s.shop];
  const out: number[] = [];
  for (let i = 0; i < CHEST_ITEMS; i++) {
    const want = wanted.length && r() < 0.6 ? wanted[Math.floor(r() * wanted.length)] : null;
    const chain = want ? want.chain : r() < 0.5 ? home.side : home.main;
    // món đơn đòi thì cho bản thấp hơn một cấp: vẫn còn phải ghép
    const level = Math.max(2, Math.min(4, CHAIN_MAX[chain], want ? want.level - 1 : 2 + Math.floor(r() * 2)));
    const at = nearestEmpty(s, Math.floor(ROWS / 2) * COLS + Math.floor(COLS / 2))!;
    s.board[at] = { t: 'item', id: itemKey(chain, level) };
    out.push(at);
  }
  return out;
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

export type DropKind = 'merge' | 'unwrap' | 'move' | 'swap' | 'feed';

const locked = (c: Cell) => c?.t === 'wrap' || c?.t === 'crate' || c?.t === 'glass';

/** thả ô `from` lên ô `to` sẽ ra chuyện gì (không sửa gì) */
export function dropKind(s: ShopState, from: number, to: number): DropKind | null {
  const a = s.board[from];
  if (from === to || !a || locked(a) || to < 0 || to >= CELLS) return null;
  const b = s.board[to];
  if (!b) return 'move';
  if (a.t === 'item' && (b.t === 'item' || b.t === 'wrap' || b.t === 'glass') && a.id === b.id && nextItem(a.id)) return b.t === 'item' ? 'merge' : 'unwrap';
  if (a.t === 'item' && b.t === 'conv') return !b.left && b.batches > 0 && a.id === convNeed(b) ? 'feed' : null;
  return locked(b) ? null : 'swap';
}

/** ô bị tác động bởi một cú ghép ngay cạnh: `open` = chướng ngại bung hẳn (hoặc bột thừa được dọn) */
export interface Hit {
  at: number;
  kind: 'crate' | 'glass' | 'scrap';
  open: boolean;
}

export const neighbors = (i: number) => [i - COLS, i + COLS, col(i) > 0 ? i - 1 : -1, col(i) < COLS - 1 ? i + 1 : -1].filter((n) => n >= 0 && n < CELLS);

function strike(s: ShopState, at: number): Hit[] {
  const hits: Hit[] = [];
  for (const n of neighbors(at)) {
    const c = s.board[n];
    if (c?.t === 'scrap') {
      s.board[n] = null;
      hits.push({ at: n, kind: 'scrap', open: true });
    } else if (c?.t === 'crate' || c?.t === 'glass') {
      const open = c.hp <= 1;
      s.board[n] = open ? { t: 'item', id: c.id } : { ...c, hp: c.hp - 1 };
      hits.push({ at: n, kind: c.t, open });
    }
  }
  return hits;
}

export function drop(s: ShopState, from: number, to: number, r: () => number = Math.random): { kind: DropKind; hits: Hit[] } | null {
  const kind = dropKind(s, from, to);
  if (!kind) return null;
  const a = s.board[from];
  let hits: Hit[] = [];
  if (kind === 'merge' || kind === 'unwrap') {
    s.board[to] = { t: 'item', id: nextItem((a as { id: ItemKey }).id)! };
    s.board[from] = null;
    hits = strike(s, to);
  } else if (kind === 'feed') {
    const c = s.board[to] as ConvCell;
    c.left = RULES.convUses + (r() < RULES.convBonusRate ? 1 : 0);
    c.batches--;
    s.board[from] = null;
  } else {
    s.board[from] = s.board[to];
    s.board[to] = a;
  }
  return { kind, hits };
}

export const canMerge = (s: ShopState, from: number, to: number) => {
  const k = dropKind(s, from, to);
  return k === 'merge' || k === 'unwrap';
};
/** ô đáng để thả vào: ghép được hoặc nạp được */
export const accepts = (s: ShopState, from: number, to: number) => canMerge(s, from, to) || dropKind(s, from, to) === 'feed';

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

/** lấy món khỏi kho ra ô `target` nếu trống, không thì ô trống gần đó (gần giữa bàn nếu không chỉ định) */
export function fromBag(s: ShopState, slot: number, target = Math.floor(ROWS / 2) * COLS + Math.floor(COLS / 2)): number | null {
  const id = s.bag[slot];
  const at = s.board[target] ? nearestEmpty(s, target) : target;
  if (!id || at === null) return null;
  s.board[at] = { t: 'item', id };
  s.bag[slot] = null;
  return at;
}

/** kéo thẳng từ kho lên món trùng (hoặc túi giấy, kính, máy đang chờ): tính như một cú thả trên bàn */
export function bagDrop(s: ShopState, slot: number, to: number): ReturnType<typeof drop> {
  const id = s.bag[slot];
  const via = nearestEmpty(s, to);
  if (!id || via === null) return null;
  s.board[via] = { t: 'item', id };
  if (!accepts(s, via, to)) {
    s.board[via] = null;
    return null;
  }
  s.bag[slot] = null;
  return drop(s, via, to);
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
  /** giao trúng Đơn Nóng */
  hot: boolean;
}

export function quote(o: Order, hot = false) {
  const base = o.items.reduce((a, id) => a + orderValue(id), 0) * (o.vip ? 2 : 1);
  const rate = o.tipLeft > 0 ? RULES.tipMin + (RULES.tipMax - RULES.tipMin) * (o.tipLeft / o.tipMs) : 0;
  return { base, tip: rate ? Math.max(1, Math.round(base * rate * (hot ? RULES.hotTip : 1))) : 0 };
}

export function deliver(s: ShopState, n: number): Delivery | null {
  const order = s.orders.find((o) => o.n === n);
  const from = order && orderSources(s, order);
  if (!order || !from) return null;
  for (const src of from) {
    if (src.cell !== undefined) s.board[src.cell] = null;
    else s.bag[src.bag!] = null;
  }
  const hot = s.hot === order.n;
  const { base, tip } = quote(order, hot);
  // chốt phiếu khác trước thì Đơn Nóng cũ nguội, chuyển sang khách khác
  s.hot = undefined;
  s.orders = s.orders.filter((o) => o !== order);
  s.served++;
  s.goods += base;
  s.tips += tip;
  callOrders(s);
  return { order, from, base, tip, hearts: tip ? 1 : 0, hot };
}

// ---------- đọc bản lưu ----------

/** bản lưu hỏng (hoặc từ phiên bản lạ) thì bỏ bàn đó, không để màn hình trắng */
export function validShop(v: unknown, shop: ShopId): v is ShopState {
  const s = v as ShopState;
  if (!s || s.shop !== shop || !Array.isArray(s.board) || s.board.length !== CELLS) return false;
  if (!Array.isArray(s.bag) || ![4, 6, 8].includes(s.bag.length) || !s.bag.every((b) => b === null || isItemKey(b))) return false;
  const gens = shop === ENDLESS ? SHOPS.flatMap((d) => d.gens) : SHOPS[shop].gens;
  if (shop === ENDLESS && !Number.isFinite(s.night)) return false;
  const cellOk = (c: Cell): boolean => {
    if (c === null) return true;
    if (c.t === 'gen') return gens.includes(c.g);
    if (c.t === 'scrap') return true;
    if (c.t === 'conv') return !!SHOPS[c.home] && Number.isFinite(c.left) && Number.isFinite(c.batches);
    if (c.t === 'bubble' && !Number.isFinite(c.left)) return false;
    if ((c.t === 'crate' || c.t === 'glass') && !(c.hp >= 1)) return false;
    return ['item', 'wrap', 'bubble', 'crate', 'glass'].includes(c.t) && isItemKey(c.id);
  };
  if (!s.board.every(cellOk) || !s.board.some((c) => c?.t === 'gen')) return false;
  if (![s.called, s.served, s.goods, s.tips].every(Number.isFinite)) return false;
  return Array.isArray(s.orders) && s.orders.every((o) => Array.isArray(o.items) && o.items.every(isItemKey) && MASCOT_ORDER.includes(o.mascot));
}
